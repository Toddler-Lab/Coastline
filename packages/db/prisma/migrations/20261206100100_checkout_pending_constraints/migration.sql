-- WP-10 checkout: constraints on the states added by the previous migration.

-- A held order always says when its hold ends.
ALTER TABLE "orders"
  ADD CONSTRAINT "orders_hold_check"
    CHECK ("status" <> 'PENDING_PAYMENT' OR "hold_expires_at" IS NOT NULL);

-- A payment awaiting the gateway has no commission yet: it is recorded, with
-- its allocations and ledger entry, only when the gateway approves it.
ALTER TABLE "payments"
  ADD CONSTRAINT "payments_pending_commission_check"
    CHECK ("status" <> 'PENDING' OR "commission_minor" IS NULL);

-- At most one charge awaiting the gateway per booking, so a double-clicked Pay
-- or a retried request cannot open two.
CREATE UNIQUE INDEX "payments_one_pending_charge"
  ON "payments" (COALESCE("order_id", "reservation_id", "food_order_id", "photo_job_id", "ride_job_id", "booking_id"))
  WHERE "status" = 'PENDING' AND "type" = 'CHARGE';
