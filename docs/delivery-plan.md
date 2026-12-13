# Delivery Plan

Branch `dev` (v2 and v3 experience complete), status as of
2026-12-13 after WP-50 and production deployment (Vercel frontend at `https://coastline-bd.vercel.app/`,
Render API, Neon PostgreSQL). Every milestone is done; detail per work package and the follow-ups
outside the plan are in [implementation-plan.md](implementation-plan.md) section 6.

## 1. Milestones

| Milestone | Work packages | Status on `dev` | What can be shown |
|---|---|---|---|
| M1 New look | WP-01 to WP-04 | Done (CI, Playwright smoke tests, `/dev/components`, tokens, shells, scopes, web Vitest) | New light and dark design, component gallery, visitor and workspace shells with Help button |
| M2 Places | WP-05 to WP-09 | Done (`HotelZone` dropped, Bandarban & Sundarbans + facilities seeded, `MediaModule` with `sharp`, `ListingsModule` + `/providers/:publicId`, `SearchModule` + `/nearby`, API-driven Explore/List/Map, interactive Bangladesh map) | Explore, Cox's Bazar, Sylhet, Rangamati, Bandarban, Sundarbans, spot hubs, lists, listing pages, search, nearby |
| M3 One checkout | WP-10 to WP-13 | Done (`SANDBOX` port, idempotency, held `PENDING_PAYMENT` checkout with expiry, commission rules, balanced append-only ledger, refunds by reversal, `/checkout/[draft]`, `/trips` with offline tickets) | Shared checkout flow, Trips timeline, new sunbed picker |
| M4 More services | WP-14, WP-15 | Done (`OfferingsModule` with slot generator and expiry; rides fare and vehicle-hire marketplace with sealed bids, packages, deposit/balance checkout, request/offer expiry and settlement on `/d/[destination]/rides`) | Boats, tours, activities, entry tickets bookable; ride requests with sealed bids |
| M5 Portals | WP-16 to WP-19 | Done (provider onboarding and approvals, vertical-isolated provider portal, admin console, earnings, payouts, finance summary and CSV export) | A new provider applies, is approved, edits listings, sees earnings; admin runs places, approvals, payouts and audit |
| M6 Help | WP-20 to WP-23 | Done (emergency numbers and facilities, alerts, Know content, lost and found, complaints with desk queue and admin view) | Emergency page, alerts banner, Help sheet, lost-and-found claim and handover, complaints |
| M7 Engagement | WP-24, WP-25 | Done (inbox, messages, in-app notifications, reviews for every booking type; saved items later removed in WP-45) | Messages, notifications, reviews |
| M8 Photographers | WP-26 to WP-28 | Done (`PhotographersModule`, DB schema + constraints, and wired `/photographers` marketplace UI) | Photographer packages, quote requests, sealed bids, counters, and job settlement |
| M9 Release quality | WP-29 to WP-31 | Done (EN/BN visitor surfaces, Playwright journeys, a11y, responsive and performance specs, clean-up; JavaScript budget and landing contrast tracked as follow-ups) | Full Bangla switch, journeys at 360 and 1280 px |
| M10 Tour planner prototype | WP-32 to WP-34 | Done (route builder with presets, local place search, map pins and checkpoints; fixture default with opt-in OSRM/Overpass; ranking and schedule; shareable routes with 30-day retention attachable to rides; Nautix guide at `/guide`) | Plan Laboni -> Inani or a custom route, see stops along it, share it with a hired ride |
| M11 Sign-in | WP-35 | Done (username or email plus password, sessions, CSRF, rate limits; switcher refused in production) | Real sign-in with seeded accounts |
| M12 Light, modern 3D experience | WP-40 to WP-49 | Done 2026-12-12 (ADR-004, DESIGN.md, design.md v3, light-only tokens, motion/feedback kit, one visitor shell, IA/redirects, Saved removal, 3D booking scenes, hubs & card-to-hero morph, regrouped features with Nautix on `/plan` & Trips Requests, portals on v3 shell, cropped drone-video hero) | One light shell everywhere, 3D sunbed & dining booking scenes, a photo morphing from card to hub, pending buttons, progress line and skeletons on every page |
| M13 Tour planner refresh & deployment | WP-50 | Done 2026-12-13 (flat Coastline MapLibre `/plan`, bookable listings, planning history, universal navigation feedback, photo spots showcase; deployed on Vercel, Render & Neon) | Redesigned `/plan` with bookable listings & history, live site at `https://coastline-bd.vercel.app/` |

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
- **v3:** the same top bar, bottom bar and place bar on every visitor page.
- **v3:** every waiting button shows a pending state, every navigation shows the progress line, and every data region shows a skeleton.
- **v3:** every retired route redirects.
- **v3:** light theme only.
- **v3:** WebGL scenes have list alternatives, `lite` mode and reduced motion work, and the performance budget in design.md §12 holds.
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

Before real public use (sign-in is complete): live payment adapter approved and reviewed; provider
agreements covering commission and payouts; privacy, retention and support processes; hosting,
backups and security assessment. Coastline stays an independent platform with no government
endorsement.
