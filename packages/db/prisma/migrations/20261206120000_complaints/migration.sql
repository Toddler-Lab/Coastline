-- CreateEnum
CREATE TYPE "ComplaintCategory" AS ENUM ('OVERCHARGING', 'SAFETY', 'CLEANLINESS', 'LISTING_WRONG', 'PROVIDER_CONDUCT', 'PAYMENT', 'OTHER');

-- CreateEnum
CREATE TYPE "ComplaintStatus" AS ENUM ('OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'ESCALATED', 'RESOLVED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ComplaintAction" AS ENUM ('CREATED', 'ACKNOWLEDGED', 'NOTE', 'ESCALATED', 'ASSIGNED', 'RESOLVED', 'REOPENED', 'CLOSED');

-- CreateTable
CREATE TABLE "complaints" (
    "id" UUID NOT NULL,
    "public_ref" TEXT NOT NULL,
    "tourist_id" UUID NOT NULL,
    "destination_id" UUID NOT NULL,
    "spot_id" UUID,
    "booking_ref" TEXT,
    "provider_id" UUID,
    "category" "ComplaintCategory" NOT NULL,
    "description" TEXT NOT NULL,
    "status" "ComplaintStatus" NOT NULL DEFAULT 'OPEN',
    "assigned_to" UUID,
    "acknowledge_due_at" TIMESTAMPTZ(6) NOT NULL,
    "acknowledged_at" TIMESTAMPTZ(6),
    "escalated_at" TIMESTAMPTZ(6),
    "resolved_at" TIMESTAMPTZ(6),
    "closed_at" TIMESTAMPTZ(6),
    "reopen_count" INTEGER NOT NULL DEFAULT 0,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "complaints_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_events" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "actor_id" UUID,
    "action" "ComplaintAction" NOT NULL,
    "note" TEXT,
    "visible_to_tourist" BOOLEAN NOT NULL,
    "from_status" "ComplaintStatus",
    "to_status" "ComplaintStatus",
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "complaint_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "complaint_media" (
    "id" UUID NOT NULL,
    "complaint_id" UUID NOT NULL,
    "media_id" UUID NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "complaint_media_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "complaints_public_ref_key" ON "complaints"("public_ref");

-- CreateIndex
CREATE INDEX "complaints_destination_id_status_created_at_idx" ON "complaints"("destination_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "complaints_tourist_id_created_at_idx" ON "complaints"("tourist_id", "created_at");

-- CreateIndex
CREATE INDEX "complaints_status_resolved_at_idx" ON "complaints"("status", "resolved_at");

-- CreateIndex
CREATE INDEX "complaints_assigned_to_status_idx" ON "complaints"("assigned_to", "status");

-- CreateIndex
CREATE INDEX "complaint_events_complaint_id_created_at_idx" ON "complaint_events"("complaint_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "complaint_media_media_id_key" ON "complaint_media"("media_id");

-- CreateIndex
CREATE INDEX "complaint_media_complaint_id_sort_order_idx" ON "complaint_media"("complaint_id", "sort_order");

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_spot_id_fkey" FOREIGN KEY ("spot_id") REFERENCES "spots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaints" ADD CONSTRAINT "complaints_assigned_to_fkey" FOREIGN KEY ("assigned_to") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_events" ADD CONSTRAINT "complaint_events_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_events" ADD CONSTRAINT "complaint_events_actor_id_fkey" FOREIGN KEY ("actor_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_media" ADD CONSTRAINT "complaint_media_complaint_id_fkey" FOREIGN KEY ("complaint_id") REFERENCES "complaints"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "complaint_media" ADD CONSTRAINT "complaint_media_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- ---------------------------------------------------------------------------
-- Reviewed constraints (WP-22, workflows.md section 8). Additive only: new
-- tables, no backfill. Rollback: drop the three tables and three enum types.
-- ---------------------------------------------------------------------------

ALTER TABLE "complaints"
  ADD CONSTRAINT "complaints_reopen_once_check" CHECK ("reopen_count" BETWEEN 0 AND 1),
  ADD CONSTRAINT "complaints_description_check"
    CHECK (char_length(btrim("description")) BETWEEN 10 AND 2000),
  ADD CONSTRAINT "complaints_resolved_at_check"
    CHECK ("status" NOT IN ('RESOLVED', 'CLOSED') OR "resolved_at" IS NOT NULL),
  ADD CONSTRAINT "complaints_closed_at_check"
    CHECK (("status" = 'CLOSED') = ("closed_at" IS NOT NULL));

ALTER TABLE "complaint_events"
  ADD CONSTRAINT "complaint_events_note_check"
    CHECK ("note" IS NULL OR char_length("note") BETWEEN 1 AND 1000),
  -- A note event always carries its note.
  ADD CONSTRAINT "complaint_events_note_required_check"
    CHECK ("action" <> 'NOTE' OR "note" IS NOT NULL);

-- Complaint history is append-only: corrections are new events.
CREATE FUNCTION "forbid_complaint_event_change"() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION '% is append-only; add a new event instead', TG_TABLE_NAME
    USING ERRCODE = '42501';
END;
$$;

CREATE TRIGGER "complaint_events_append_only" BEFORE UPDATE OR DELETE ON "complaint_events"
  FOR EACH ROW EXECUTE FUNCTION "forbid_complaint_event_change"();
