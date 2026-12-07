-- Seeds no longer overwrite review aggregates. Repair old demo figures without changing reviews.
BEGIN;
LOCK TABLE listings, providers, photographer_profiles IN SHARE ROW EXCLUSIVE MODE;
LOCK TABLE reviews IN SHARE MODE;
UPDATE listings l SET rating_avg = COALESCE(r.avg, 0), rating_count = COALESCE(r.cnt, 0)
FROM listings base LEFT JOIN (
  SELECT listing_id, ROUND(AVG(rating)::numeric, 2)::double precision AS avg, COUNT(*)::int AS cnt
  FROM reviews WHERE status = 'PUBLISHED' AND listing_id IS NOT NULL GROUP BY listing_id
) r ON r.listing_id = base.id WHERE l.id = base.id;
UPDATE providers p SET rating_avg = COALESCE(r.avg, 0), rating_count = COALESCE(r.cnt, 0)
FROM providers base LEFT JOIN (
  SELECT provider_id, ROUND(AVG(rating)::numeric, 2)::double precision AS avg, COUNT(*)::int AS cnt
  FROM reviews WHERE status = 'PUBLISHED' GROUP BY provider_id
) r ON r.provider_id = base.id WHERE p.id = base.id;
UPDATE photographer_profiles pp SET rating = p.rating_avg, review_count = p.rating_count
FROM providers p WHERE p.id = pp.provider_id;
COMMIT;
-- Rollback: retain derived aggregates; restoring fabricated ratings would corrupt public summaries.
