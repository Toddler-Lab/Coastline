# Data Model and Persistence

**Source of truth:** PostgreSQL 16+ · **ORM:** Prisma, reviewed SQL for locks · **Money:** integer
minor units plus ISO currency · **Time:** `timestamptz` in UTC, presented in Asia/Dhaka

This document describes the v2 model. Section 1 summarises what exists on `dev` today; sections
2-9 describe the full v2 target schema, delivered across the phases of
[implementation-plan.md](implementation-plan.md).

## 1. What exists on `dev`

46 applied migrations (as of 2026-12-13). Tables by the migration that created them:

| Migration | Tables created |
|---|---|
| `20261021000000_init` | `users`, `beach_points`, `sunbeds`, `orders`, `order_items`, `booking_slots`, `payments`, `audit_events` |
| `20261111033718_hotel_bookings` | `hotels`, `room_types`, `hotel_rooms`, `hotel_bookings`, `hotel_room_nights` |
| `20261111100000_dining_foundation` | `dining_venues`, `menu_categories`, `menu_items`, `dining_tables`, `table_reservations`, `table_slots`, `food_orders`, `food_order_items` |
| `20261111110000_hotel_booking_check_in_time` | — (column change) |
| `20261114100000_payments_provider_and_method` | — (`payments.provider`, `payments.method`) |
| `20261114110000_idempotency_keys` | `idempotency_keys` |
| `20261114120000_beach_point_image` | — (beach-point image columns) |
| `20261117120000_places` | `destinations`, `spots`, `emergency_contacts`, `spot_alerts` |
| `20261117130000_workspaces_and_saved` | `providers`, `provider_members`, `desk_assignments`, `saved_items` |
| `20261129150354_photography_marketplace` | `photographer_profiles`, `photographer_packages`, `quote_requests`, `bids`, `bid_counters`, `photo_jobs`, `job_previews`, `job_messages` |
| `20261129150500_photography_constraints` | — (checks and partial unique indexes) |
| `20261130044101_generic_offering_engine` | `listings`, `listing_media`, `offerings`, `offering_schedules`, `offering_slots`, `bookings`, `booking_lines` |
| `20261130051500_offering_constraints` | — (checks and partial unique indexes) |
| `20261201140500_phase_b_schema_and_backfill_prep` | `provider_service_types`, `listing_revisions`, `media`; drops the `HotelZone` enum |
| `20261201140600_phase_b_listing_backfill_and_search` | — (listing backfill and search indexes) |
| `20261201221200_add_ride_marketplace` | `ride_quote_requests`, `ride_bids`, `ride_bid_counters`, `ride_vehicle_offers`, `ride_jobs` |
| `20261202090000_lost_and_found` | `lost_found_items`, `lost_found_media`, `verification_questions`, `lost_found_matches`, `claims`, `claim_attempts` (applied before the two later migrations on databases that ran it early) |
| `20261202120000_role_portals_and_settings` | `settings`; adds `providers.review_note`, `providers.document_media_ids`, `listings.status_reason`, `beach_points.provider_id` |
| `20261204205000_tour_planner_routes` | `tour_routes`; adds nullable `tour_route_id` to `ride_quote_requests` and `ride_jobs` |
| `20261206090000_commission_and_ledger` | `commission_rules`, `payment_allocations`, `ledger_entries`, `ledger_lines`, `LedgerAccount`; adds `payments.commission_minor`/`provider_net_minor`; balance and append-only triggers; relabels `MOCK` payments `SANDBOX` |
| `20261206090001_add_payouts` | `payouts`, `payout_items`, `PayoutStatus`; adds `PAY_AT_VENUE` to `PaymentMethod` |
| `20261206100000_checkout_pending_states` | Adds `PENDING_PAYMENT`/`EXPIRED` to `OrderStatus`, `PENDING` to `PaymentStatus`, `orders.hold_expires_at` |
| `20261206100100_checkout_pending_constraints` | Hold and pending-commission checks; one pending charge per booking |
| `20261206110000_dining_checkout_states` | `PENDING_PAYMENT`/`EXPIRED` for reservations and food orders; `hold_expires_at` on both |
| `20261206110100_dining_checkout_constraints` | Hold checks on reservations and food orders |
| `20261206120000_complaints` | `complaints`, `complaint_events`, `complaint_media`, `ComplaintCategory`, `ComplaintStatus`, `ComplaintAction`; reopen-once and status/timestamp checks; append-only trigger on `complaint_events` |
| `20261206130000_inbox_messaging_notifications` | `conversations`, `messages`, `notifications`, `ConversationSubjectType`; partial unique indexes per subject/pair and 2000-char message check |
| `20261206140000_reviews` | `reviews`, `ReviewStatus`; one review per `booking_ref`; checks on rating 1-5, body and reply length, reply/`replied_at` pair and hidden reason/`hidden_at` pair |
| `20261206150000_review_subjects_and_provider_ratings` | `providers.rating_avg`/`rating_count`; `reviews.listing_id` and `reviews.body` nullable (photo jobs and rides rate the provider; rating-only reviews); backfills earlier photo-job reviews and provider ratings |
| `20261206160000_ratings_from_reviews` | Listing and photographer-profile rating defaults 0; recomputes existing ratings from published reviews |
| `20261206170000_payment_purpose_job_checkout` | `PaymentPurpose`, `payments.purpose`; `hold_expires_at` and `checkout_purpose` on `photo_jobs` and `ride_jobs` (see below) |
| `20261206170100_ride_payment_parent_constraint` | — (single-parent check on `payments` counts `ride_job_id`) |
| `20261206170200_legacy_ledger_account` | — (adds `LEGACY_CLEARING` to `LedgerAccount`) |
| `20261206170300_backfill_legacy_ledger` | — (appends missing historical postings; see below) |
| `20261207090000_desk_service_hours` | — (desk service-hours `settings` rows for complaint acknowledgement targets) |
| `20261207090100_repair_seeded_ratings` | — (recomputes listing, provider and photographer ratings from published reviews) |
| `20261207193000_user_auth_sessions_username` | `user_sessions`; adds `users.username` (unique immutable), `phone`, `password_hash`, `must_change_password`, `locale` |
| `20261208090000_shared_route_retention` | — (`tour_routes.expires_at`, 30 days from creation) |
| `20261208090100_shared_route_attribution` | — (`tour_routes.attribution`) |
| `20261208090200_ride_offer_snapshots` | — (`ride_vehicle_offers.package_snapshot`, `job_id`; withdraws legacy client-priced open offers with an audit event) |
| `20261208090300_ride_timeout_indexes` | — (indexes for offer expiry and job auto-settle) |
| `20261208090400_ride_policy_snapshot` | — (`ride_jobs.policy_snapshot`) |
| `20261211090000_drop_saved_items` | — (drops `saved_items` per ADR-004 / WP-45) |
| `20261212000001_table_food_orders_and_menu_archive` | — (table food ordering & menu item archival) |
| `20261213150000_dining_venue_coordinates` | — (real-world coordinates on `dining_venues`) |
| `20261213184500_tour_route_nullable_expiry` | — (nullable `tour_routes.expires_at` for confirmed plan history) |

