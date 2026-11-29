-- Update payments_single_parent_check to include photo_job_id
ALTER TABLE "payments" DROP CONSTRAINT "payments_single_parent_check";
ALTER TABLE "payments" ADD CONSTRAINT "payments_single_parent_check" CHECK (num_nonnulls("order_id", "reservation_id", "food_order_id", "photo_job_id") = 1);

-- Enforce one active or countered bid per provider per quote request
CREATE UNIQUE INDEX "bids_one_active_per_provider_idx" ON "bids" ("request_id", "provider_id") WHERE "status" IN ('ACTIVE', 'COUNTERED');
