-- AlterTable
ALTER TABLE "ride_jobs" ADD COLUMN     "tour_route_id" UUID;

-- AlterTable
ALTER TABLE "ride_quote_requests" ADD COLUMN     "tour_route_id" UUID;

-- CreateTable
CREATE TABLE "tour_routes" (
    "id" UUID NOT NULL,
    "share_code" TEXT NOT NULL,
    "creator_id" UUID,
    "title" TEXT NOT NULL,
    "origin" JSONB NOT NULL,
    "destination" JSONB NOT NULL,
    "checkpoints" JSONB NOT NULL DEFAULT '[]',
    "geometry" JSONB NOT NULL,
    "geometry_source" TEXT NOT NULL,
    "is_demo_geometry" BOOLEAN NOT NULL DEFAULT false,
    "distance_meters" INTEGER,
    "duration_seconds" INTEGER,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "tour_routes_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "tour_routes_share_code_key" ON "tour_routes"("share_code");

-- CreateIndex
CREATE INDEX "tour_routes_creator_id_created_at_idx" ON "tour_routes"("creator_id", "created_at");

-- CreateIndex
CREATE INDEX "ride_jobs_tour_route_id_idx" ON "ride_jobs"("tour_route_id");

-- CreateIndex
CREATE INDEX "ride_quote_requests_tour_route_id_idx" ON "ride_quote_requests"("tour_route_id");

-- AddForeignKey
ALTER TABLE "ride_quote_requests" ADD CONSTRAINT "ride_quote_requests_tour_route_id_fkey" FOREIGN KEY ("tour_route_id") REFERENCES "tour_routes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ride_jobs" ADD CONSTRAINT "ride_jobs_tour_route_id_fkey" FOREIGN KEY ("tour_route_id") REFERENCES "tour_routes"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "tour_routes" ADD CONSTRAINT "tour_routes_creator_id_fkey" FOREIGN KEY ("creator_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
