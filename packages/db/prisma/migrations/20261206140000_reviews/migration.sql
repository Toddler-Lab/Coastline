-- WP-25 Reviews: one review per completed booking, provider replies once, operator hides.
-- Additive only.

-- CreateEnum
CREATE TYPE "ReviewStatus" AS ENUM ('PUBLISHED', 'HIDDEN');

-- CreateTable
CREATE TABLE "reviews" (
    "id" UUID NOT NULL,
    "booking_ref" TEXT NOT NULL,
    "listing_id" UUID NOT NULL,
    "provider_id" UUID NOT NULL,
    "tourist_id" UUID NOT NULL,
    "rating" INTEGER NOT NULL,
    "body" VARCHAR(2000) NOT NULL,
    "reply" VARCHAR(1000),
    "replied_at" TIMESTAMPTZ(6),
    "status" "ReviewStatus" NOT NULL DEFAULT 'PUBLISHED',
    "hidden_reason" VARCHAR(500),
    "hidden_at" TIMESTAMPTZ(6),
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "reviews_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "reviews_booking_ref_key" ON "reviews"("booking_ref");

-- CreateIndex
CREATE INDEX "reviews_listing_id_status_created_at_idx" ON "reviews"("listing_id", "status", "created_at");

-- CreateIndex
CREATE INDEX "reviews_provider_id_created_at_idx" ON "reviews"("provider_id", "created_at");

-- CreateIndex
CREATE INDEX "reviews_tourist_id_created_at_idx" ON "reviews"("tourist_id", "created_at");

-- CreateIndex
CREATE INDEX "reviews_status_created_at_idx" ON "reviews"("status", "created_at");

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_listing_id_fkey" FOREIGN KEY ("listing_id") REFERENCES "listings"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_provider_id_fkey" FOREIGN KEY ("provider_id") REFERENCES "providers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_tourist_id_fkey" FOREIGN KEY ("tourist_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Integrity rules the API also validates (workflows.md section 9).
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_rating_range" CHECK ("rating" BETWEEN 1 AND 5);
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_body_length" CHECK (char_length(btrim("body")) BETWEEN 1 AND 2000);
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_reply_length" CHECK ("reply" IS NULL OR char_length(btrim("reply")) BETWEEN 1 AND 1000);
-- A reply and its timestamp are written together, once.
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_reply_pair" CHECK (("reply" IS NULL) = ("replied_at" IS NULL));
-- A hidden review always records when and why.
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_hidden_pair" CHECK (("status" = 'HIDDEN') = ("hidden_at" IS NOT NULL AND "hidden_reason" IS NOT NULL));
