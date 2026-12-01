-- Phase B (WP-06 & WP-09): Backfill ProviderServiceType, canonical Listing rows for
-- hotels, dining venues, beach points, and photographers, and add full-text/trigram indexes.
-- Rollback note: drop GIN indexes and delete backfilled listings where slug matches legacy prefixes.

-- 1. Backfill ProviderServiceType for existing listings
INSERT INTO "provider_service_types" ("id", "provider_id", "listing_type", "status")
SELECT DISTINCT ON (l."provider_id", l."type")
  gen_random_uuid(),
  l."provider_id",
  l."type",
  'APPROVED'::"ProviderStatus"
FROM "listings" l
ON CONFLICT ("provider_id", "listing_type") DO NOTHING;

-- 2. Backfill STAY listings for existing hotels
DO $$
DECLARE
  h RECORD;
  v_provider_id UUID;
  v_listing_id UUID;
  v_min_price INTEGER;
BEGIN
  FOR h IN SELECT * FROM "hotels" WHERE "listing_id" IS NULL LOOP
    v_provider_id := h."provider_id";
    IF v_provider_id IS NULL THEN
      v_provider_id := gen_random_uuid();
      INSERT INTO "providers" ("id", "public_id", "name", "name_bn", "kind_summary", "destination_id", "phone", "email", "status", "created_at", "updated_at")
      VALUES (
        v_provider_id,
        'PRV-' || UPPER(SUBSTRING(REPLACE(v_provider_id::text, '-', ''), 1, 8)),
        h."name",
        h."bangla_name",
        'Stay & Resort',
        h."destination_id",
        h."phone",
        h."email",
        'APPROVED'::"ProviderStatus",
        NOW(),
        NOW()
      );
      UPDATE "hotels" SET "provider_id" = v_provider_id WHERE "id" = h."id";
    END IF;

    INSERT INTO "provider_service_types" ("id", "provider_id", "listing_type", "status")
    VALUES (gen_random_uuid(), v_provider_id, 'STAY'::"ListingType", 'APPROVED'::"ProviderStatus")
    ON CONFLICT ("provider_id", "listing_type") DO NOTHING;

    SELECT COALESCE(MIN(rt."base_price_minor"), 350000) INTO v_min_price
    FROM "room_types" rt WHERE rt."hotel_id" = h."id" AND rt."is_active" = true;

    v_listing_id := gen_random_uuid();
    INSERT INTO "listings" (
      "id", "public_id", "slug", "provider_id", "destination_id", "spot_id",
      "type", "booking_mode", "status", "title", "title_bn", "summary", "description",
      "latitude", "longitude", "attributes", "cancellation_policy",
      "from_price_minor", "currency", "published_at", "created_at", "updated_at"
    )
    VALUES (
      v_listing_id,
      'LST-' || UPPER(SUBSTRING(REPLACE(v_listing_id::text, '-', ''), 1, 8)),
      'hotel-' || h."slug",
      v_provider_id,
      h."destination_id",
      h."spot_id",
      'STAY'::"ListingType",
      'NIGHTS'::"BookingMode",
      CASE WHEN h."is_active" THEN 'ACTIVE'::"ListingStatus" ELSE 'ARCHIVED'::"ListingStatus" END,
      h."name",
      h."bangla_name",
      h."area" || ' · ' || h."star_rating" || '-star stay',
      h."description",
      h."latitude",
      h."longitude",
      jsonb_build_object('hotelSlug', h."slug", 'starRating', h."star_rating", 'area', h."area"),
      '{"freeUntilHours": 24, "lateRefundPercent": 50, "noShowRefundPercent": 0}'::jsonb,
      v_min_price,
      'BDT',
      NOW(),
      NOW(),
      NOW()
    )
    ON CONFLICT ("slug") DO UPDATE SET "updated_at" = NOW()
    RETURNING "id" INTO v_listing_id;

    INSERT INTO "listing_media" ("id", "listing_id", "url", "sort_order", "alt")
    VALUES (gen_random_uuid(), v_listing_id, h."featured_image", 0, h."name")
    ON CONFLICT DO NOTHING;

    UPDATE "hotels" SET "listing_id" = v_listing_id WHERE "id" = h."id";
  END LOOP;
