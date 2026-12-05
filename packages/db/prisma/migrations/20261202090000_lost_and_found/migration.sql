-- CreateEnum
CREATE TYPE "LostFoundKind" AS ENUM ('LOST', 'FOUND');

-- CreateEnum
CREATE TYPE "LostFoundCategory" AS ENUM ('PHONE', 'WALLET', 'BAG', 'DOCUMENT', 'KEYS', 'JEWELLERY', 'ELECTRONICS', 'CLOTHING', 'CHILD_ITEM', 'OTHER');

-- CreateEnum
CREATE TYPE "LostFoundStatus" AS ENUM ('AWAITING_DROPOFF', 'OPEN', 'MATCHED', 'CLAIM_PENDING', 'RETURNED', 'EXPIRED', 'DISPOSED', 'CLOSED');

-- CreateEnum
CREATE TYPE "LostFoundMatchStatus" AS ENUM ('SUGGESTED', 'CONFIRMED', 'DISMISSED');

-- CreateEnum
CREATE TYPE "ClaimStatus" AS ENUM ('SUBMITTED', 'VERIFIED', 'REJECTED', 'HANDED_OVER', 'CANCELLED');

-- CreateEnum
CREATE TYPE "LostFoundDisposal" AS ENUM ('DONATED', 'DESTROYED', 'RETURNED_TO_FINDER');