Notes on what these mean today:

- **Identity & workspaces:** `users` (`TOURIST`, `PROVIDER`, `DESK`, `ADMIN`); `providers` with
  `public_id`, status, review note and private document media; `provider_members` (`OWNER`,
  `STAFF`); `provider_service_types` (approved verticals that gate the provider portal);
  `desk_assignments`; `saved_items` (dropped by WP-45: the product has no Saved feature since ADR-004).
- **Places and listings:** `destinations`, `spots` (with `hero_media_id`), `emergency_contacts`,
  `spot_alerts`; generic `listings` with `listing_revisions` for material edits and `media`.
- **Existing engines** keep their own tables and locking: sunbeds (`booking_slots`, one row per bed
  and hour), hotels (`hotel_room_nights`, one row per room and night; free-text `area` replaces
  `HotelZone`), dining (`table_slots`, `food_orders`).
- **Generic offering engine:** `offerings`, `offering_schedules`, `offering_slots`, `bookings`,
  `booking_lines` for activities, boats, tours and entry tickets.
- **Marketplaces:** photographers (`quote_requests`, sealed `bids`, one `bid_counters` row per bid,
  `photo_jobs`) and rides (`ride_quote_requests`, `ride_bids`, `ride_bid_counters`,
  `ride_vehicle_offers`, `ride_jobs`). See section 5 and [rides.md](rides.md).
- **Money & platform:** `payments` (`provider = 'SANDBOX'`, `method`, `status`, `type`; exactly one
  parent, including photo jobs, ride jobs and offering bookings); `idempotency_keys`;
  `audit_events`; `settings` (key/value JSONB).
- **Tour planner:** `tour_routes` (shared routes; see section 12).

- **Commission & ledger (WP-10):** `commission_rules`, `payment_allocations`, `ledger_entries`,
  `ledger_lines`; `payments.commission_minor` and `payments.provider_net_minor` (null on rows
  recorded before the ledger). See section 6.

