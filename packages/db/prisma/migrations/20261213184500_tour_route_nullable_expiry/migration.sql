-- Make confirmed tour routes permanent until deleted by the creator.
ALTER TABLE "tour_routes" ALTER COLUMN "expires_at" DROP NOT NULL;
ALTER TABLE "tour_routes" ALTER COLUMN "expires_at" DROP DEFAULT;
