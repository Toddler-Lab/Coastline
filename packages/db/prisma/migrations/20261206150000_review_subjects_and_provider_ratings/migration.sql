-- WP-25 follow-up: one review system for every booking type.
-- * Photo jobs and rides have no listing: the review rates the provider (listing_id NULL).
-- * Text is optional: a rating alone counts toward the averages.
-- * Providers carry their own rating, recalculated from published reviews.
-- * Existing photo-job reviews (stored on photo_jobs) are copied into reviews.
-- Additive: no column is dropped and photo_jobs keeps its review columns.

-- AlterTable
ALTER TABLE "providers" ADD COLUMN     "rating_avg" DOUBLE PRECISION NOT NULL DEFAULT 0,
ADD COLUMN     "rating_count" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "reviews" ALTER COLUMN "listing_id" DROP NOT NULL,
ALTER COLUMN "body" DROP NOT NULL;

ALTER TABLE "reviews" DROP CONSTRAINT "reviews_body_length";
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_body_length" CHECK ("body" IS NULL OR char_length(btrim("body")) BETWEEN 1 AND 2000);
ALTER TABLE "providers" ADD CONSTRAINT "providers_rating_range" CHECK ("rating_count" >= 0 AND "rating_avg" >= 0 AND "rating_avg" <= 5);

-- Backfill: photo-job reviews written before reviews existed.
INSERT INTO "reviews" ("id", "booking_ref", "listing_id", "provider_id", "tourist_id", "rating", "body", "status", "created_at", "updated_at")
SELECT gen_random_uuid(), j."public_ref", NULL, j."provider_id", j."tourist_id", j."rating",
       NULLIF(btrim(j."review_comment"), ''), 'PUBLISHED', j."reviewed_at", j."reviewed_at"
FROM "photo_jobs" j
WHERE j."reviewed_at" IS NOT NULL AND j."rating" BETWEEN 1 AND 5
ON CONFLICT ("booking_ref") DO NOTHING;

-- Backfill: provider ratings from published reviews.
UPDATE "providers" p
SET "rating_avg" = s.avg, "rating_count" = s.cnt
FROM (
  SELECT "provider_id", ROUND(AVG("rating")::numeric, 2)::double precision AS avg, COUNT(*)::int AS cnt
  FROM "reviews" WHERE "status" = 'PUBLISHED' GROUP BY "provider_id"
) s
WHERE p."id" = s."provider_id";