- **Held checkout (WP-10):** `orders.status` gains `PENDING_PAYMENT` and `EXPIRED` with
  `orders.hold_expires_at` (required while held); `payments.status` gains `PENDING` (no commission
  until settled); at most one pending charge per booking (partial unique index).
  `table_reservations.status` and `food_orders.status` gain `PENDING_PAYMENT` and `EXPIRED` with
  their own `hold_expires_at`.

- **Complaints (WP-22):** `complaints`, append-only `complaint_events` and private
  `complaint_media`. See section 7.

- **Reviews (WP-25):** one `reviews` table for every booking type, with listing (when the booking
  has one), provider and tourist derived from the booking; `hidden_reason`/`hidden_at` record
  operator hides. Publishing, hiding or restoring recalculates `listings.rating_avg`/`rating_count`,
  `providers.rating_avg`/`rating_count` and the photographer profile's `rating`/`review_count` from
  published reviews in the same transaction (zero when none). Photo jobs keep `rating`,
  `review_comment` and `reviewed_at` mirrored for the photographer screens.


## 2. Places

| Table | Key fields | Rules |
|---|---|---|
| `destinations` | `slug` unique, `name`, `name_bn`, `tagline`, `description`, `hero_media_id`, `accent` (`SEA`, `FOREST`, `LAKE`, `HILL`, `HERITAGE`, `NEUTRAL`), `latitude`, `longitude`, `map_zoom`, `content` JSONB (about, best time, how to get there), `sort_order`, `is_active` | Never deleted; hidden with `is_active` |
| `spots` | `destination_id`, `slug` unique per destination, `name`, `name_bn`, `kind` (`BEACH`, `HILL`, `LAKE`, `RIVER`, `WATERFALL`, `FOREST`, `TEA_GARDEN`, `ISLAND`, `HERITAGE`, `PARK`, `MARKET`, `OTHER`), `description`, `hero_media_id`, coordinates, `open_hours` JSONB, `entry_info`, `content` JSONB (rules, safety, tips), `sort_order`, `is_active` | |
| `emergency_contacts` | `destination_id`, `label`, `label_bn`, `phone`, `kind` (`NATIONAL`, `POLICE`, `FIRE`, `HOSPITAL`, `COAST_GUARD`, `DESK`, `OTHER`), `sort_order` | Public numbers entered by the operator |
| `spot_alerts` | `destination_id`, `spot_id` nullable, `kind` (`WEATHER`, `SEA`, `CLOSURE`, `EVENT`, `NOTICE`), `severity` (`INFO`, `CAUTION`, `DANGER`), `title`, `body`, `starts_at`, `ends_at`, `created_by` | Shown while now is inside the window |

Changes to existing tables:

- `beach_points` gains `spot_id` (unique, required) and `listing_id`. A beach point is the sunbed
  configuration of a beach spot.
- `hotels` gains `destination_id`, `spot_id` nullable, `listing_id`, `provider_id`; `zone` is
  replaced by free-text `area`; `nearest_beach_code` and `distance_meters` become nullable.
- `dining_venues` gains `destination_id`, `spot_id` nullable, `listing_id`, `provider_id`;
  `vendor_user_id` is superseded by provider membership.

Backfill migration: create Cox's Bazar, one `BEACH` spot per beach point, a provider per existing
hotel and venue (synthetic seed businesses), a listing per hotel, venue and beach point; then set
the new columns `NOT NULL` and drop `HotelZone`.

## 3. Providers and listings

| Table | Key fields | Rules |
|---|---|---|
| `providers` | `public_id`, `name`, `name_bn`, `kind_summary`, `destination_id`, `phone`, `email`, `about`, `logo_media_id`, `status` (`APPLIED`, `CHANGES_REQUESTED`, `APPROVED`, `REJECTED`, `SUSPENDED`), `payout_method_label`, `verified_at`, `commission_override_bps` nullable | Only `APPROVED` providers have public listings |
| `provider_service_types` | `provider_id`, `listing_type`, `status` | A provider lists only approved types |
| `provider_members` | `provider_id`, `user_id`, `role` (`OWNER`, `STAFF`) | Unique pair; provider scope comes from here, never from request input |
| `listings` | `public_id`, `slug`, `provider_id`, `destination_id`, `spot_id` nullable, `type` (see PRD section 4), `booking_mode` (`NIGHTS`, `TIME_SLOT`, `DEPARTURE`, `ENTRY`, `ORDER`, `QUOTE`, `INFO`), `status` (`DRAFT`, `PENDING_REVIEW`, `ACTIVE`, `CHANGES_REQUESTED`, `REJECTED`, `SUSPENDED`, `ARCHIVED`), `title`, `title_bn`, `summary`, `description`, coordinates, `attributes` JSONB (validated by the shared contract for the type), `cancellation_policy` JSONB, `from_price_minor`, `currency`, `rating_avg`, `rating_count`, `published_at` | Public reads return only `ACTIVE` listings of approved providers in active destinations |
| `listing_media` | `listing_id`, `media_id`, `sort_order`, `alt`, `alt_bn` | |
| `listing_revisions` | `listing_id`, `payload` JSONB, `status` (`PENDING`, `APPROVED`, `REJECTED`), `submitted_by`, `reviewed_by`, `reason` | Material edits to an active listing wait here; approval applies them |