-- CreateTable
CREATE TABLE "lost_found_items" (
    "id" UUID NOT NULL,
    "public_ref" TEXT NOT NULL,
    "kind" "LostFoundKind" NOT NULL,
    "destination_id" UUID NOT NULL,
    "spot_id" UUID,
    "category" "LostFoundCategory" NOT NULL,
    "title" TEXT NOT NULL,
    "public_description" TEXT NOT NULL,
    "private_details" TEXT,
    "occurred_from" TIMESTAMPTZ(6) NOT NULL,
    "occurred_to" TIMESTAMPTZ(6) NOT NULL,
    "reported_by" UUID NOT NULL,
    "provider_id" UUID,
    "contact_phone" TEXT,
    "storage_location" TEXT,
    "status" "LostFoundStatus" NOT NULL DEFAULT 'OPEN',
    "expires_at" TIMESTAMPTZ(6) NOT NULL,
    "received_at" TIMESTAMPTZ(6),
    "received_by" UUID,
    "returned_at" TIMESTAMPTZ(6),
    "disposal" "LostFoundDisposal",
    "disposal_note" TEXT,
    "disposed_at" TIMESTAMPTZ(6),
    "disposed_by" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "lost_found_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lost_found_media" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "media_id" UUID NOT NULL,
    "is_private" BOOLEAN NOT NULL DEFAULT true,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "lost_found_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "verification_questions" (
    "id" UUID NOT NULL,
    "item_id" UUID NOT NULL,
    "question" TEXT NOT NULL,
    "answer_hash" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "verification_questions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "lost_found_matches" (
    "id" UUID NOT NULL,
    "lost_item_id" UUID NOT NULL,
    "found_item_id" UUID NOT NULL,
    "score" INTEGER NOT NULL,
    "status" "LostFoundMatchStatus" NOT NULL DEFAULT 'SUGGESTED',
    "decided_by" UUID,
    "decided_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "lost_found_matches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claims" (
    "id" UUID NOT NULL,
    "public_ref" TEXT NOT NULL,
    "found_item_id" UUID NOT NULL,
    "claimant_id" UUID NOT NULL,
    "lost_item_id" UUID,
    "answers_passed" BOOLEAN NOT NULL,
    "pickup_at" TIMESTAMPTZ(6) NOT NULL,
    "contact_phone" TEXT,
    "status" "ClaimStatus" NOT NULL DEFAULT 'SUBMITTED',
    "decided_by" UUID,
    "decided_at" TIMESTAMPTZ(6),
    "reject_reason" TEXT,
    "id_checked" BOOLEAN NOT NULL DEFAULT false,
    "handed_over_by" UUID,
    "handed_over_at" TIMESTAMPTZ(6),
    "handover_note" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "claims_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "claim_attempts" (
    "id" UUID NOT NULL,
    "found_item_id" UUID NOT NULL,
    "claimant_id" UUID NOT NULL,
    "passed" BOOLEAN NOT NULL,
    "correct_count" INTEGER NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "claim_attempts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "lost_found_items_public_ref_key" ON "lost_found_items"("public_ref");

-- CreateIndex
CREATE INDEX "lost_found_items_destination_id_kind_status_category_idx" ON "lost_found_items"("destination_id", "kind", "status", "category");

-- CreateIndex
CREATE INDEX "lost_found_items_reported_by_created_at_idx" ON "lost_found_items"("reported_by", "created_at");

-- CreateIndex
CREATE INDEX "lost_found_items_status_expires_at_idx" ON "lost_found_items"("status", "expires_at");

-- CreateIndex
CREATE UNIQUE INDEX "lost_found_media_media_id_key" ON "lost_found_media"("media_id");

-- CreateIndex
CREATE INDEX "lost_found_media_item_id_sort_order_idx" ON "lost_found_media"("item_id", "sort_order");

-- CreateIndex
CREATE INDEX "verification_questions_item_id_sort_order_idx" ON "verification_questions"("item_id", "sort_order");

-- CreateIndex
CREATE INDEX "lost_found_matches_found_item_id_status_idx" ON "lost_found_matches"("found_item_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "lost_found_matches_lost_item_id_found_item_id_key" ON "lost_found_matches"("lost_item_id", "found_item_id");

-- CreateIndex
CREATE UNIQUE INDEX "claims_public_ref_key" ON "claims"("public_ref");

-- CreateIndex
CREATE INDEX "claims_found_item_id_status_idx" ON "claims"("found_item_id", "status");

-- CreateIndex
CREATE INDEX "claims_claimant_id_created_at_idx" ON "claims"("claimant_id", "created_at");

-- CreateIndex
CREATE INDEX "claim_attempts_found_item_id_claimant_id_passed_idx" ON "claim_attempts"("found_item_id", "claimant_id", "passed");

-- AddForeignKey
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_spot_id_fkey" FOREIGN KEY ("spot_id") REFERENCES "spots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_reported_by_fkey" FOREIGN KEY ("reported_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_received_by_fkey" FOREIGN KEY ("received_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_disposed_by_fkey" FOREIGN KEY ("disposed_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_media" ADD CONSTRAINT "lost_found_media_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "lost_found_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_media" ADD CONSTRAINT "lost_found_media_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "verification_questions" ADD CONSTRAINT "verification_questions_item_id_fkey" FOREIGN KEY ("item_id") REFERENCES "lost_found_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_matches" ADD CONSTRAINT "lost_found_matches_lost_item_id_fkey" FOREIGN KEY ("lost_item_id") REFERENCES "lost_found_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_matches" ADD CONSTRAINT "lost_found_matches_found_item_id_fkey" FOREIGN KEY ("found_item_id") REFERENCES "lost_found_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "lost_found_matches" ADD CONSTRAINT "lost_found_matches_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_found_item_id_fkey" FOREIGN KEY ("found_item_id") REFERENCES "lost_found_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_lost_item_id_fkey" FOREIGN KEY ("lost_item_id") REFERENCES "lost_found_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_claimant_id_fkey" FOREIGN KEY ("claimant_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_decided_by_fkey" FOREIGN KEY ("decided_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claims" ADD CONSTRAINT "claims_handed_over_by_fkey" FOREIGN KEY ("handed_over_by") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_attempts" ADD CONSTRAINT "claim_attempts_found_item_id_fkey" FOREIGN KEY ("found_item_id") REFERENCES "lost_found_items"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "claim_attempts" ADD CONSTRAINT "claim_attempts_claimant_id_fkey" FOREIGN KEY ("claimant_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Reviewed constraints (not expressible in the Prisma schema)
-- ---------------------------------------------------------------------------

-- The time window is ordered.
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_window_check"
  CHECK ("occurred_to" >= "occurred_from");

-- Only found items carry a storage location or a disposal record.
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_found_only_check"
  CHECK ("kind" = 'FOUND' OR ("storage_location" IS NULL AND "disposal" IS NULL));

-- A disposed item records how and by whom.
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_disposed_check"
  CHECK ("status" <> 'DISPOSED' OR ("disposal" IS NOT NULL AND "disposed_at" IS NOT NULL AND "disposed_by" IS NOT NULL));

-- A lost report is never waiting for a drop-off.
ALTER TABLE "lost_found_items" ADD CONSTRAINT "lost_found_items_dropoff_check"
  CHECK ("kind" = 'FOUND' OR "status" <> 'AWAITING_DROPOFF');

ALTER TABLE "lost_found_matches" ADD CONSTRAINT "lost_found_matches_score_check"
  CHECK ("score" BETWEEN 0 AND 100);

ALTER TABLE "lost_found_matches" ADD CONSTRAINT "lost_found_matches_distinct_check"
  CHECK ("lost_item_id" <> "found_item_id");

-- A handed-over claim records that ID was checked, by whom and when.
ALTER TABLE "claims" ADD CONSTRAINT "claims_handover_check"
  CHECK ("status" <> 'HANDED_OVER' OR ("id_checked" AND "handed_over_by" IS NOT NULL AND "handed_over_at" IS NOT NULL));

ALTER TABLE "claim_attempts" ADD CONSTRAINT "claim_attempts_correct_count_check"
  CHECK ("correct_count" BETWEEN 0 AND 3);

-- One open claim per claimant per item.
CREATE UNIQUE INDEX "claims_one_open_per_claimant"
  ON "claims" ("found_item_id", "claimant_id")
  WHERE "status" IN ('SUBMITTED', 'VERIFIED');

-- An item is handed over at most once.
CREATE UNIQUE INDEX "claims_one_handover_per_item"
  ON "claims" ("found_item_id")
  WHERE "status" = 'HANDED_OVER';
