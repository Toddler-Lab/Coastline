-- WP-10 checkout for table reservations (deposit) and food orders.
-- Forward-only; no backfill. Rollback note: enum values cannot be dropped;
-- leave them unused and drop the hold_expires_at columns and indexes. The new
-- values are used by constraints only in the next migration.

ALTER TYPE "ReservationStatus" ADD VALUE IF NOT EXISTS 'PENDING_PAYMENT' BEFORE 'CONFIRMED';
ALTER TYPE "ReservationStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';
ALTER TYPE "FoodOrderStatus" ADD VALUE IF NOT EXISTS 'PENDING_PAYMENT' BEFORE 'PLACED';
ALTER TYPE "FoodOrderStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';

ALTER TABLE "table_reservations" ADD COLUMN "hold_expires_at" TIMESTAMPTZ(6);
ALTER TABLE "food_orders" ADD COLUMN "hold_expires_at" TIMESTAMPTZ(6);

CREATE INDEX "table_reservations_status_hold_expires_at_idx" ON "table_reservations"("status", "hold_expires_at");
CREATE INDEX "food_orders_status_hold_expires_at_idx" ON "food_orders"("status", "hold_expires_at");