Cancellation policy shape: `{ freeUntilHours, lateRefundPercent, noShowRefundPercent }`, snapshotted
on every booking.

## 4. Generic booking engine

For `TIME_SLOT`, `DEPARTURE`, `ENTRY` and package bookings of new service types. Stays, tables,
sunbeds and food orders keep their own engines.

| Table | Key fields | Rules |
|---|---|---|
| `offerings` | `listing_id`, `name`, `name_bn`, `price_minor`, `currency`, `price_unit` (`PER_BOOKING`, `PER_PERSON`, `PER_SEAT`, `PER_HOUR`, `PER_PHOTO`, `PER_PACKAGE`, `PER_TICKET`), `included_count` nullable, `extra_unit_price_minor` nullable, `duration_minutes` nullable, `capacity`, `min_qty`, `max_qty`, `is_active` | A listing has one or more offerings (ticket types, boat sizes, packages) |
| `offering_schedules` | `offering_id`, `days_of_week`, `start_times`, `valid_from`, `valid_to` | Generates slots ahead of time |
| `offering_slots` | `offering_id`, `starts_at`, `ends_at`, `capacity`, `booked`, `is_blocked` | `CHECK (0 <= booked AND booked <= capacity)`, unique `(offering_id, starts_at)`; reserved with `SELECT ... FOR UPDATE` |
| `bookings` | `public_ref`, `tourist_id`, `listing_id`, `provider_id`, `destination_id`, `spot_id`, `status` (`PENDING_PAYMENT`, `CONFIRMED`, `CHECKED_IN`, `COMPLETED`, `CANCELLED`, `EXPIRED`, `NO_SHOW`), `total_minor`, `deposit_minor`, `balance_minor`, `currency`, `commission_bps`, `cancellation_policy` JSONB, `snapshot` JSONB (names, unit prices), `hold_expires_at`, `source` (`DIRECT`, `QUOTE`) | Every snapshot is immutable |
| `booking_lines` | `booking_id`, `offering_id`, `slot_id` nullable, `quantity`, `unit_price_minor`, `line_total_minor`, `name_snapshot` | |

A draft holds inventory for 10 minutes (`PENDING_PAYMENT` with `hold_expires_at`); payment
confirms it; expiry releases inventory exactly once.

## 5. Photographers and quotes

| Table | Key fields | Rules |
|---|---|---|
| `quote_requests` | `public_ref`, `tourist_id`, `listing_type` (`PHOTOGRAPHER`, `GUIDE`, `BOAT`, `RIDE`), `destination_id`, `spot_id`, `starts_at`, `ends_at`, `party_size`, `details` JSONB (photo, video, drone, reel; expected count; notes), `budget_minor` nullable, `budget_unit`, `bids_close_at`, `status` (`OPEN`, `CLOSED`, `ACCEPTED`, `CANCELLED`, `EXPIRED`) | Visible only to approved providers of that type in that destination |
| `bids` | `request_id`, `provider_id`, `listing_id`, `price_unit` (`PER_PHOTO`, `PER_PACKAGE`, `PER_HOUR`), `unit_price_minor`, `included_count`, `extra_unit_price_minor`, `estimated_total_minor`, `delivery_hours`, `message`, `status` (`ACTIVE`, `COUNTERED`, `WITHDRAWN`, `ACCEPTED`, `DECLINED`, `CLOSED`), `revision` | One active bid per provider per request (partial unique index); sealed |
| `bid_counters` | `bid_id`, `proposed_unit_price_minor`, `proposed_total_minor`, `message`, `status` (`PENDING`, `ACCEPTED`, `DECLINED`) | One counter per bid |
| `jobs` | `booking_id` unique, `request_id` nullable, `provider_id`, `price_unit`, `unit_price_minor`, `included_count`, `extra_unit_price_minor`, `delivered_count`, `selected_count`, `final_total_minor`, `delivery_link`, `status` (`SCHEDULED`, `IN_PROGRESS`, `DELIVERED`, `SETTLED`, `DISPUTED`, `CANCELLED`) | Accepted bid or direct package booking becomes a job linked to a booking |
| `job_previews` | `job_id`, `media_id`, `selected` | Watermarked previews for per-photo selection |

