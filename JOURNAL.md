# Coastline Development Journal

A day-by-day record of the work delivered on Coastline, reconstructed from the commit history of
the `main` and `dev` branches and the feature branches merged into them.
Dates are commit dates in the author's local time (Asia/Dhaka). Work-package numbers (`WP-nn`) refer to
[docs/implementation-plan.md](docs/implementation-plan.md). A summary of each member's
contributions is in the [README](README.md#team--contributions).

**Team**

| Member | GitHub |
|---|---|
| Md. Maruf Rayhan | [@marufrayhan606](https://github.com/marufrayhan606) |
| Sumiya Tasnim | [@SumiyaTasnim](https://github.com/SumiyaTasnim) |
| saim1sh | [@saim1sh](https://github.com/saim1sh) |

---

## Phase 1 — Foundation and first verticals (Oct 20 – Nov 13)

### Tuesday, 20 October 2026
**Md. Maruf Rayhan**
- Initialised the repository with the documentation set and the project structure.

### Tuesday, 10 November 2026
**Md. Maruf Rayhan**
- Set up the pnpm workspace, shared tsconfig packages and tooling.
- Implemented the shared `api-contracts` package and the PostgreSQL/Prisma layer with migrations and
  seed data.
- Built the NestJS runtime: Prisma service, authorisation guards, audit logging and health checks.
- Implemented the beach-point catalogue, occupancy grid and identity session endpoints.
- Built the Next.js app shell and an interactive 2D map of Cox's Bazar; moved beach points and
  sunbeds onto the real sandy shoreline and laid sunbeds out in one continuous line.
- Delivered the complete sunbed booking engine and orders API, with direct navigation to beach points.
- Added the primary navigation and placeholder pages for hotels, food, rides and activities.
- Configured Tailwind v4 linting and test/seed tsconfigs; wrote the quick-start README and Docker
  Compose file.

**saim1sh**
- Set up an exploratory React + Vite frontend prototype (`frontend/`).
- Collected a Cox's Bazar reference dataset (packages, transport, travel tips) in `coxs_bazar_data/`.

### Wednesday, 11 November 2026
**Md. Maruf Rayhan**
- Fixed booking-panel responsiveness and left-rail layout issues.
- Delivered the hotels vertical: hotels, room types, numbered rooms and nightly inventory (schema and
  seeds); room assignment, availability and booking endpoints; hotel discovery, property page, room
  selection and instant-booking modal.
- Pinned the production build to webpack for font and bundle stability; enabled Hotels in navigation.

**Sumiya Tasnim**
- Fixed hotel cancellation, check-in, overbooking race conditions and input validation.
- Laid the dining foundation: venues, menus, tables, reservations and food orders (schema, contracts,
  API).
- Delivered dining in four parallel streams, each merged into the shared dining branch:
  - **Catalogue:** public venue and menu API; dining discovery and venue pages.
  - **Reservations:** hourly table reservations; reservation panel, detail page and booking cards.
  - **Delivery:** food ordering to a booked sunbed with a kitchen board; order tracking and "My food
    orders".
  - **Administration:** dining admin endpoints and an operations desk.
- Added cross-stream dining journey tests and documentation; applied formatting to merged files.

### Friday, 13 November 2026
**Sumiya Tasnim**
- Added a `DINING_IGNORE_TIME_RULES` testing aid for sunbed food orders.
- Moved the project database to Docker with a one-command setup (`pnpm db:up`).

**Md. Maruf Rayhan**
- Rendered placeholder modules as server components and updated the runner documentation.

---

## Phase 2 — Platform hardening and the v2 redesign (Nov 14 – Nov 18)

### Saturday, 14 November 2026
**Sumiya Tasnim**
- Introduced the payment-provider port with the `SANDBOX` adapter (WP-07).
- Added `Idempotency-Key` support on all booking-creating endpoints (WP-08).
- Added beach-point photos and detailed lost-bed conflict responses (WP-09).
- Replaced technical error text with plain user-facing messages and added release guards (WP-06,
  API half of WP-10).

### Tuesday, 17 November 2026
**Sumiya Tasnim**
- Wrote the v2 redesign plan, turning Coastline into a multi-destination service platform.
- Rebuilt the web UI on the v2 design.
- Added destinations, spots, alerts and emergency contacts (WP-05).
- Added provider and desk workspaces with real, enforced scopes (WP-04).
- Added server-side checkout quotes and saved items.
- Integrated multi-destination discovery, alerts, spots and saved items into the web app.

### Wednesday, 18 November 2026
**Sumiya Tasnim**
- Documented the drone-landing visual direction, with prototype, media and implementation plan.

---

## Phase 3 — Immersive experience and marketplaces (Nov 21 – Nov 30)

### Saturday, 21 November 2026
**Md. Maruf Rayhan**
- Implemented the immersive drone landing, shared language switching and spot hubs.

### Sunday, 22 November 2026
**Md. Maruf Rayhan**
- Refined the drone-landing sections, destination views and visitor layout.

### Wednesday, 25 November 2026
**saim1sh**
- Made the landing navbar responsive.
- Built the photographer marketplace preview, with notes on activities and photographers, and
  local setup fixes.
- Kept filled action buttons legible in both themes.

**Md. Maruf Rayhan**
- Configured the Turbopack root, enabled Turbopack builds and suppressed a body hydration mismatch.

### Friday, 27 November 2026
**Md. Maruf Rayhan**
- Removed dead components, consolidated documentation and standardised naming.

### Saturday, 28 November 2026
**Md. Maruf Rayhan**
- Synchronised the documentation, retired the prototype and introduced the fixed 4K video
  glassmorphism UI with ambient audio.
- Upgraded to Next.js 16.4.6 and refined the glassmorphism styling.

### Sunday, 29 November 2026
**Md. Maruf Rayhan**
- Unified the dark glassmorphism theme and fixed destination spacing and footer padding.
- Implemented the photography marketplace backend and wired it to the UI (WP-26 – WP-28).
- Completed the quality harness: CI workflow and Playwright smoke tests (WP-01).
- Completed the component library gallery with keyboard and focus tests (WP-03).
- Merged the photographers, harness and component-library branches into `dev`, then `dev` into `main`.

### Monday, 30 November 2026
**Md. Maruf Rayhan**
- Added the generic offering engine, its APIs and the Activities UI (boats, tours, tickets).
- Unified place-first visitor navigation and decluttered Explore and the workspaces.
- Fixed visitor scrolling and background-video autoplay.

---

## Phase 4 — Places, rides, portals and planning (Dec 1 – Dec 5)

### Tuesday, 1 December 2026
**Md. Maruf Rayhan**
- Completed Phase B (WP-05 – WP-09): places, listings, media, search and nearby.
- Added the ride fare and vehicle-hire marketplace (UI and API).
- Merged the destination-map branch into the rides branch.

**saim1sh**
- Integrated the interactive Bangladesh destination map with district geodata.
- Moved destination and spot navigation into the top navbar.
- Routed each destination to its own page.
- Scoped activities and photography to the selected destination.

### Wednesday, 2 December 2026
**Md. Maruf Rayhan**
- Restructured sunbeds for the destination-map UI and added Trips to the hub navigation.
- Collapsed destination hub navigation below the `xl` breakpoint to keep the navbar on one row.
- Adopted the Solar Bold Duotone rounded icon set and polished the top navbar.
- Implemented role-scoped admin, provider and desk portals, with providers isolated by service type.

### Friday, 4 December 2026
**Md. Maruf Rayhan**
- Added the clickable vector tour planner and route sharing with rides.

### Saturday, 5 December 2026
**Md. Maruf Rayhan**
- Updated the scenic-hero test to assert the new `/planner` link.
- Merged the tour-planner branch into `dev`.

**Sumiya Tasnim**
- Delivered lost and found across the stack on `feat/lost-and-found`: schema and migration, shared
  contracts, a help module with claim rules and an expiry job, private photo handling, pages for
  visitors, desks, providers and admins, and seed data; merged into `dev`.
- Started WP-10: held checkout with the sandbox gateway for sunbeds and stays, then tables and food
  orders; commission rules and a double-entry ledger; retired the pay-at-once booking endpoints.
- Refreshed the README, added this journal and synced the docs with `dev`.

---

## Phase 5 — Money, help, engagement and release quality (Dec 6 – Dec 8)

### Sunday, 6 December 2026
**Md. Maruf Rayhan**
- Payouts and finance (WP-19): payouts schema and ledger posting rules, payout lifecycle with
  pay-at-venue netting, admin payments list, refunds, finance summary and CSV export, scoped
  provider earnings and payouts, and the provider earnings, admin payouts and refund UI.
- Inbox, messages and in-app notifications (WP-24).
- Completed the offering engine with its jobs and shared checkout (WP-14, WP-15).
- Added the Nautix virtual guide chatbot.
- Fixed CI to build workspace packages before typecheck and test.

**Sumiya Tasnim**
- Live admin Payments page with balances, commission rules and ledger (WP-10).
- Complaints and the desk complaints queue (WP-22, WP-23).
- One review system for every booking type with provider replies, ratings and admin hide/restore
  (WP-25).
- Bangla and English across visitor pages, Know and emergency content (WP-29, WP-20).
- Re-seeding no longer deletes bookings or money records.

### Monday, 7 December 2026
**Md. Maruf Rayhan**
- Real sign-in, sign-up and unique usernames (WP-35).
- Homepage destination launcher, trust strip and account section; Tidal Glass motion system, live
  service badges and a unified service shell.

**saim1sh**
- Finished WP-10/11 (job deposits and balances through checkout) and repaired refund ledger
  posting.
- API-driven discovery with filtered list and map views; nearby emergency facilities.
- Complaint acknowledgement targets counted within desk hours.
- Enforced provider-vertical and desk booking boundaries.
- Consolidated the scenic styles onto shared role tokens.

### Tuesday, 8 December 2026
**Sumiya Tasnim**
- WP-30: full Playwright journey coverage, axe accessibility and responsive checks, the performance
  budget and sign-off; repaired planner sharing, ride forms and accessibility after merging `dev`.
- WP-31 clean-up on `feat/wp-31-cleanup`: removed legacy CSS aliases, unused components and
  redirect-only routes, retired the `MOCK` payment-method alias, and brought the README and docs to
  the as-built state. Deleted merged and superseded local branches; unmerged history is kept as
  local `archive/*` tags.

**saim1sh**
- Rides on server-priced packages with timeout settlement; verified shared planner routes with
  scheduling safeguards and 30-day retention.
- Bangla for pre-checkout forms and service filters; review-derived ratings preserved on reseed.

**Md. Maruf Rayhan**
- Vercel monorepo config and a normalised `API_INTERNAL_URL`.

---

## Status at 8 December 2026

- Every work package in the implementation plan (WP-01 to WP-35) is done; `main` was synchronised
  from `dev` on 8 December.
- Follow-ups outside the plan (JavaScript budget, landing contrast, Bangla operator content, ride
  cancellation tiers and disputes, photographer timeout scheduler) are listed in
  [docs/implementation-plan.md](docs/implementation-plan.md) section 6.

## Phase 6 — Showcase dataset and v3 experience redesign (Dec 9 – Dec 11)

### Wednesday, 9 December 2026
**Md. Maruf Rayhan**
- Added the 5-destination real Bangladesh showcase dataset (`packages/db/data/`) and a clean-wipe
  showcase loader (`pnpm db:reset-showcase`).
- Redesigned the tour planner with floating glass panels, added Planner to the primary navbar,
  restored OSRM road routing and map-based nearby places, and resolved GeoJSON typing and planner
  E2E specs.

**saim1sh**
- Added generated beach scenes and sunbed chair details on `feat/sunbed-beach-scenes`.

### Thursday, 10 December – Friday, 11 December 2026
**Sumiya Tasnim**
- **10 Dec:**
  - UX audit of the web app, finding 30 issues in navigation, feature structure and the visual
    system ([docs/ux-overhaul-plan.md](docs/ux-overhaul-plan.md) §2).
  - Impeccable design skill installed.
  - Owner interview recorded in `apps/web/PRODUCT.md`:
    - tourists domestic and foreign equally, English primary
    - independent platform
    - visitor site first, then portals
    - light theme only
- **11 Dec:**
  - **More owner decisions:**
    - 3D in three forms: component depth, WebGL scenes, spatial transitions.
    - Adaptive performance.
    - Photo heroes, with the 3D map on home and terrain on destinations.
    - Saved removed.
    - Routes consolidated with redirects.
    - New logo; calmer portals.
  - **Visual direction:** two hands of themed directions were rejected as too artsy. The owner
    pinned a modern Airbnb-like UI with real photos, frosted glass, rounded corners and rich motion,
    with Bangladesh as subtle touches (flag green, red-sun dot, Bangla display face).
  - **Preview:** a high-fidelity preview (`apps/web/public/design-preview/index.html`) was built,
    approved by the owner, and refined in two review rounds.
  - **Docs:** recorded the design system in `apps/web/DESIGN.md`; wrote ADR-004 (superseding
    ADR-003) and design.md v3; updated the PRD, implementation plan (WP-40 to WP-49), delivery
    plan, API, data model, security, testing, workflows, photographers, rides, architecture,
    README and AGENTS.md.
  - **Doctor and build checklist:**
    - Ran `impeccable doctor`. It found one issue: DESIGN.md was too large (28 KB). With the
      owner's approval it was compacted to an 8 KB summary; the full record moved to
      `apps/web/.impeccable/design-full.md`. Everything else was in order.
    - At the owner's request, wrote a plan rather than code for reorganising features in the
      layout: [docs/build-checklist-wp41-44.md](docs/build-checklist-wp41-44.md), with exact files,
      changes and checks for WP-41 to WP-45.
  - **WP-48 features regrouped:**
    - The Nautix guide moved into the planner as a `/plan?panel=guide` panel (a sheet on phones),
      grounded in the route by catalogue IDs; `/guide` redirects there.
    - Trips gained a Requests tab with photographer and ride requests and their bid counts; photo
      job actions (gallery, selection, balance unlock, messages, dispute) moved to
      `/trips/<jobRef>`.
    - Photographers now has Discover and Request bids tabs, Get around has Fixed fares and Request
      a ride, and the photographer studio preview left the visitor site.
    - Verified on a fresh E2E database: API 526 and web 322 unit tests, journeys 03 and 08
      updated for the new routes. The full Playwright suite (137 tests) ran twice: first run 136
      passed, 1 failed; second run 135 passed, 2 failed. Every journey passed at both widths in
      the first run. Journey 02 failed once at `desktop-1280` in the second run (no free room
      within 20 s) and passed when rerun alone (9 of 9). The other failures are a flaky paint
      check in `performance.spec.ts` that predates WP-48 and is logged as a follow-up.


---

## Phase 7 — Portals, 3D booking scenes, Tour Planner redesign and final polish (Dec 12 – Dec 13)

### Saturday, 12 December 2026
**Sumiya Tasnim**
- Hardened route grounding for the Nautix guide (`c98f453`) and resolved WP-48 review findings.
- Delivered WP-49: migrated the provider, desk and admin portals onto the v3 workspace shell with
  grouped sidebars, per-route `loading.tsx` skeletons, calmer portal motion, Bangla labels, a
  persistent "View site" link, and `portals.spec.ts` Playwright + axe coverage (145 of 145 tests
  passing).
- Fixed v3 review items for booking notices, place photos and map labels.
- Replaced the home 3D map hero with a cropped drone-video hero (`CroppedVideo`, ADR-004
  amendment), keeping the watermark out of frame and mobile controls reachable.

**Md. Maruf Rayhan**
- Integrated the interactive Bangladesh destination map on the home page.
- Added dining table food orders, menu CRUD and a unified order flow
  (`20261212000001_table_food_orders_and_menu_archive`), plus early checked-in sunbed support for
  delivery.
- Moved `PlaceBar` in-page and added `ServiceNavBar`, decluttered the embedded photographer
  marketplace, widened desktop layout to 1440px with 2-column splits, tightened mobile cards and
  chrome, and resolved Impeccable audit findings (nested cards, hero contrast, micro-text).
- Built the Three.js 3D sunbed beach booking scene (`feat/sunbed-3d-scene`, merged into `dev`):
  extracted 3D GLB models, location-agnostic 3D beach terrain and bed layout engine, procedural PBR
  textures, and light-glass camera controls with accessible list fallback.
- Built the Three.js 3D dining floor table reservation workspace (`feat/dining-3d-tables`, merged
  into `dev`): procedural 3D dining floor scene controller, seat-grouped table rows, and light-glass
  controls with list fallback.
- Authored the WP-50 Tour Planner Refresh spec and plan.

### Sunday, 13 December 2026
**Sumiya Tasnim**
- Fixed Explore destination districts and division chip spacing (`6b55f07`).

**Md. Maruf Rayhan**
- Completed WP-50 Tour Planner redesign (`feat/tour-planner-redesign` → `dev`):
  - Enriched the planner catalog with bookable Coastline listings, filtered non-stop rentals, and
    added real-world listing coordinates (`20261213150000_dining_venue_coordinates`) with one-click
    **Book** links restricted to Coastline listings.
  - Replaced the 3D tilted planner map with a flat Coastline MapLibre style, POI filter predicates,
    clustered pins, drawer-aware bounds, ghost line during recompute, progressive route drawing, and
    timeline–map sync.
  - Unified the desktop sidebar and mobile bottom sheet with viewport lock, catalog starter routes,
    `sessionStorage` route persistence across booking navigation, "Back to planner" links, and full
    Bangla parity on `ShareRouteSheet` and `SharedRouteView`.
  - Added planning history and a confirmed plan hub (`20261213184500_tour_route_nullable_expiry`),
    and verified with Playwright E2E tests.
- Removed the "Watch flyover" buttons from the hero (`3e7fab8`).
- Completed the navigation and click-feedback overhaul: enhanced `NavLink` pending styles,
  `useNavigate.refresh`, living `ProgressLine`, synchronous `loading.tsx` skeletons across all
  routes, wired all visitor, auth, search, language, provider, desk and admin actions through
  `NavLink` / `useNavigate`, and added throttled navigation-feedback E2E verification.
- Replaced destination 3D terrain with a photo spots showcase (`1ed5414`).

---

## Project Completion & Deployment Status (13 December 2026)

- **Work packages:** All v2 (`WP-01`–`WP-35`) and v3 (`WP-40`–`WP-50`) work packages are complete on
  `dev`, along with the Three.js 3D sunbed and dining booking scenes, cropped drone-video hero,
  destination photo spots showcase, and universal navigation click feedback.
- **Database:** 46 Prisma migrations applied (`20261021000000_init` through
  `20261213184500_tour_route_nullable_expiry`) with 5-destination real Bangladesh showcase data.
- **Live deployment:** Frontend deployed on **Vercel** (`https://coastline-bd.vercel.app/`), backend
  API on **Render**, and PostgreSQL 16+ on **Neon**.
