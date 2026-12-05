# Coastline Development Journal

A day-by-day record of the work delivered on Coastline, reconstructed from the commit history of
every branch on the GitHub remote (`origin/main`, `origin/dev`, `origin/feat/lost-and-found`).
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

### Monday, 20 October 2026
**Md. Maruf Rayhan**
- Initialised the repository with the documentation set and the project structure.

### Monday, 10 November 2026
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

### Tuesday, 11 November 2026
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

### Thursday, 13 November 2026
**Sumiya Tasnim**
- Added a `DINING_IGNORE_TIME_RULES` testing aid for sunbed food orders.
- Moved the project database to Docker with a one-command setup (`pnpm db:up`).

**Md. Maruf Rayhan**
- Rendered placeholder modules as server components and updated the runner documentation.

---

## Phase 2 — Platform hardening and the v2 redesign (Nov 14 – Nov 18)

### Friday, 14 November 2026
**Sumiya Tasnim**
- Introduced the payment-provider port with the `SANDBOX` adapter (WP-07).
- Added `Idempotency-Key` support on all booking-creating endpoints (WP-08).
- Added beach-point photos and detailed lost-bed conflict responses (WP-09).
- Replaced technical error text with plain user-facing messages and added release guards (WP-06,
  API half of WP-10).

### Monday, 17 November 2026
**Sumiya Tasnim**
- Wrote the v2 redesign plan, turning Coastline into a multi-destination service platform.
- Rebuilt the web UI on the v2 design.
- Added destinations, spots, alerts and emergency contacts (WP-05).
- Added provider and desk workspaces with real, enforced scopes (WP-04).
- Added server-side checkout quotes and saved items.
- Integrated multi-destination discovery, alerts, spots and saved items into the web app.

### Tuesday, 18 November 2026
**Sumiya Tasnim**
- Documented the drone-landing visual direction, with prototype, media and implementation plan.

---

## Phase 3 — Immersive experience and marketplaces (Nov 21 – Nov 30)

### Friday, 21 November 2026
**Md. Maruf Rayhan**
- Implemented the immersive drone landing, shared language switching and spot hubs.

### Saturday, 22 November 2026
**Md. Maruf Rayhan**
- Refined the drone-landing sections, destination views and visitor layout.

### Tuesday, 25 November 2026
**saim1sh**
- Made the landing navbar responsive.
- Built the photographer marketplace preview, with notes on activities and photographers, and
  local setup fixes.
- Kept filled action buttons legible in both themes.

**Md. Maruf Rayhan**
- Configured the Turbopack root, enabled Turbopack builds and suppressed a body hydration mismatch.

### Thursday, 27 November 2026
**Md. Maruf Rayhan**
- Removed dead components, consolidated documentation and standardised naming.

### Friday, 28 November 2026
**Md. Maruf Rayhan**
- Synchronised the documentation, retired the prototype and introduced the fixed 4K video
  glassmorphism UI with ambient audio.
- Upgraded to Next.js 16.4.6 and refined the glassmorphism styling.

### Saturday, 29 November 2026
**Md. Maruf Rayhan**
- Unified the dark glassmorphism theme and fixed destination spacing and footer padding.
- Implemented the photography marketplace backend and wired it to the UI (WP-26 – WP-28).
- Completed the quality harness: CI workflow and Playwright smoke tests (WP-01).
- Completed the component library gallery with keyboard and focus tests (WP-03).
- Merged the photographers, harness and component-library branches into `dev`, then `dev` into `main`.

### Sunday, 30 November 2026
**Md. Maruf Rayhan**
- Added the generic offering engine, its APIs and the Activities UI (boats, tours, tickets).
- Unified place-first visitor navigation and decluttered Explore and the workspaces.
- Fixed visitor scrolling and background-video autoplay.

---

## Phase 4 — Places, rides, portals and planning (Dec 1 – Dec 5)

### Monday, 1 December 2026
**Md. Maruf Rayhan**
- Completed Phase B (WP-05 – WP-09): places, listings, media, search and nearby.
- Added the ride fare and vehicle-hire marketplace (UI and API).
- Merged the destination-map branch into the rides branch.

**saim1sh**
- Integrated the interactive Bangladesh destination map with district geodata.
- Moved destination and spot navigation into the top navbar.
- Routed each destination to its own page.
- Scoped activities and photography to the selected destination.

### Tuesday, 2 December 2026
**Md. Maruf Rayhan**
- Restructured sunbeds for the destination-map UI and added Trips to the hub navigation.
- Collapsed destination hub navigation below the `xl` breakpoint to keep the navbar on one row.
- Adopted the Solar Bold Duotone rounded icon set and polished the top navbar.
- Implemented role-scoped admin, provider and desk portals, with providers isolated by service type.

### Thursday, 4 December 2026
**Md. Maruf Rayhan**
- Added the clickable vector tour planner and route sharing with rides.

### Friday, 5 December 2026
**Md. Maruf Rayhan**
- Updated the scenic-hero test to assert the new `/planner` link.
- Merged the tour-planner branch into `dev`.

**Sumiya Tasnim**
- Delivered lost and found across the stack on `feat/lost-and-found`: schema and migration, shared
  contracts, a help module with claim rules and an expiry job, private photo handling, pages for
  visitors, desks, providers and admins, and seed data. Pending review and merge into `dev`.

---

## Status at 5 December 2026

- `dev` holds every feature listed in the README; `main` was last synchronised on 29 November.
- Open branch: `feat/lost-and-found` (Sumiya Tasnim).
- Next, in the order of the implementation plan: payments ledger and payouts, complaints, inbox
  and reviews, the AI-assisted virtual guide, and sign-in.
