-- CreateEnum
CREATE TYPE "PhotographerBookingMode" AS ENUM ('INSTANT_BOOK', 'REQUEST_ONLY');

-- CreateEnum
CREATE TYPE "PhotoPriceUnit" AS ENUM ('PER_PACKAGE', 'PER_PHOTO', 'PER_HOUR');

-- CreateEnum
CREATE TYPE "QuoteRequestStatus" AS ENUM ('OPEN', 'ACCEPTED', 'CANCELLED', 'EXPIRED');

-- CreateEnum
CREATE TYPE "BidStatus" AS ENUM ('ACTIVE', 'COUNTERED', 'WITHDRAWN', 'ACCEPTED', 'DECLINED', 'CLOSED');

-- CreateEnum
CREATE TYPE "BidCounterStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED');

-- CreateEnum
CREATE TYPE "PhotoJobStatus" AS ENUM ('PENDING_PAYMENT', 'AWAITING_APPROVAL', 'SCHEDULED', 'IN_PROGRESS', 'DELIVERED', 'SETTLED', 'DISPUTED', 'CANCELLED');

-- DropIndex
DROP INDEX "beach_points_sort_order_idx";

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "photo_job_id" UUID;

-- CreateTable
CREATE TABLE "photographer_profiles" (
    "id" UUID NOT NULL,
    "public_id" TEXT NOT NULL,
    "provider_id" UUID NOT NULL,
    "spot_id" UUID,
    "specialty" TEXT NOT NULL,
    "bio" TEXT NOT NULL,
    "languages" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "styles" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "booking_mode" "PhotographerBookingMode" NOT NULL DEFAULT 'INSTANT_BOOK',
    "response_minutes" INTEGER NOT NULL DEFAULT 15,
    "rating" DOUBLE PRECISION NOT NULL DEFAULT 5.0,
    "review_count" INTEGER NOT NULL DEFAULT 0,
    "cover_image" TEXT NOT NULL,
    "secondary_image" TEXT,
    "portfolio_keys" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "is_published" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "photographer_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photographer_packages" (
    "id" UUID NOT NULL,
    "photographer_id" UUID NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "price_unit" "PhotoPriceUnit" NOT NULL,
    "unit_price_minor" INTEGER NOT NULL,
    "included_count" INTEGER NOT NULL,
    "extra_unit_price_minor" INTEGER NOT NULL DEFAULT 0,
    "duration_minutes" INTEGER NOT NULL DEFAULT 30,
    "delivery_hours" INTEGER NOT NULL DEFAULT 24,
    "format" TEXT NOT NULL DEFAULT 'Edited JPEG',
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "photographer_packages_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "quote_requests" (
    "id" UUID NOT NULL,
    "public_ref" TEXT NOT NULL,
    "tourist_id" UUID NOT NULL,
    "destination_id" UUID NOT NULL,
    "spot_id" UUID,
    "shoot_date" TEXT NOT NULL,
    "time_window" TEXT NOT NULL,
    "party_size" TEXT NOT NULL,
    "style" TEXT NOT NULL,
    "expected_count" INTEGER NOT NULL DEFAULT 20,
    "budget_minor" INTEGER,
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "notes" TEXT,
    "bids_close_at" TIMESTAMPTZ(6) NOT NULL,
    "status" "QuoteRequestStatus" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "quote_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bids" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "package_id" UUID,
    "price_unit" "PhotoPriceUnit" NOT NULL,
    "unit_price_minor" INTEGER NOT NULL,
    "included_count" INTEGER NOT NULL,
    "extra_unit_price_minor" INTEGER NOT NULL DEFAULT 0,
    "estimated_total_minor" INTEGER NOT NULL,
    "delivery_hours" INTEGER NOT NULL DEFAULT 24,
    "message" TEXT,
    "status" "BidStatus" NOT NULL DEFAULT 'ACTIVE',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "bids_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bid_counters" (
    "id" UUID NOT NULL,
    "bid_id" UUID NOT NULL,
    "proposed_unit_price_minor" INTEGER NOT NULL,
    "proposed_total_minor" INTEGER NOT NULL,
    "message" TEXT,
    "status" "BidCounterStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "bid_counters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "photo_jobs" (
    "id" UUID NOT NULL,
    "public_ref" TEXT NOT NULL,
    "tourist_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "photographer_id" UUID NOT NULL,
    "request_id" UUID,
    "bid_id" UUID,
    "package_id" UUID,
    "shoot_date" TEXT NOT NULL,
    "time_slot" TEXT NOT NULL,
    "price_unit" "PhotoPriceUnit" NOT NULL,
    "unit_price_minor" INTEGER NOT NULL,
    "included_count" INTEGER NOT NULL,
    "extra_unit_price_minor" INTEGER NOT NULL DEFAULT 0,
    "deposit_minor" INTEGER NOT NULL,
    "estimated_total_minor" INTEGER NOT NULL,
    "delivered_count" INTEGER,
    "selected_count" INTEGER,
    "final_total_minor" INTEGER,
    "delivery_link" TEXT,
    "delivered_at" TIMESTAMPTZ(6),
    "settled_at" TIMESTAMPTZ(6),
    "dispute_reason" TEXT,
    "dispute_resolution" TEXT,
    "rating" INTEGER,
    "review_comment" TEXT,
    "reviewed_at" TIMESTAMPTZ(6),
    "status" "PhotoJobStatus" NOT NULL DEFAULT 'SCHEDULED',
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "photo_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_previews" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "image_url" TEXT NOT NULL,
    "caption" TEXT,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "selected" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_previews_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "job_messages" (
    "id" UUID NOT NULL,
    "job_id" UUID NOT NULL,
    "sender_user_id" UUID NOT NULL,
    "body" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "job_messages_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "photographer_profiles_public_id_key" ON "photographer_profiles"("public_id");

-- CreateIndex
CREATE UNIQUE INDEX "photographer_profiles_provider_id_key" ON "photographer_profiles"("provider_id");

-- CreateIndex
CREATE INDEX "photographer_profiles_is_published_rating_idx" ON "photographer_profiles"("is_published", "rating");

-- CreateIndex
CREATE INDEX "photographer_profiles_spot_id_idx" ON "photographer_profiles"("spot_id");

-- CreateIndex
CREATE INDEX "photographer_packages_photographer_id_is_active_sort_order_idx" ON "photographer_packages"("photographer_id", "is_active", "sort_order");

-- CreateIndex
CREATE UNIQUE INDEX "photographer_packages_photographer_id_code_key" ON "photographer_packages"("photographer_id", "code");

-- CreateIndex
CREATE UNIQUE INDEX "quote_requests_public_ref_key" ON "quote_requests"("public_ref");

-- CreateIndex
CREATE INDEX "quote_requests_status_bids_close_at_idx" ON "quote_requests"("status", "bids_close_at");

-- CreateIndex
CREATE INDEX "quote_requests_destination_id_status_idx" ON "quote_requests"("destination_id", "status");

-- CreateIndex
CREATE INDEX "quote_requests_tourist_id_created_at_idx" ON "quote_requests"("tourist_id", "created_at");

-- CreateIndex
CREATE INDEX "bids_request_id_status_idx" ON "bids"("request_id", "status");

-- CreateIndex
CREATE INDEX "bids_provider_id_created_at_idx" ON "bids"("provider_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "bid_counters_bid_id_key" ON "bid_counters"("bid_id");

-- CreateIndex
CREATE UNIQUE INDEX "photo_jobs_public_ref_key" ON "photo_jobs"("public_ref");

-- CreateIndex
CREATE UNIQUE INDEX "photo_jobs_request_id_key" ON "photo_jobs"("request_id");

-- CreateIndex
CREATE UNIQUE INDEX "photo_jobs_bid_id_key" ON "photo_jobs"("bid_id");

-- CreateIndex
CREATE INDEX "photo_jobs_tourist_id_created_at_idx" ON "photo_jobs"("tourist_id", "created_at");

-- CreateIndex
CREATE INDEX "photo_jobs_provider_id_status_shoot_date_idx" ON "photo_jobs"("provider_id", "status", "shoot_date");

-- CreateIndex
CREATE INDEX "photo_jobs_status_delivered_at_idx" ON "photo_jobs"("status", "delivered_at");

-- CreateIndex
CREATE INDEX "job_previews_job_id_sort_order_idx" ON "job_previews"("job_id", "sort_order");

-- CreateIndex
CREATE INDEX "job_messages_job_id_created_at_idx" ON "job_messages"("job_id", "created_at");

-- CreateIndex
CREATE INDEX "payments_photo_job_id_created_at_idx" ON "payments"("photo_job_id", "created_at");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_photo_job_id_fkey" FOREIGN KEY ("photo_job_id") REFERENCES "photo_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photographer_profiles" ADD CONSTRAINT "photographer_profiles_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photographer_profiles" ADD CONSTRAINT "photographer_profiles_spot_id_fkey" FOREIGN KEY ("spot_id") REFERENCES "spots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photographer_packages" ADD CONSTRAINT "photographer_packages_photographer_id_fkey" FOREIGN KEY ("photographer_id") REFERENCES "photographer_profiles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "quote_requests" ADD CONSTRAINT "quote_requests_spot_id_fkey" FOREIGN KEY ("spot_id") REFERENCES "spots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bids" ADD CONSTRAINT "bids_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "quote_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bids" ADD CONSTRAINT "bids_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bids" ADD CONSTRAINT "bids_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "photographer_packages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bid_counters" ADD CONSTRAINT "bid_counters_bid_id_fkey" FOREIGN KEY ("bid_id") REFERENCES "bids"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_jobs" ADD CONSTRAINT "photo_jobs_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_jobs" ADD CONSTRAINT "photo_jobs_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_jobs" ADD CONSTRAINT "photo_jobs_photographer_id_fkey" FOREIGN KEY ("photographer_id") REFERENCES "photographer_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_jobs" ADD CONSTRAINT "photo_jobs_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "quote_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_jobs" ADD CONSTRAINT "photo_jobs_bid_id_fkey" FOREIGN KEY ("bid_id") REFERENCES "bids"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "photo_jobs" ADD CONSTRAINT "photo_jobs_package_id_fkey" FOREIGN KEY ("package_id") REFERENCES "photographer_packages"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_previews" ADD CONSTRAINT "job_previews_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "photo_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_messages" ADD CONSTRAINT "job_messages_job_id_fkey" FOREIGN KEY ("job_id") REFERENCES "photo_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "job_messages" ADD CONSTRAINT "job_messages_sender_user_id_fkey" FOREIGN KEY ("sender_user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
