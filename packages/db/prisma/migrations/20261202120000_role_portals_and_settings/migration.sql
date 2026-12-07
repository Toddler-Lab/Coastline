-- Role-scoped operational panels (WP-16, WP-17, WP-18, WP-20):
-- Adds `settings` table, provider review notes & private document references,
-- listing status reasons, `beach_points.provider_id`, and formal listing FK links.
-- Rollback note: forward-only migration; drop `settings` and added columns/FKs if reverting.

-- 1. Platform settings table
CREATE TABLE IF NOT EXISTS "settings" (
    "key" TEXT NOT NULL,
    "value" JSONB NOT NULL,
    "description" TEXT,
    "updated_by_id" UUID,
    "updated_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "settings_pkey" PRIMARY KEY ("key")
);

ALTER TABLE "settings"
    ADD CONSTRAINT "settings_updated_by_id_fkey"
    FOREIGN KEY ("updated_by_id") REFERENCES "users"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- 2. Provider review metadata & private verification documents
ALTER TABLE "providers"
    ADD COLUMN IF NOT EXISTS "review_note" TEXT,
    ADD COLUMN IF NOT EXISTS "document_media_ids" UUID[] NOT NULL DEFAULT ARRAY[]::UUID[];

-- 3. Listing moderation feedback
ALTER TABLE "listings"
    ADD COLUMN IF NOT EXISTS "status_reason" TEXT;

-- 4. BeachPoint provider ownership and formal listing foreign keys across engines
ALTER TABLE "beach_points"
    ADD COLUMN IF NOT EXISTS "provider_id" UUID;

-- Backfill beach_points.provider_id from linked canonical listings when present
UPDATE "beach_points" bp
SET "provider_id" = l."provider_id"
FROM "listings" l
WHERE bp."listing_id" = l."id"
  AND bp."provider_id" IS NULL;

CREATE INDEX IF NOT EXISTS "beach_points_provider_id_idx" ON "beach_points"("provider_id");

ALTER TABLE "beach_points"
    ADD CONSTRAINT "beach_points_provider_id_fkey"
    FOREIGN KEY ("provider_id") REFERENCES "providers"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "beach_points"
    ADD CONSTRAINT "beach_points_listing_id_fkey"
    FOREIGN KEY ("listing_id") REFERENCES "listings"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "hotels"
    ADD CONSTRAINT "hotels_listing_id_fkey"
    FOREIGN KEY ("listing_id") REFERENCES "listings"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "dining_venues"
    ADD CONSTRAINT "dining_venues_listing_id_fkey"
    FOREIGN KEY ("listing_id") REFERENCES "listings"("id")
    ON DELETE SET NULL ON UPDATE CASCADE;

-- 5. Seed default platform settings (idempotent)
INSERT INTO "settings" ("key", "value", "description", "updated_at")
VALUES
    ('default_commission_bps', '1000'::jsonb, 'Default platform commission in basis points (1000 = 10%)', NOW()),
    ('photo_deposit_percent', '20'::jsonb, 'Default deposit percentage for accepted photographer and guide bids', NOW()),
    ('booking_hold_minutes', '10'::jsonb, 'Minutes inventory is held while a pending checkout completes', NOW()),
    ('complaint_ack_hours', '2'::jsonb, 'Target desk acknowledgement window in hours for visitor complaints', NOW()),
    ('lost_found_hold_days', '30'::jsonb, 'Days unclaimed found items are held before expiry review', NOW())
ON CONFLICT ("key") DO NOTHING;
