-- Update payments_single_parent_check to include booking_id
ALTER TABLE "payments" DROP CONSTRAINT "payments_single_parent_check";
ALTER TABLE "payments" ADD CONSTRAINT "payments_single_parent_check" CHECK (num_nonnulls("order_id", "reservation_id", "food_order_id", "photo_job_id", "booking_id") = 1);

-- Enforce slot capacity bounds
ALTER TABLE "offering_slots" ADD CONSTRAINT "offering_slots_booked_bounds" CHECK (0 <= "booked" AND "booked" <= "capacity");