**As built:** the photographer tables shipped as above, with the job table named `photo_jobs`
(statuses add `PENDING_PAYMENT` and `AWAITING_APPROVAL`). Rides did **not** reuse `quote_requests`:
the ride fare and vehicle-hire marketplace has its own tables (`ride_quote_requests`, `ride_bids`,
`ride_bid_counters`, `ride_vehicle_offers`, `ride_jobs`) with enums `VehicleType`, `RidePriceUnit`,
`RideJobStatus` and `TouristOfferStatus`; see [rides.md](rides.md).

## 6. Payments, commission, ledger, payouts

| Table | Key fields | Rules |
|---|---|---|
| `payments` (extended) | parents: `order_id`, `reservation_id`, `food_order_id`, `photo_job_id`, `ride_job_id`, `booking_id` (exactly one); `type` (`CHARGE`, `REFUND`); `purpose` (`FULL`, `DEPOSIT`, `BALANCE`); `provider` (`SANDBOX`, later a live gateway), `method` (`BKASH`, `NAGAD`, `CARD`, `PAY_AT_VENUE`), `status` (`PENDING`, `SUCCEEDED`, `FAILED`); `amount_minor`, `commission_minor`, `provider_net_minor`, `currency`, `external_ref` unique, `idempotency_key` | Existing `MOCK` rows are relabelled `SANDBOX` by migration. `amount = commission + provider_net` |
| `commission_rules` | `listing_type`, `provider_id` nullable, `rate_bps` (0–10000), `effective_from`, `effective_to`, `created_by` | At most one open rule per (type, provider) (partial unique index); a new rule closes the old one. The applicable rate is snapshotted on each payment allocation |
| `payment_allocations` | `payment_id`, `provider_id` nullable, `listing_type`, `rate_bps`, `gross_minor`, `commission_minor`, `provider_net_minor`, `currency` | One per provider and service type of a payment; `gross = commission + provider_net`; append-only |
| `ledger_entries` | `source_type`, `source_id`, `memo`, `posted_at`, `reverses_entry_id` nullable | Append-only |
| `ledger_lines` | `entry_id`, `account` (`GATEWAY_CLEARING`, `PROVIDER_PAYABLE`, `COMMISSION_REVENUE`, `PAYOUTS_CLEARING`, `LEGACY_CLEARING`), `provider_id` nullable, `debit_minor`, `credit_minor`, `currency` | Each entry balances per currency (checked on posting and by a deferred trigger) |
| `payouts` | `public_ref`, `provider_id`, `period_start`, `period_end`, `amount_minor`, `status` (`DRAFT`, `APPROVED`, `PAID`), `method_label`, `paid_at`, `reference` | Recorded by the operator; no money moves |
| `payout_items` | `payout_id`, `payment_id`, `payment_allocation_id` (unique), `amount_minor` | A payment allocation is in at most one payout |

Posting rules are in [workflows.md](workflows.md) section 6.

## 7. Help: lost and found, complaints

