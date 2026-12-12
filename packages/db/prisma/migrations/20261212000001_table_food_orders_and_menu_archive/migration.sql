ALTER TABLE "menu_items" ADD COLUMN "is_archived" BOOLEAN NOT NULL DEFAULT false;

ALTER TABLE "food_orders"
  ALTER COLUMN "order_item_id" DROP NOT NULL,
  ALTER COLUMN "sunbed_code" DROP NOT NULL,
  ALTER COLUMN "beach_point_code" DROP NOT NULL,
  ALTER COLUMN "beach_point_name" DROP NOT NULL;

ALTER TABLE "food_orders"
  ADD COLUMN "reservation_id" UUID,
  ADD COLUMN "table_code" TEXT;

CREATE INDEX "food_orders_reservation_id_idx" ON "food_orders"("reservation_id");

ALTER TABLE "food_orders"
  ADD CONSTRAINT "food_orders_reservation_id_fkey"
  FOREIGN KEY ("reservation_id") REFERENCES "table_reservations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "food_orders"
  ADD CONSTRAINT "food_orders_target_xor"
  CHECK ((("order_item_id" IS NOT NULL) AND ("reservation_id" IS NULL)) OR (("order_item_id" IS NULL) AND ("reservation_id" IS NOT NULL)));
