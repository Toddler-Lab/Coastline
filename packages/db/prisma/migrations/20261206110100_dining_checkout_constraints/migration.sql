-- WP-10 checkout: a held reservation or food order always says when its hold ends.

ALTER TABLE "table_reservations"
  ADD CONSTRAINT "table_reservations_hold_check"
    CHECK ("status" <> 'PENDING_PAYMENT' OR "hold_expires_at" IS NOT NULL);

ALTER TABLE "food_orders"
  ADD CONSTRAINT "food_orders_hold_check"
    CHECK ("status" <> 'PENDING_PAYMENT' OR "hold_expires_at" IS NOT NULL);