| Table | Key fields | Rules |
|---|---|---|
| `lost_found_items` | `public_ref`, `kind` (`LOST`, `FOUND`), `destination_id`, `spot_id`, `category` (`PHONE`, `WALLET`, `BAG`, `DOCUMENT`, `KEYS`, `JEWELLERY`, `ELECTRONICS`, `CLOTHING`, `CHILD_ITEM`, `OTHER`), `title`, `public_description`, `private_details`, `occurred_from`, `occurred_to`, `reported_by`, `contact_phone`, `storage_location` (found), `status` (`OPEN`, `MATCHED`, `CLAIM_PENDING`, `RETURNED`, `EXPIRED`, `DISPOSED`, `CLOSED`), `expires_at` | `private_details` and private photos are never in public responses |
| `lost_found_media` | `item_id`, `media_id`, `is_private` | |
| `verification_questions` | `item_id`, `question`, `answer_hash` | Answers are normalised and hashed |
| `lost_found_matches` | `lost_item_id`, `found_item_id`, `score`, `status` (`SUGGESTED`, `CONFIRMED`, `DISMISSED`) | Unique pair |
| `claims` | `public_ref`, `found_item_id`, `claimant_id`, `answers_passed`, `pickup_at`, `status` (`SUBMITTED`, `VERIFIED`, `REJECTED`, `HANDED_OVER`, `CANCELLED`), `handed_over_by`, `handover_note` | One open claim per claimant per item |
| `complaints` | `public_ref` (`CMP-…`), `tourist_id`, `destination_id`, `spot_id`, `booking_ref` nullable, `provider_id` nullable, `category` (`OVERCHARGING`, `SAFETY`, `CLEANLINESS`, `LISTING_WRONG`, `PROVIDER_CONDUCT`, `PAYMENT`, `OTHER`), `description`, `status` (`OPEN`, `ACKNOWLEDGED`, `IN_PROGRESS`, `ESCALATED`, `RESOLVED`, `CLOSED`), `assigned_to`, `acknowledge_due_at`, `acknowledged_at`, `escalated_at`, `resolved_at`, `closed_at`, `reopen_count` | `booking_ref` must be one of the tourist's own bookings; `provider_id` is derived from that booking, never from input; `reopen_count` 0 or 1; `resolved_at` set when `RESOLVED`/`CLOSED`; `closed_at` set exactly when `CLOSED` |
| `complaint_events` | `complaint_id`, `actor_id` (null for system), `action` (`CREATED`, `ACKNOWLEDGED`, `NOTE`, `ESCALATED`, `ASSIGNED`, `RESOLVED`, `REOPENED`, `CLOSED`), `note`, `visible_to_tourist`, `from_status`, `to_status` | Append-only (trigger); events with `visible_to_tourist = false` never reach the tourist |
| `complaint_media` | `complaint_id`, `media_id` unique, `sort_order` | Private `COMPLAINT` media; at most 4 per complaint |
| `desk_assignments` | `user_id`, `destination_id` | Desk staff act only inside their destinations |

## 8. Communication and engagement

| Table | Key fields | Rules |
|---|---|---|
| `conversations` | `subject_type` (`BOOKING`, `REQUEST`, `COMPLAINT`, `CLAIM`), `subject_id`, `tourist_id`, `provider_id` nullable | One conversation per subject and pair |
| `messages` | `conversation_id`, `sender_id`, `body` (max 2,000 characters), `created_at`, `read_at` | Text only |
| `notifications` | `user_id`, `kind`, `title`, `body`, `link`, `read_at` | In-app inbox items |
| `reviews` | `booking_ref` unique, `listing_id`, `provider_id`, `tourist_id`, `rating` 1-5 (check), `body` (optional, max 2,000), `listing_id` null for photo jobs and rides, `reply` (max 1,000, once), `replied_at`, `status` (`PUBLISHED`, `HIDDEN`), `hidden_reason`, `hidden_at` | Only for the tourist's own booking, within 14 days of check-in, delivery or completion; hidden, never deleted |
| `saved_items` *(scheduled for removal, WP-45 / ADR-004)* | `user_id`, `item_type` (`HOTEL`, `VENUE`, `SPOT` today; target `LISTING`, `SPOT`, `PROVIDER` in WP-06/25), `item_key` (target `item_id`) | Unique triple |

## 9. Platform

| Table | Key fields | Rules |
|---|---|---|
| `users` (extended) | `username` unique immutable, `phone` unique nullable, `email` unique nullable, `password_hash`, `must_change_password`, `name`, `locale`, `role` (`TOURIST`, `PROVIDER`, `DESK`, `ADMIN`) | Lowercase `username` enforced by check constraint |
| `user_sessions` | `user_id`, `token_hash` unique, `csrf_token`, `expires_at`, `idle_expires_at`, `last_seen_at`, `revoked_at`, `user_agent`, `ip_address` | Opaque HttpOnly session tokens; only SHA-256 hashes stored |
| `media` | `owner_user_id`, `storage_key`, `mime`, `bytes`, `width`, `height`, `purpose` (`LISTING`, `DESTINATION`, `SPOT`, `PORTFOLIO`, `LOST_FOUND`, `COMPLAINT`, `JOB_PREVIEW`, `PROVIDER_DOC`), `visibility` (`PUBLIC`, `PRIVATE`), `credit`, `created_at` | Images only; private media served through an authorised endpoint |
| `settings` | `key`, `value` JSONB, `updated_by` | Commission default, deposit percent, hold minutes, lost-and-found holding days |
| `idempotency_keys` | `scope`, `key`, `request_hash`, `response`, `expires_at` | Required on every payment and booking-creating call |
| `audit_events` | unchanged | Append-only |

