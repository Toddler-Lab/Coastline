-- WP-10 checkout: bookings held for payment and payments awaiting the gateway.
-- Forward-only; no backfill (existing orders stay CONFIRMED or CANCELLED and
-- existing payments SUCCEEDED or FAILED). Rollback note: Postgres cannot drop
-- enum values; leave them unused and drop hold_expires_at and its index.
-- The new values are used by constraints only in the next migration, because
-- a value added to an enum cannot be used in the transaction that adds it.

ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'PENDING_PAYMENT' BEFORE 'CONFIRMED';
ALTER TYPE "OrderStatus" ADD VALUE IF NOT EXISTS 'EXPIRED';
ALTER TYPE "PaymentStatus" ADD VALUE IF NOT EXISTS 'PENDING' BEFORE 'SUCCEEDED';

ALTER TABLE "orders" ADD COLUMN "hold_expires_at" TIMESTAMPTZ(6);

CREATE INDEX "orders_status_hold_expires_at_idx" ON "orders"("status", "hold_expires_at");
