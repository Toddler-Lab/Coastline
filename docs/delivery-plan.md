# Delivery Plan

Branch `dev` (v2 redesign merged from `redesign/v2` and `design/drone-landing`). Detail per work package is in
[implementation-plan.md](implementation-plan.md).

## 1. Milestones

| Milestone | Work packages | Status on `dev` | What can be shown |
|---|---|---|---|
| M1 New look | WP-01 to WP-04 | Done (CI, Playwright smoke tests, `/dev/components`, tokens, shells, scopes, web Vitest) | New light and dark design, component gallery, visitor and workspace shells with Help button |
| M2 Places | WP-05 to WP-09 | Done (15 migrations, `HotelZone` dropped, Bandarban & Sundarbans + facilities seeded, `MediaModule` with `sharp`, `ListingsModule` + `/providers/:publicId`, `SearchModule` + `/nearby`, API-driven Explore/List/Map) | Explore, Cox's Bazar, Sylhet, Rangamati, Bandarban, Sundarbans, spot hubs, lists, listing pages, search, nearby |
| M3 One checkout | WP-10 to WP-13 | Partial (`SANDBOX` port, idempotency, `/checkout/quote`, `/checkout/[draft]`, `/trips`, restacked sunbed picker; missing ledger, commission, checkout sessions) | Shared checkout flow, Trips timeline, new sunbed picker |
| M4 More services | WP-14, WP-15 | Partial (`OfferingsModule`, offering schema/constraints, `/activities` directory + booking flow, `seed-offerings.ts`; missing background slot/expiry jobs and `/rides` redirect) | Boats, rides, tours, activities, entry tickets bookable |
| M5 Portals | WP-16 to WP-19 | Partial (Provider Today/bookings/kitchen/dining editor, Desk scan/arrivals, Admin overview/destinations read-only/bookings) | Providers run dining and view bookings; admin overview and destinations |
| M6 Help | WP-20 to WP-23 | Partial (emergency contacts, active spot alerts, Help sheet; missing lost-and-found & complaints backend) | Emergency numbers, alerts banner, Help sheet |
| M7 Engagement | WP-24, WP-25 | Partial (`/saved` API + UI; `/inbox` UI placeholder; missing messaging, notifications, reviews) | Saved items |
| M8 Photographers | WP-26 to WP-28 | Done (`PhotographersModule`, DB schema + constraints, and wired `/photographers` marketplace UI) | Photographer packages, quote requests, sealed bids, counters, and job settlement |
| M9 Release quality | WP-29 to WP-31 | Partial (cookie-backed EN/BN switch on Hub/nav; missing full Bangla copy, Playwright/a11y/perf pass, clean-up) | EN/BN switch on Hub pages |
| M10 Tour planner prototype | WP-32 to WP-34 | Open | Map-based route plan with general places, Coastline listings, editable stops and optional grounded AI; works with fixtures and AI/network disabled |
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
7. Tour planner selects Laboni -> Inani; general places and Coastline listings appear with source
   labels; visitor creates an itinerary; disabling the AI key leaves the planner usable.

## 4. Go-live gate

Before real public use: sign-in complete; live payment adapter approved and reviewed; provider
agreements covering commission and payouts; privacy, retention and support processes; hosting,
backups and security assessment. Coastline stays an independent platform with no government
endorsement.