## 10. Indexing and search

Index every foreign key; `(destination_id, type, status)` and `(spot_id, type, status)` on
listings; `(offering_id, starts_at)` on slots; `(status, bids_close_at)` on quote requests;
`(destination_id, kind, status, category)` on lost-and-found items. Search uses PostgreSQL full
text (`tsvector` over title, title_bn, summary, spot and destination names) with trigram similarity
for typos. Distance for Nearby uses latitude and longitude with a bounding box, then a haversine
sort; PostGIS is optional.

## 11. Migration and data rules

- Prisma schema and migrations live in `packages/db/prisma`. Never edit an applied migration;
  add a new one with a backfill and a rollback note.
- Places, providers and listings are hidden, never deleted, because bookings reference them.
- Audit, ledger and payment rows are append-only; corrections are reversals.
- Seeds are synthetic and deterministic: Cox's Bazar (existing data), Sylhet and Rangamati with
  spots, providers of every type, facilities, alerts, emergency numbers and found items.
- No secrets, credentials or real personal data in seeds or fixtures.

## 12. Tour planner data (WP-32–34, as built on `dev`)

The planner shipped on 2026-12-04 as an open route builder rather than the two-route fixture
prototype originally specified. Its persistent data is one table plus two optional links:

| Table / column | Fields | Rules |
|---|---|---|
| `tour_routes` | `id`, `share_code` (unique, `RT-XXXXXX`), `creator_id` nullable → `users`, `title`, `origin` JSONB, `destination` JSONB, `checkpoints` JSONB (default `[]`), `geometry` JSONB (GeoJSON LineString), `geometry_source`, `is_demo_geometry`, `distance_meters` nullable, `duration_seconds` nullable, `created_at`, `updated_at` | Written only when a visitor explicitly shares a route (`POST /tour-planner/routes`); anonymous creation allowed; `creator_id` is set when a seeded account is active and is `SET NULL` if the user is removed |
| `ride_quote_requests.tour_route_id` | nullable UUID → `tour_routes` | A ride request may carry a shared route (`SET NULL` on delete) |
| `ride_jobs.tour_route_id` | nullable UUID → `tour_routes` | Attached by the tourist (or admin) via `POST /rides/jobs/{ref}/attach-route` while the job is not `SETTLED`/`CANCELLED`; audited as `RIDE_ROUTE_ATTACHED` |

Not persisted: computed routes that are not shared, place candidates and planner preferences.
Candidates are returned as API DTOs (`TourStopCandidateDto`):

| Field | Rule |
|---|---|
| `candidateId` | Source-qualified ID (Coastline spot/listing, OSM element or fixture) |
| `kind` | `COASTLINE_LISTING` or `GENERAL_PLACE` |
| `category` | `FOOD`, `TOURIST_SPOT`, `VIEWPOINT`, `NATURE`, `CULTURE`, `FACILITY` |
| `latitude`, `longitude` | WGS84; request coordinates are bounded to Bangladesh |
| `distanceFromRouteMeters`, `routeProgress` | Derived from the route geometry for corridor filtering and ordering; not a road detour |
| `description` | Nullable plain text from the source |
| `source` | `{ name, ref, url, attribution, retrievedAt }` |
| `freshness` | `RECENT`, `STALE`, `UNKNOWN` |
| `listingPublicId` | Set only for Coastline listings |

Route endpoints (`TourPlacePoint`) carry `name`, optional `nameBn`/`subtitle`/`placeRef`,
coordinates and a `source` of `COASTLINE`, `OSM`, `FIXTURE` or `MAP_PIN`. Three presets are
application data in `apps/api/src/modules/tour-planner/fixtures`: `laboni-to-inani`,
`ratargul-to-jaflong` and `rangamati-to-coxs-bazar`.

External results are held only in bounded in-process caches (routes and geocoding 24 hours, places
6 hours); nothing from OSM services is written to PostgreSQL except the geometry and endpoint/
checkpoint names a visitor chooses to share.

**Resolved review items** (2026-12-08; see [security.md](security.md) section 10.2):

1. Shared routes expire 30 days after creation (`20261208090000_shared_route_retention`); the
   creator or an admin can delete sooner, and a sweep physically removes expired routes.
2. Each shared route stores and displays its source attribution
   (`20261208090100_shared_route_attribution`). Operators must still assess a provider's licence
   and terms before enabling external providers.

### WP-10/11 payment purpose and job checkout (2026-12-06)

