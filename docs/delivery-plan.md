# Delivery Plan

Branch `dev` (v2 redesign merged from `redesign/v2` and `design/drone-landing`), status as of
2026-12-05 (`7b21231`). Detail per work package is in
[implementation-plan.md](implementation-plan.md).

## 1. Milestones

| Milestone | Work packages | Status on `dev` | What can be shown |
|---|---|---|---|
| M1 New look | WP-01 to WP-04 | Done (CI, Playwright smoke tests, `/dev/components`, tokens, shells, scopes, web Vitest) | New light and dark design, component gallery, visitor and workspace shells with Help button |
| M2 Places | WP-05 to WP-09 | Done (`HotelZone` dropped, Bandarban & Sundarbans + facilities seeded, `MediaModule` with `sharp`, `ListingsModule` + `/providers/:publicId`, `SearchModule` + `/nearby`, API-driven Explore/List/Map, interactive Bangladesh map) | Explore, Cox's Bazar, Sylhet, Rangamati, Bandarban, Sundarbans, spot hubs, lists, listing pages, search, nearby |
| M3 One checkout | WP-10 to WP-13 | Partial (`SANDBOX` port, idempotency, `/checkout/quote`, `/checkout/[draft]`, `/trips`, restacked sunbed picker; missing ledger, commission, checkout sessions) | Shared checkout flow, Trips timeline, new sunbed picker |
| M4 More services | WP-14, WP-15 | Partial (`OfferingsModule`, offering schema/constraints, `/activities` directory + booking flow, `seed-offerings.ts`; separate rides fare and vehicle-hire marketplace with sealed bids, deposits and settlement on `/d/[destination]/rides` (`/rides` redirects); missing background slot/expiry jobs) | Boats, tours, activities, entry tickets bookable; ride requests with sealed bids |
| M5 Portals | WP-16 to WP-19 | Partial (WP-16–18 done: `/become-a-provider` with documents, admin provider decisions, service types and members, vertical-isolated provider portal with listings/revisions, calendar, kitchen, rides and photo studio, admin destinations editor, listing/revision approvals with diff, bookings, users and roles, settings, audit; WP-19 earnings and payouts open) | A new provider applies, is approved, edits listings; admin runs places, approvals and audit |
| M6 Help | WP-20 to WP-23 | Partial (emergency contacts, spot alerts managed from desk and admin, Help sheet; lost and found in review on `feat/lost-and-found`; complaints open) | Emergency numbers, alerts banner, Help sheet |
| M7 Engagement | WP-24, WP-25 | Partial (`/saved` API + UI; `/inbox` UI placeholder; missing messaging, notifications, reviews) | Saved items |
| M8 Photographers | WP-26 to WP-28 | Done (`PhotographersModule`, DB schema + constraints, and wired `/photographers` marketplace UI) | Photographer packages, quote requests, sealed bids, counters, and job settlement |
| M9 Release quality | WP-29 to WP-31 | Partial (cookie-backed EN/BN switch on Hub/nav; missing full Bangla copy, Playwright/a11y/perf pass, clean-up) | EN/BN switch on Hub pages |
| M10 Tour planner prototype | WP-32 to WP-34 | Partial (route builder with presets, place search, map pins and checkpoints; OSRM/Overpass/Nominatim adapters with fixture fallback; shareable routes attachable to rides; no AI guide; open review items in security.md section 10.2) | Plan Laboni -> Inani or a custom route, see stops along it, share it with a hired ride |
| M11 Sign-in | WP-35 | Open | Phone sign-in replaces the account switcher |

Each milestone ends with a working site, so the project can be presented after any of them.

## 2. Release acceptance

- A destination, spot, provider and listing created through the portals appear on Explore without
  code changes, and disappear when hidden; past bookings stay readable.
- Every booking mode books through one checkout and produces a ticket in Trips.
- No oversell under concurrent requests; snapshots never change.
- Every payment records gross, commission and provider net; ledger entries balance; refunds and
  payouts are traceable.
- Photographer bids are sealed and jobs settle on the actual photo count.
- Lost-and-found claims need verification and a recorded handover; private details never leak.
- Help is one tap from every visitor screen.
- All checks in implementation-plan.md section 3 pass.

## 3. Walkthrough (10 minutes)

1. Explore -> Sylhet -> Ratargul -> book a boat -> pay -> ticket.
2. Cox's Bazar -> Laboni Beach -> book a sunbed -> order food to it.
3. Post a photographer request -> bids -> accept -> deliver -> select 25 photos -> pay balance.
4. Report a lost phone; desk logs a found phone; match; claim; handover.
5. Admin: commission earned today, a payout draft, the audit trail of the steps above.
6. Admin adds Bandarban with a spot; a provider lists a guide there; it appears on Explore.
7. Tour planner loads Laboni -> Inani; Coastline and general stops appear with source labels;
   the visitor adds a checkpoint, shares the route and attaches it to a ride request; with
   `TOUR_PLANNER_PROVIDER_MODE=fixture` the same flow works offline.

## 4. Go-live gate

Before real public use: sign-in complete; live payment adapter approved and reviewed; provider
agreements covering commission and payouts; privacy, retention and support processes; hosting,
backups and security assessment. Coastline stays an independent platform with no government
endorsement.