END $$;

-- 3. Backfill DINING listings for existing dining venues
DO $$
DECLARE
  v RECORD;
  v_provider_id UUID;
  v_listing_id UUID;
  v_min_price INTEGER;
BEGIN
  FOR v IN SELECT * FROM "dining_venues" WHERE "listing_id" IS NULL LOOP
    v_provider_id := v."provider_id";
    IF v_provider_id IS NULL THEN
      v_provider_id := gen_random_uuid();
      INSERT INTO "providers" ("id", "public_id", "name", "name_bn", "kind_summary", "destination_id", "phone", "status", "created_at", "updated_at")
      VALUES (
        v_provider_id,
        'PRV-' || UPPER(SUBSTRING(REPLACE(v_provider_id::text, '-', ''), 1, 8)),
        v."name",
        v."name_bn",
        'Dining Venue',
        v."destination_id",
        v."contact_phone",
        'APPROVED'::"ProviderStatus",
        NOW(),
        NOW()
      );
      UPDATE "dining_venues" SET "provider_id" = v_provider_id WHERE "id" = v."id";
    END IF;

    INSERT INTO "provider_service_types" ("id", "provider_id", "listing_type", "status")
    VALUES (gen_random_uuid(), v_provider_id, 'DINING'::"ListingType", 'APPROVED'::"ProviderStatus")
    ON CONFLICT ("provider_id", "listing_type") DO NOTHING;

    SELECT COALESCE(MIN(mi."price_minor"), 25000) INTO v_min_price
    FROM "menu_items" mi WHERE mi."venue_id" = v."id" AND mi."is_available" = true;

    v_listing_id := gen_random_uuid();
    INSERT INTO "listings" (
      "id", "public_id", "slug", "provider_id", "destination_id", "spot_id",
      "type", "booking_mode", "status", "title", "title_bn", "summary", "description",
      "attributes", "cancellation_policy",
      "from_price_minor", "currency", "published_at", "created_at", "updated_at"
    )
    VALUES (
      v_listing_id,
      'LST-' || UPPER(SUBSTRING(REPLACE(v_listing_id::text, '-', ''), 1, 8)),
      'dining-' || LOWER(v."code"),
      v_provider_id,
      v."destination_id",
      v."spot_id",
      'DINING'::"ListingType",
      'ORDER'::"BookingMode",
      CASE WHEN v."is_active" THEN 'ACTIVE'::"ListingStatus" ELSE 'ARCHIVED'::"ListingStatus" END,
      v."name",
      v."name_bn",
      COALESCE(v."address", 'Coastal dining & table reservations'),
      COALESCE(v."description", v."name"),
      jsonb_build_object('venueCode', v."code", 'kind', v."kind", 'reservationsEnabled', v."reservations_enabled", 'deliveryEnabled', v."delivery_enabled"),
      '{"freeUntilHours": 2, "lateRefundPercent": 50, "noShowRefundPercent": 0}'::jsonb,
      v_min_price,
      v."currency",
      NOW(),
      NOW(),
      NOW()
    )
    ON CONFLICT ("slug") DO UPDATE SET "updated_at" = NOW()
    RETURNING "id" INTO v_listing_id;

    IF v."image_url" IS NOT NULL THEN
      INSERT INTO "listing_media" ("id", "listing_id", "url", "sort_order", "alt")
      VALUES (gen_random_uuid(), v_listing_id, v."image_url", 0, v."name")
      ON CONFLICT DO NOTHING;
    END IF;

    UPDATE "dining_venues" SET "listing_id" = v_listing_id WHERE "id" = v."id";
  END LOOP;
END $$;

-- 4. Backfill SUNBED listings for existing beach points
DO $$
DECLARE
  bp RECORD;
  s RECORD;
  v_provider_id UUID;
  v_listing_id UUID;