`20261206170000_payment_purpose_job_checkout` adds `PaymentPurpose` (`FULL`, `DEPOSIT`, `BALANCE`)
and non-null `payments.purpose` (default `FULL`). Existing table/job payments backfill to `DEPOSIT`;
job references ending in `-BAL` (including dispute/automatic balance references) backfill to
`BALANCE`; other payments remain `FULL`. Refund references follow the same historical convention.
No ledger or allocation rows are rewritten.

`photo_jobs` and `ride_jobs` gain nullable `hold_expires_at` and `checkout_purpose` with due-hold
indexes. Initial deposits use existing `PENDING_PAYMENT`/`PENDING_DEPOSIT` statuses. Balance holds
retain `DELIVERED`/`COMPLETED`; expiry clears the hold and fails pending charges, allowing retry.
Deposit expiry cancels the unpaid job. Conditional updates and booking-first row locks protect
confirmation and expiry. The existing shared pending-charge index covers both job parents.
`20261206170100_ride_payment_parent_constraint` repairs the existing single-parent check to count
`ride_job_id` along with all five other supported parents.

Rollback is operational: disable new job checkout, retain purpose, receipts and financial history.
Never drop or rewrite payment, ledger or audit data to roll back this feature.

The payouts migration is `20261206090001_add_payouts`, ordered after
`20261206090000_commission_and_ledger` whose `payment_allocations` it references, so an empty
database migrates cleanly. Local databases that recorded the earlier name
`20261206044411_add_payouts` (same SQL) need that `_prisma_migrations.migration_name` renamed
before `migrate deploy`.

### Historical refund ledger repair

`20261206170200_legacy_ledger_account` adds `LEGACY_CLEARING`; the following
`20261206170300_backfill_legacy_ledger` migration appends missing succeeded historical charge/refund
entries, preserving payment timestamps and gateway references. Each charge debits gateway clearing
and credits legacy clearing; each refund reverses that gross movement. Historical commission,
provider-net and allocation data remain unknown and are not fabricated or made eligible for payout.
Existing ledger entries, payments and allocations are unchanged. Future refunds of these historical
charges also post balanced gross entries. Admin route refresh replaces cached ledger pages so the
new refund and updated balances are visible together.

### Desk service hours

Migration `20261207090000_desk_service_hours` inserts `settings.desk_open_hour=9` and `desk_close_hour=17` without replacing operator values. These daily Asia/Dhaka settings drive new/reopened complaint acknowledgement deadlines; historic `complaints.acknowledge_due_at` values remain unchanged. To restore elapsed-hour behaviour, configure 0–24; retain settings and historic deadlines when rolling application code back.

### Review aggregates after reseeding

Migration `20261207090100_repair_seeded_ratings` recalculates listing/provider/profile aggregates from published reviews, repairing earlier demo seed figures. Offering and photographer seeds omit aggregate fields on create/update: new rows use zero defaults and existing review-derived values survive reseeding. Review rows are retained; rollback must retain derived figures.

### Shared route retention and attribution

Forward migrations `20261208090000_shared_route_retention` and
`20261208090100_shared_route_attribution` add indexed `tour_routes.expires_at` (creation plus 30 days,
including existing rows) and stored source attribution. Expired routes are inaccessible immediately
and physically purged by a repeat-safe background job. Creator/admin deletion and expiry append
content-free audits. Existing `ON DELETE SET NULL` ride references preserve operational history.
Rollback retains the columns, purge and attribution; deleted content must not be restored.

### Ride catalogue and accepted offer snapshots

Ride packages reuse `listings` with type RIDE and validated `attributes.ridePackage=true` metadata;
prices/provider/currency come from database fields. Demo packages are stored in
`packages/db/prisma/fixtures/ride-packages.json` for seeding only. Seeding preserves existing operator
prices, approval decisions and real review aggregates.

`20261208090200_ride_offer_snapshots` adds nullable `ride_vehicle_offers.package_snapshot` and unique
`job_id` (RESTRICT FK to `ride_jobs`). Open legacy offers without a trusted snapshot are retained,
declined and audited. Accepted offers snapshot party, time, options and canonical price/provider;
listing edits cannot reprice them. `20261208090300_ride_timeout_indexes` indexes offer expiry and
job settlement scans. Rollback retains snapshots, job links and audit/history; never reactivate an
untrusted legacy offer or delete payment/ledger rows.

Migration `20261208090400_ride_policy_snapshot` snapshots the listing cancellation policy in `ride_jobs.policy_snapshot` for new package jobs. Existing rides keep `{}` because no earlier policy was recorded. Editing a listing never rewrites accepted job terms; this storage does not enable the separate paid-cancellation workflow.
