-- WP-25 follow-up: ratings come only from published reviews.
-- New listings and photographer profiles start at 0 ("New") instead of a placeholder,
-- and existing rows are recomputed from the reviews table. Demo seeds may still write
-- sample figures into local databases; production data is never seeded.

ALTER TABLE "listings" ALTER COLUMN "rating_avg" SET DEFAULT 0;
ALTER TABLE "photographer_profiles" ALTER COLUMN "rating" SET DEFAULT 0;

UPDATE "listings" l
SET "rating_avg" = COALESCE(s.avg, 0), "rating_count" = COALESCE(s.cnt, 0)
FROM "listings" base
LEFT JOIN (
  SELECT "listing_id", ROUND(AVG("rating")::numeric, 2)::double precision AS avg, COUNT(*)::int AS cnt
  FROM "reviews" WHERE "status" = 'PUBLISHED' AND "listing_id" IS NOT NULL GROUP BY "listing_id"
) s ON s."listing_id" = base."id"
WHERE l."id" = base."id";

UPDATE "photographer_profiles" pp
SET "rating" = p."rating_avg", "review_count" = p."rating_count"
FROM "providers" p
WHERE p."id" = pp."provider_id";
