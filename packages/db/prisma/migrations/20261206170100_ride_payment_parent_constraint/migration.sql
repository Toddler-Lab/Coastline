-- The ride marketplace added ride_job_id but did not extend the existing parent check.
-- Forward-only: preserve all rows; rollback by disabling ride charging, not dropping history.
ALTER TABLE payments DROP CONSTRAINT payments_single_parent_check;
ALTER TABLE payments ADD CONSTRAINT payments_single_parent_check
  CHECK (num_nonnulls(order_id, reservation_id, food_order_id, photo_job_id, ride_job_id, booking_id) = 1);
