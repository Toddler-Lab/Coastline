-- CreateEnum
CREATE TYPE "ListingType" AS ENUM ('RIDE', 'BOAT', 'TOUR', 'ACTIVITY', 'TICKET', 'SHOPPING', 'FACILITY');

-- CreateEnum
CREATE TYPE "BookingMode" AS ENUM ('TIME_SLOT', 'DEPARTURE', 'ENTRY', 'INFO');

-- CreateEnum
CREATE TYPE "ListingStatus" AS ENUM ('DRAFT', 'PENDING_REVIEW', 'ACTIVE', 'CHANGES_REQUESTED', 'REJECTED', 'SUSPENDED', 'ARCHIVED');

-- CreateEnum
CREATE TYPE "OfferingPriceUnit" AS ENUM ('PER_BOOKING', 'PER_PERSON', 'PER_SEAT', 'PER_HOUR', 'PER_PACKAGE', 'PER_TICKET');

-- CreateEnum
CREATE TYPE "OfferingBookingStatus" AS ENUM ('PENDING_PAYMENT', 'CONFIRMED', 'CHECKED_IN', 'COMPLETED', 'CANCELLED', 'EXPIRED', 'NO_SHOW');

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "booking_id" UUID;

-- CreateTable
CREATE TABLE "listings" (
    "id" UUID NOT NULL,
    "public_id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "provider_id" UUID NOT NULL,
    "destination_id" UUID NOT NULL,
    "spot_id" UUID,
    "type" "ListingType" NOT NULL,
    "booking_mode" "BookingMode" NOT NULL,
    "status" "ListingStatus" NOT NULL DEFAULT 'ACTIVE',
    "title" TEXT NOT NULL,
    "title_bn" TEXT,
    "summary" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "latitude" DOUBLE PRECISION,
    "longitude" DOUBLE PRECISION,
    "attributes" JSONB NOT NULL DEFAULT '{}',
    "cancellation_policy" JSONB NOT NULL DEFAULT '{}',
    "from_price_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "rating_avg" DOUBLE PRECISION NOT NULL DEFAULT 4.8,
    "rating_count" INTEGER NOT NULL DEFAULT 0,
    "published_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "listings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "listing_media" (
    "id" UUID NOT NULL,
    "listing_id" UUID NOT NULL,
    "url" TEXT NOT NULL,
    "sort_order" INTEGER NOT NULL DEFAULT 0,
    "alt" TEXT,
    "alt_bn" TEXT,

    CONSTRAINT "listing_media_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offerings" (
    "id" UUID NOT NULL,
    "listing_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "name_bn" TEXT,
    "description" TEXT,
    "price_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "price_unit" "OfferingPriceUnit" NOT NULL DEFAULT 'PER_PERSON',
    "included_count" INTEGER,
    "extra_unit_price_minor" INTEGER,
    "duration_minutes" INTEGER,
    "capacity" INTEGER NOT NULL DEFAULT 10,
    "min_qty" INTEGER NOT NULL DEFAULT 1,
    "max_qty" INTEGER NOT NULL DEFAULT 8,
    "is_active" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "offerings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offering_schedules" (
    "id" UUID NOT NULL,
    "offering_id" UUID NOT NULL,
    "days_of_week" INTEGER[],
    "start_times" TEXT[],
    "valid_from" DATE NOT NULL,
    "valid_to" DATE NOT NULL,
    "is_active" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "offering_schedules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "offering_slots" (
    "id" UUID NOT NULL,
    "offering_id" UUID NOT NULL,
    "starts_at" TIMESTAMPTZ(6) NOT NULL,
    "ends_at" TIMESTAMPTZ(6) NOT NULL,
    "capacity" INTEGER NOT NULL,
    "booked" INTEGER NOT NULL DEFAULT 0,
    "is_blocked" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "offering_slots_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "bookings" (
    "id" UUID NOT NULL,
    "public_ref" TEXT NOT NULL,
    "tourist_id" UUID NOT NULL,
    "listing_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "destination_id" UUID NOT NULL,
    "spot_id" UUID,
    "status" "OfferingBookingStatus" NOT NULL DEFAULT 'PENDING_PAYMENT',
    "total_minor" INTEGER NOT NULL,
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "commission_bps" INTEGER NOT NULL DEFAULT 1000,
    "cancellation_policy" JSONB NOT NULL DEFAULT '{}',
    "snapshot" JSONB NOT NULL DEFAULT '{}',
    "hold_expires_at" TIMESTAMPTZ(6),
    "checked_in_at" TIMESTAMPTZ(6),
    "cancelled_at" TIMESTAMPTZ(6),
    "cancel_reason" TEXT,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "bookings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "booking_lines" (
    "id" UUID NOT NULL,
    "booking_id" UUID NOT NULL,
    "offering_id" UUID NOT NULL,
    "slot_id" UUID,
    "quantity" INTEGER NOT NULL,
    "unit_price_minor" INTEGER NOT NULL,
    "line_total_minor" INTEGER NOT NULL,
    "name_snapshot" TEXT NOT NULL,

    CONSTRAINT "booking_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "listings_public_id_key" ON "listings"("public_id");

-- CreateIndex
CREATE UNIQUE INDEX "listings_slug_key" ON "listings"("slug");

-- CreateIndex
CREATE INDEX "listings_destination_id_type_status_idx" ON "listings"("destination_id", "type", "status");

-- CreateIndex
CREATE INDEX "listings_spot_id_status_idx" ON "listings"("spot_id", "status");

-- CreateIndex
CREATE INDEX "listings_provider_id_status_idx" ON "listings"("provider_id", "status");

-- CreateIndex
CREATE INDEX "listing_media_listing_id_sort_order_idx" ON "listing_media"("listing_id", "sort_order");

-- CreateIndex
CREATE INDEX "offerings_listing_id_is_active_idx" ON "offerings"("listing_id", "is_active");

-- CreateIndex
CREATE INDEX "offering_schedules_offering_id_is_active_idx" ON "offering_schedules"("offering_id", "is_active");

-- CreateIndex
CREATE INDEX "offering_slots_offering_id_starts_at_idx" ON "offering_slots"("offering_id", "starts_at");

-- CreateIndex
CREATE UNIQUE INDEX "offering_slots_offering_id_starts_at_key" ON "offering_slots"("offering_id", "starts_at");

-- CreateIndex
CREATE UNIQUE INDEX "bookings_public_ref_key" ON "bookings"("public_ref");

-- CreateIndex
CREATE INDEX "bookings_tourist_id_created_at_idx" ON "bookings"("tourist_id", "created_at");

-- CreateIndex
CREATE INDEX "bookings_provider_id_status_created_at_idx" ON "bookings"("provider_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "bookings_status_hold_expires_at_idx" ON "bookings"("status", "hold_expires_at");

-- CreateIndex
CREATE INDEX "booking_lines_booking_id_idx" ON "booking_lines"("booking_id");

-- CreateIndex
CREATE INDEX "payments_booking_id_created_at_idx" ON "payments"("booking_id", "created_at");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listings" ADD CONSTRAINT "listings_spot_id_fkey" FOREIGN KEY ("spot_id") REFERENCES "spots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "listing_media" ADD CONSTRAINT "listing_media_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offerings" ADD CONSTRAINT "offerings_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offering_schedules" ADD CONSTRAINT "offering_schedules_offering_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "offerings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "offering_slots" ADD CONSTRAINT "offering_slots_offering_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "offerings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "bookings" ADD CONSTRAINT "bookings_spot_id_fkey" FOREIGN KEY ("spot_id") REFERENCES "spots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_lines" ADD CONSTRAINT "booking_lines_booking_id_fkey" FOREIGN KEY ("booking_id") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_lines" ADD CONSTRAINT "booking_lines_offering_id_fkey" FOREIGN KEY ("offering_id") REFERENCES "offerings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "booking_lines" ADD CONSTRAINT "booking_lines_slot_id_fkey" FOREIGN KEY ("slot_id") REFERENCES "offering_slots"("id") ON DELETE SET NULL ON UPDATE CASCADE;
