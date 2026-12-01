-- Phase B (WP-05, WP-06, WP-07, WP-09): Schema changes, HotelZone -> area backfill,
-- Provider public_id backfill, Media & ListingRevision & ProviderServiceType tables, pg_trgm.
-- Rollback note: forward-only migration; restore from snapshot if reverting enum drops.

-- Enable trigram similarity for typo-tolerant search (WP-09)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateEnum
CREATE TYPE "ListingRevisionStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED');

-- CreateEnum
CREATE TYPE "MediaPurpose" AS ENUM ('LISTING', 'DESTINATION', 'SPOT', 'PORTFOLIO', 'LOST_FOUND', 'COMPLAINT', 'JOB_PREVIEW', 'PROVIDER_DOC');

-- CreateEnum
CREATE TYPE "MediaVisibility" AS ENUM ('PUBLIC', 'PRIVATE');

-- AlterEnum
ALTER TYPE "BookingMode" ADD VALUE IF NOT EXISTS 'NIGHTS';
ALTER TYPE "BookingMode" ADD VALUE IF NOT EXISTS 'ORDER';
ALTER TYPE "BookingMode" ADD VALUE IF NOT EXISTS 'QUOTE';

-- AlterEnum
ALTER TYPE "ListingType" ADD VALUE IF NOT EXISTS 'STAY';
ALTER TYPE "ListingType" ADD VALUE IF NOT EXISTS 'DINING';
ALTER TYPE "ListingType" ADD VALUE IF NOT EXISTS 'SUNBED';
ALTER TYPE "ListingType" ADD VALUE IF NOT EXISTS 'PHOTOGRAPHER';
ALTER TYPE "ListingType" ADD VALUE IF NOT EXISTS 'GUIDE';

-- DropIndex
DROP INDEX IF EXISTS "hotels_zone_is_active_idx";

-- Backfill hotels.area from legacy zone before setting NOT NULL and dropping zone
UPDATE "hotels"
SET "area" = INITCAP(REPLACE("zone"::text, '_', ' '))
WHERE "area" IS NULL;

-- AlterTable
ALTER TABLE "beach_points" ADD COLUMN IF NOT EXISTS "listing_id" UUID;

-- AlterTable
ALTER TABLE "destinations" ADD COLUMN IF NOT EXISTS "hero_media_id" UUID;

-- AlterTable
ALTER TABLE "dining_venues" ADD COLUMN IF NOT EXISTS "listing_id" UUID;

-- AlterTable
ALTER TABLE "hotels" DROP COLUMN "zone",
ADD COLUMN IF NOT EXISTS "listing_id" UUID,
ALTER COLUMN "area" SET NOT NULL;

-- AlterTable
ALTER TABLE "listing_media" ADD COLUMN IF NOT EXISTS "media_id" UUID;

-- AlterTable providers: add public_id nullable first, backfill, then NOT NULL
ALTER TABLE "providers" ADD COLUMN IF NOT EXISTS "about" TEXT,
ADD COLUMN IF NOT EXISTS "commission_override_bps" INTEGER,
ADD COLUMN IF NOT EXISTS "kind_summary" TEXT,
ADD COLUMN IF NOT EXISTS "logo_media_id" UUID,
ADD COLUMN IF NOT EXISTS "payout_method_label" TEXT,
ADD COLUMN IF NOT EXISTS "public_id" TEXT,
ADD COLUMN IF NOT EXISTS "verified_at" TIMESTAMPTZ(6);

UPDATE "providers"
SET "public_id" = 'PRV-' || UPPER(SUBSTRING(md5("id"::text), 1, 10))
WHERE "public_id" IS NULL;

ALTER TABLE "providers" ALTER COLUMN "public_id" SET NOT NULL;

-- AlterTable
ALTER TABLE "spots" ADD COLUMN IF NOT EXISTS "hero_media_id" UUID;

-- DropEnum
DROP TYPE "HotelZone";

-- CreateTable
CREATE TABLE "provider_service_types" (
    "id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "listing_type" "ListingType" NOT NULL,
    "status" "ProviderStatus" NOT NULL DEFAULT 'APPROVED',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "provider_service_types_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_revisions" (
    "id" UUID NOT NULL,
    "listing_id" UUID NOT NULL,
    "payload" JSONB NOT NULL,
    "status" "ListingRevisionStatus" NOT NULL DEFAULT 'PENDING',
    "submitted_by" UUID NOT NULL,
    "reviewed_by" UUID,
    "reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "listing_revisions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "media" (
    "id" UUID NOT NULL,
    "owner_user_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "mime" TEXT NOT NULL,
    "bytes" INTEGER NOT NULL,
    "width" INTEGER NOT NULL,
    "height" INTEGER NOT NULL,
    "purpose" "MediaPurpose" NOT NULL,
    "visibility" "MediaVisibility" NOT NULL DEFAULT 'PUBLIC',
    "credit" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "media_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "provider_service_types_listing_type_status_idx" ON "provider_service_types"("listing_type", "status");

-- CreateIndex
CREATE UNIQUE INDEX "provider_service_types_provider_id_listing_type_key" ON "provider_service_types"("provider_id", "listing_type");

-- CreateIndex
CREATE INDEX "listing_revisions_listing_id_status_idx" ON "listing_revisions"("listing_id", "status");

-- CreateIndex
CREATE UNIQUE INDEX "media_storage_key_key" ON "media"("storage_key");

-- CreateIndex
CREATE INDEX "media_owner_user_id_purpose_idx" ON "media"("owner_user_id", "purpose");

-- CreateIndex
CREATE UNIQUE INDEX "beach_points_listing_id_key" ON "beach_points"("listing_id");

-- CreateIndex
CREATE UNIQUE INDEX "dining_venues_listing_id_key" ON "dining_venues"("listing_id");

-- CreateIndex
CREATE UNIQUE INDEX "hotels_listing_id_key" ON "hotels"("listing_id");

-- CreateIndex
CREATE UNIQUE INDEX "providers_public_id_key" ON "providers"("public_id");

-- AddForeignKey
ALTER TABLE "provider_service_types" ADD CONSTRAINT "provider_service_types_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_media" ADD CONSTRAINT "listing_media_media_id_fkey" FOREIGN KEY ("media_id") REFERENCES "media"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_revisions" ADD CONSTRAINT "listing_revisions_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "media" ADD CONSTRAINT "media_owner_user_id_fkey" FOREIGN KEY ("owner_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