BEGIN
  FOR bp IN SELECT * FROM "beach_points" WHERE "listing_id" IS NULL LOOP
    SELECT * INTO s FROM "spots" WHERE "id" = bp."spot_id";
    IF s."id" IS NOT NULL THEN
      SELECT id INTO v_provider_id FROM "providers"
      WHERE "destination_id" = s."destination_id" AND "name" = bp."name" || ' Sunbeds'
      LIMIT 1;

      IF v_provider_id IS NULL THEN
        v_provider_id := gen_random_uuid();
        INSERT INTO "providers" ("id", "public_id", "name", "kind_summary", "destination_id", "status", "created_at", "updated_at")
        VALUES (
          v_provider_id,
          'PRV-' || UPPER(SUBSTRING(REPLACE(v_provider_id::text, '-', ''), 1, 8)),
          bp."name" || ' Sunbeds',
          'Beach Sunbeds',
          s."destination_id",
          'APPROVED'::"ProviderStatus",
          NOW(),
          NOW()
        );
      END IF;

      INSERT INTO "provider_service_types" ("id", "provider_id", "listing_type", "status")
      VALUES (gen_random_uuid(), v_provider_id, 'SUNBED'::"ListingType", 'APPROVED'::"ProviderStatus")
      ON CONFLICT ("provider_id", "listing_type") DO NOTHING;

      v_listing_id := gen_random_uuid();
      INSERT INTO "listings" (
        "id", "public_id", "slug", "provider_id", "destination_id", "spot_id",
        "type", "booking_mode", "status", "title", "summary", "description",
        "latitude", "longitude", "attributes", "cancellation_policy",
        "from_price_minor", "currency", "published_at", "created_at", "updated_at"
      )
      VALUES (
        v_listing_id,
        'LST-' || UPPER(SUBSTRING(REPLACE(v_listing_id::text, '-', ''), 1, 8)),
        'sunbed-' || LOWER(bp."code"),
        v_provider_id,
        s."destination_id",
        s."id",
        'SUNBED'::"ListingType",
        'TIME_SLOT'::"BookingMode",
        CASE WHEN bp."is_active" THEN 'ACTIVE'::"ListingStatus" ELSE 'ARCHIVED'::"ListingStatus" END,
        bp."name" || ' Sunbeds',
        COALESCE(bp."description", 'Hourly beachfront sunbed & umbrella reservations'),
        COALESCE(bp."description", 'Hourly beachfront sunbed & umbrella reservations'),
        bp."latitude",
        bp."longitude",
        jsonb_build_object('beachPointCode', bp."code"),
        '{"freeUntilHours": 1, "lateRefundPercent": 0, "noShowRefundPercent": 0}'::jsonb,
        bp."default_hourly_price_minor",
        bp."currency",
        NOW(),
        NOW(),
        NOW()
      )
      ON CONFLICT ("slug") DO UPDATE SET "updated_at" = NOW()
      RETURNING "id" INTO v_listing_id;

      IF bp."image_url" IS NOT NULL THEN
        INSERT INTO "listing_media" ("id", "listing_id", "url", "sort_order", "alt")
        VALUES (gen_random_uuid(), v_listing_id, bp."image_url", 0, COALESCE(bp."image_alt", bp."name"))
        ON CONFLICT DO NOTHING;
      END IF;

      UPDATE "beach_points" SET "listing_id" = v_listing_id WHERE "id" = bp."id";
    END IF;
  END LOOP;
END $$;

-- 5. Full-text and trigram search indexes (WP-09)
CREATE INDEX IF NOT EXISTS "listings_search_tsv_idx"
  ON "listings" USING GIN (
    to_tsvector('simple', COALESCE("title", '') || ' ' || COALESCE("title_bn", '') || ' ' || COALESCE("summary", ''))
  );

CREATE INDEX IF NOT EXISTS "listings_title_trgm_idx"
  ON "listings" USING GIN ("title" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "destinations_name_trgm_idx"
  ON "destinations" USING GIN ("name" gin_trgm_ops);

CREATE INDEX IF NOT EXISTS "spots_name_trgm_idx"
  ON "spots" USING GIN ("name" gin_trgm_ops);
