-- WP-10: commission rules, payment allocations and the double-entry ledger
-- (docs/workflows.md section 6, docs/data-model.md section 6).
--
-- Forward-only. Backfill: existing payments keep NULL commission columns and get
-- no allocations or ledger entries; they were recorded before the ledger existed
-- and are reported as such. Rows labelled MOCK are relabelled SANDBOX.
-- Rollback note: drop the four new tables, the LedgerAccount type and the two
-- payments columns; no existing data is rewritten except the MOCK relabel.

-- CreateEnum
CREATE TYPE "LedgerAccount" AS ENUM ('GATEWAY_CLEARING', 'PROVIDER_PAYABLE', 'COMMISSION_REVENUE', 'PAYOUTS_CLEARING');

ALTER TABLE "payments" ADD COLUMN     "commission_minor" INTEGER,
ADD COLUMN     "provider_net_minor" INTEGER;

-- CreateTable
CREATE TABLE "commission_rules" (
    "id" UUID NOT NULL,
    "listing_type" "ListingType" NOT NULL,
    "provider_id" UUID,
    "rate_bps" INTEGER NOT NULL,
    "effective_from" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "effective_to" TIMESTAMPTZ(6),
    "created_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "commission_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "payment_allocations" (
    "id" UUID NOT NULL,
    "payment_id" UUID NOT NULL,
    "provider_id" UUID,
    "listing_type" "ListingType" NOT NULL,
    "rate_bps" INTEGER NOT NULL,
    "gross_minor" INTEGER NOT NULL,
    "commission_minor" INTEGER NOT NULL,
    "provider_net_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "payment_allocations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_entries" (
    "id" UUID NOT NULL,
    "source_type" TEXT NOT NULL,
    "source_id" UUID NOT NULL,
    "memo" TEXT NOT NULL,
    "posted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reverses_entry_id" UUID,

    CONSTRAINT "ledger_entries_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ledger_lines" (
    "id" UUID NOT NULL,
    "entry_id" UUID NOT NULL,
    "account" "LedgerAccount" NOT NULL,
    "provider_id" UUID,
    "debit_minor" INTEGER NOT NULL DEFAULT 0,
    "credit_minor" INTEGER NOT NULL DEFAULT 0,
    "currency" CHAR(3) NOT NULL,

    CONSTRAINT "ledger_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "commission_rules_listing_type_provider_id_effective_from_idx" ON "commission_rules"("listing_type", "provider_id", "effective_from");

-- CreateIndex
CREATE INDEX "payment_allocations_payment_id_idx" ON "payment_allocations"("payment_id");

-- CreateIndex
CREATE INDEX "payment_allocations_provider_id_created_at_idx" ON "payment_allocations"("provider_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ledger_entries_reverses_entry_id_key" ON "ledger_entries"("reverses_entry_id");

-- CreateIndex
CREATE INDEX "ledger_entries_source_type_source_id_idx" ON "ledger_entries"("source_type", "source_id");

-- CreateIndex
CREATE INDEX "ledger_entries_posted_at_idx" ON "ledger_entries"("posted_at");

-- CreateIndex
CREATE INDEX "ledger_lines_entry_id_idx" ON "ledger_lines"("entry_id");

-- CreateIndex
CREATE INDEX "ledger_lines_account_provider_id_currency_idx" ON "ledger_lines"("account", "provider_id", "currency");

-- AddForeignKey
ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "commission_rules" ADD CONSTRAINT "commission_rules_created_by_fkey" FOREIGN KEY ("created_by") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_payment_id_fkey" FOREIGN KEY ("payment_id") REFERENCES "payments"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "payment_allocations" ADD CONSTRAINT "payment_allocations_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_entries" ADD CONSTRAINT "ledger_entries_reverses_entry_id_fkey" FOREIGN KEY ("reverses_entry_id") REFERENCES "ledger_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_entry_id_fkey" FOREIGN KEY ("entry_id") REFERENCES "ledger_entries"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ledger_lines" ADD CONSTRAINT "ledger_lines_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Checks Prisma cannot express
-- ---------------------------------------------------------------------------

UPDATE "payments" SET "provider" = 'SANDBOX' WHERE "provider" = 'MOCK';

ALTER TABLE "payments"
  ADD CONSTRAINT "payments_commission_pair_check"
    CHECK (("commission_minor" IS NULL) = ("provider_net_minor" IS NULL)),
  ADD CONSTRAINT "payments_commission_split_check"
    CHECK ("commission_minor" IS NULL OR (
      "commission_minor" >= 0 AND "provider_net_minor" >= 0
      AND "commission_minor" + "provider_net_minor" = "amount_minor"));

ALTER TABLE "commission_rules"
  ADD CONSTRAINT "commission_rules_rate_check" CHECK ("rate_bps" BETWEEN 0 AND 10000),
  ADD CONSTRAINT "commission_rules_window_check"
    CHECK ("effective_to" IS NULL OR "effective_to" > "effective_from");

-- At most one open rule per service type and provider (NULL provider = type-wide).
CREATE UNIQUE INDEX "commission_rules_one_open_rule"
  ON "commission_rules" ("listing_type", COALESCE("provider_id", '00000000-0000-0000-0000-000000000000'::uuid))
  WHERE "effective_to" IS NULL;

ALTER TABLE "providers"
  ADD CONSTRAINT "providers_commission_override_check"
    CHECK ("commission_override_bps" IS NULL OR "commission_override_bps" BETWEEN 0 AND 10000);

ALTER TABLE "payment_allocations"
  ADD CONSTRAINT "payment_allocations_rate_check" CHECK ("rate_bps" BETWEEN 0 AND 10000),
  ADD CONSTRAINT "payment_allocations_split_check"
    CHECK ("gross_minor" >= 0 AND "commission_minor" >= 0 AND "provider_net_minor" >= 0
      AND "commission_minor" + "provider_net_minor" = "gross_minor");

ALTER TABLE "ledger_lines"
  ADD CONSTRAINT "ledger_lines_one_side_check"
    CHECK (("debit_minor" > 0 AND "credit_minor" = 0) OR ("credit_minor" > 0 AND "debit_minor" = 0));

-- ---------------------------------------------------------------------------
-- Every ledger entry balances per currency and has lines, checked at commit
-- ---------------------------------------------------------------------------

CREATE FUNCTION "ledger_entry_balance_check"() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  target uuid;
BEGIN
  IF TG_TABLE_NAME = 'ledger_entries' THEN
    target := NEW."id";
  ELSE
    target := NEW."entry_id";
  END IF;
  IF NOT EXISTS (SELECT 1 FROM "ledger_lines" WHERE "entry_id" = target) THEN
    RAISE EXCEPTION 'ledger entry % has no lines', target USING ERRCODE = '23514';
  END IF;
  IF EXISTS (
    SELECT 1 FROM "ledger_lines" WHERE "entry_id" = target
    GROUP BY "currency" HAVING SUM("debit_minor") <> SUM("credit_minor")
  ) THEN
    RAISE EXCEPTION 'ledger entry % does not balance', target USING ERRCODE = '23514';
  END IF;
  RETURN NULL;
END;
$$;

CREATE CONSTRAINT TRIGGER "ledger_entries_balanced"
  AFTER INSERT ON "ledger_entries" DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "ledger_entry_balance_check"();

CREATE CONSTRAINT TRIGGER "ledger_lines_balanced"
  AFTER INSERT ON "ledger_lines" DEFERRABLE INITIALLY DEFERRED
  FOR EACH ROW EXECUTE FUNCTION "ledger_entry_balance_check"();

-- ---------------------------------------------------------------------------
-- Append-only: corrections are reversing entries, never edits or deletes
-- ---------------------------------------------------------------------------

CREATE FUNCTION "forbid_ledger_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only; post a reversal instead', TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER "ledger_entries_append_only" BEFORE UPDATE OR DELETE ON "ledger_entries"
  FOR EACH ROW EXECUTE FUNCTION "forbid_ledger_change"();
CREATE TRIGGER "ledger_lines_append_only" BEFORE UPDATE OR DELETE ON "ledger_lines"
  FOR EACH ROW EXECUTE FUNCTION "forbid_ledger_change"();
CREATE TRIGGER "payment_allocations_append_only" BEFORE UPDATE OR DELETE ON "payment_allocations"
  FOR EACH ROW EXECUTE FUNCTION "forbid_ledger_change"();
