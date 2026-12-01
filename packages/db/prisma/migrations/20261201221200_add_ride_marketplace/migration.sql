-- CreateEnum
CREATE TYPE "VehicleType" AS ENUM ('BIKE', 'TOMTOM_CNG', 'CAR', 'MICROBUS', 'JEEP');

-- CreateEnum
CREATE TYPE "RidePriceUnit" AS ENUM ('PER_TRIP', 'PER_HOUR', 'FULL_DAY', 'PER_SEAT');

-- CreateEnum
CREATE TYPE "RideJobStatus" AS ENUM ('PENDING_DEPOSIT', 'CONFIRMED', 'IN_PROGRESS', 'COMPLETED', 'SETTLED', 'CANCELLED', 'DISPUTED');

-- CreateEnum
CREATE TYPE "TouristOfferStatus" AS ENUM ('PENDING', 'ACCEPTED', 'COUNTERED', 'DECLINED');

-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "ride_job_id" UUID;

-- CreateTable
CREATE TABLE "ride_quote_requests" (
    "id" UUID NOT NULL,
    "public_ref" TEXT NOT NULL,
    "tourist_id" UUID NOT NULL,
    "destination_id" UUID NOT NULL,
    "spot_id" UUID,
    "vehicle_type" "VehicleType" NOT NULL,
    "with_driver" BOOLEAN NOT NULL DEFAULT true,
    "ride_date" TEXT NOT NULL,
    "time_window" TEXT NOT NULL,
    "pickup_point" TEXT NOT NULL,
    "dropoff_point" TEXT NOT NULL,
    "passenger_count" INTEGER NOT NULL DEFAULT 1,
    "price_unit" "RidePriceUnit" NOT NULL DEFAULT 'FULL_DAY',
    "estimated_hours" INTEGER NOT NULL DEFAULT 8,
    "budget_minor" INTEGER,
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "notes" TEXT,
    "bids_close_at" TIMESTAMPTZ(6) NOT NULL,
    "status" "QuoteRequestStatus" NOT NULL DEFAULT 'OPEN',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ride_quote_requests_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_bids" (
    "id" UUID NOT NULL,
    "request_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "vehicle_type" "VehicleType" NOT NULL,
    "vehicle_label" TEXT NOT NULL,
    "with_driver" BOOLEAN NOT NULL DEFAULT true,
    "price_unit" "RidePriceUnit" NOT NULL,
    "unit_price_minor" INTEGER NOT NULL,
    "included_hours" INTEGER NOT NULL DEFAULT 8,
    "extra_hour_price_minor" INTEGER NOT NULL DEFAULT 0,
    "estimated_total_minor" INTEGER NOT NULL,
    "message" TEXT,
    "status" "BidStatus" NOT NULL DEFAULT 'ACTIVE',
    "revision" INTEGER NOT NULL DEFAULT 1,
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ride_bids_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_bid_counters" (
    "id" UUID NOT NULL,
    "bid_id" UUID NOT NULL,
    "proposed_unit_price_minor" INTEGER NOT NULL,
    "proposed_total_minor" INTEGER NOT NULL,
    "message" TEXT,
    "status" "BidCounterStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ride_bid_counters_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_vehicle_offers" (
    "id" UUID NOT NULL,
    "public_ref" TEXT NOT NULL,
    "tourist_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "package_slug" TEXT NOT NULL,
    "package_title" TEXT NOT NULL,
    "vehicle_type" "VehicleType" NOT NULL,
    "vehicle_model" TEXT NOT NULL,
    "with_driver" BOOLEAN NOT NULL DEFAULT true,
    "destination_slug" TEXT NOT NULL,
    "listed_fare_minor" INTEGER NOT NULL,
    "offered_fare_minor" INTEGER NOT NULL,
    "counter_fare_minor" INTEGER,
    "ride_date" TEXT NOT NULL,
    "pickup_time" TEXT NOT NULL,
    "pickup_point" TEXT NOT NULL,
    "message" TEXT,
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "status" "TouristOfferStatus" NOT NULL DEFAULT 'PENDING',
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ride_vehicle_offers_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ride_jobs" (
    "id" UUID NOT NULL,
    "public_ref" TEXT NOT NULL,
    "tourist_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "request_id" UUID,
    "bid_id" UUID,
    "vehicle_type" "VehicleType" NOT NULL,
    "vehicle_label" TEXT NOT NULL,
    "with_driver" BOOLEAN NOT NULL DEFAULT true,
    "destination_name" TEXT NOT NULL,
    "pickup_point" TEXT NOT NULL,
    "dropoff_point" TEXT NOT NULL,
    "ride_date" TEXT NOT NULL,
    "time_window" TEXT NOT NULL,
    "passenger_count" INTEGER NOT NULL DEFAULT 1,
    "price_unit" "RidePriceUnit" NOT NULL,
    "unit_price_minor" INTEGER NOT NULL,
    "included_hours" INTEGER NOT NULL DEFAULT 8,
    "extra_hour_price_minor" INTEGER NOT NULL DEFAULT 0,
    "estimated_total_minor" INTEGER NOT NULL,
    "deposit_minor" INTEGER NOT NULL,
    "deposit_paid_minor" INTEGER NOT NULL DEFAULT 0,
    "actual_hours" INTEGER,
    "final_total_minor" INTEGER,
    "balance_minor" INTEGER,
    "balance_paid_minor" INTEGER NOT NULL DEFAULT 0,
    "deposit_payment_id" UUID,
    "balance_payment_id" UUID,
    "currency" CHAR(3) NOT NULL DEFAULT 'BDT',
    "status" "RideJobStatus" NOT NULL DEFAULT 'PENDING_DEPOSIT',
    "started_at" TIMESTAMPTZ(6),
    "completed_at" TIMESTAMPTZ(6),
    "settled_at" TIMESTAMPTZ(6),
    "auto_settle_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "ride_jobs_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "ride_quote_requests_public_ref_key" ON "ride_quote_requests"("public_ref");

-- CreateIndex
CREATE INDEX "ride_quote_requests_status_bids_close_at_idx" ON "ride_quote_requests"("status", "bids_close_at");

-- CreateIndex
CREATE INDEX "ride_quote_requests_destination_id_status_idx" ON "ride_quote_requests"("destination_id", "status");

-- CreateIndex
CREATE INDEX "ride_quote_requests_tourist_id_created_at_idx" ON "ride_quote_requests"("tourist_id", "created_at");

-- CreateIndex
CREATE INDEX "ride_bids_request_id_status_idx" ON "ride_bids"("request_id", "status");

-- CreateIndex
CREATE INDEX "ride_bids_provider_id_created_at_idx" ON "ride_bids"("provider_id", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ride_bid_counters_bid_id_key" ON "ride_bid_counters"("bid_id");

-- CreateIndex
CREATE UNIQUE INDEX "ride_vehicle_offers_public_ref_key" ON "ride_vehicle_offers"("public_ref");

-- CreateIndex
CREATE INDEX "ride_vehicle_offers_tourist_id_created_at_idx" ON "ride_vehicle_offers"("tourist_id", "created_at");

-- CreateIndex
CREATE INDEX "ride_vehicle_offers_provider_id_status_created_at_idx" ON "ride_vehicle_offers"("provider_id", "status", "created_at");

-- CreateIndex
CREATE UNIQUE INDEX "ride_jobs_public_ref_key" ON "ride_jobs"("public_ref");

-- CreateIndex
CREATE UNIQUE INDEX "ride_jobs_request_id_key" ON "ride_jobs"("request_id");

-- CreateIndex
CREATE UNIQUE INDEX "ride_jobs_bid_id_key" ON "ride_jobs"("bid_id");

-- CreateIndex
CREATE INDEX "ride_jobs_tourist_id_created_at_idx" ON "ride_jobs"("tourist_id", "created_at");

-- CreateIndex
CREATE INDEX "ride_jobs_provider_id_status_created_at_idx" ON "ride_jobs"("provider_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "payments_ride_job_id_created_at_idx" ON "payments"("ride_job_id", "created_at");

-- AddForeignKey
ALTER TABLE "payments" ADD CONSTRAINT "payments_ride_job_id_fkey" FOREIGN KEY ("ride_job_id") REFERENCES "ride_jobs"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_quote_requests" ADD CONSTRAINT "ride_quote_requests_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_quote_requests" ADD CONSTRAINT "ride_quote_requests_destination_id_fkey" FOREIGN KEY ("destination_id") REFERENCES "destinations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_quote_requests" ADD CONSTRAINT "ride_quote_requests_spot_id_fkey" FOREIGN KEY ("spot_id") REFERENCES "spots"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_bids" ADD CONSTRAINT "ride_bids_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ride_quote_requests"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_bids" ADD CONSTRAINT "ride_bids_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_bid_counters" ADD CONSTRAINT "ride_bid_counters_bid_id_fkey" FOREIGN KEY ("bid_id") REFERENCES "ride_bids"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_vehicle_offers" ADD CONSTRAINT "ride_vehicle_offers_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_vehicle_offers" ADD CONSTRAINT "ride_vehicle_offers_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_jobs" ADD CONSTRAINT "ride_jobs_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_jobs" ADD CONSTRAINT "ride_jobs_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_jobs" ADD CONSTRAINT "ride_jobs_request_id_fkey" FOREIGN KEY ("request_id") REFERENCES "ride_quote_requests"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_jobs" ADD CONSTRAINT "ride_jobs_bid_id_fkey" FOREIGN KEY ("bid_id") REFERENCES "ride_bids"("id") ON DELETE SET NULL ON UPDATE CASCADE;

