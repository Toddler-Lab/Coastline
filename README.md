# Coastline

> **Tourism service platform for Bangladesh**
> *Pick a destination and a spot, then find and book everything there: stays, food, sunbeds, rides,
> boats, tours, entry tickets and photographers, with help on the spot.*

[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-blue.svg)](https://www.typescriptlang.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16.4-black.svg)](https://nextjs.org/)
[![NestJS](https://img.shields.io/badge/NestJS-11.2-red.svg)](https://nestjs.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-v4-38bdf8.svg)](https://tailwindcss.com/)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16+-336791.svg)](https://www.postgresql.org/)
[![Prisma](https://img.shields.io/badge/Prisma-6.19-2D3748.svg)](https://www.prisma.io/)
[![Vitest](https://img.shields.io/badge/Vitest-3.2-6E9F18.svg)](https://vitest.dev/)

---

> [!IMPORTANT]
> **Live Deployment:**
> - **Frontend (Vercel):** [https://coastline-bd.vercel.app/](https://coastline-bd.vercel.app/)
> - **Backend API (Render):** NestJS REST API (`/api/v1`)
> - **Database (Neon):** Serverless PostgreSQL 16+
>
> **Active development happens on `dev`.** `main` was last synchronised on 2026-12-08; feature
> work lands on `dev` through short-lived feature branches. The product is described in
> [docs/design.md](docs/design.md); every v2 work package ([docs/implementation-plan.md](docs/implementation-plan.md)
> `WP-01`–`WP-35`) and v3 experience package (`WP-40`–`WP-50`) is complete, including the light-only
> visitor shell, Three.js 3D sunbed beach and 3D dining floor booking scenes, the redesigned flat
> MapLibre tour planner (`/plan`) with planning history, and universal navigation click feedback.
>
> **Payments and affiliation.** Payments use a sandbox gateway: every payment, commission and
> payout is recorded, and no money moves. Coastline is an independent platform that earns a
> commission on bookings; nothing implies government endorsement or official tariffs.

---

## Table of Contents

- [Overview](#overview)
- [Team & Contributions](#team--contributions)
- [Features](#features)
- [Technology Stack](#technology-stack)
- [Prerequisites](#prerequisites)
- [Quick Start Guide](#quick-start-guide)
- [Application URLs & Access Points](#application-urls--access-points)
- [Demo Personas](#demo-personas)
- [Workspace Commands & Scripts](#workspace-commands--scripts)
- [Testing & Quality Assurance](#testing--quality-assurance)
- [REST API Overview](#rest-api-overview)
- [Engineering Invariants](#engineering-invariants)
- [Repository Structure](#repository-structure)
- [Branching & Workflow](#branching--workflow)
- [Documentation Index](#documentation-index)

---

## Overview

Coastline brings every service a tourist needs at a destination into one place. The operator adds
destinations (Cox's Bazar, Sylhet, Rangamati, ...) and their spots (Laboni Beach, Ratargul, Kaptai
Lake, ...) from the admin console. Service providers run their business in a provider portal, spot
staff run a desk, and the platform earns a commission on each booking.

| Workspace | Who | What they do |
|---|---|---|
| Visitor | Tourists | Explore destinations and spot hubs, plan a route, book through one checkout, keep tickets in Trips, hire photographers and rides, get help |
| Provider | Hotels, restaurants, sunbed operators, transport, boats, tours, guides, photographers, ticketed sites | Listings, prices, availability, bookings, check-in, bids, earnings |
| Desk | Spot staff | Ticket scan and check-in, arrivals, spot alerts, lost and found, complaints |
| Admin | Platform operator | Destinations and spots, provider and listing approvals, bookings, users and roles, settings, audit |

---

## Team & Contributions

Coastline is built by a three-person team. The summary below is derived from the commit history of
every branch on the GitHub remote (`origin/main`, `origin/dev`, `origin/feat/sunbed-beach-scenes`) up to
**2026-12-13**. Rebased or cherry-picked copies of the same commit are counted once, and merge
commits are excluded from the counts. A day-by-day account is kept in [JOURNAL.md](JOURNAL.md).

| Member | GitHub | Commits | Active days | Primary ownership |
|---|---|---:|---:|---|
| **Md. Maruf Rayhan** | [@marufrayhan606](https://github.com/marufrayhan606) | 105 | 21 | Project lead and integrator: monorepo foundation, sunbeds, hotels, photographers backend, offerings engine, rides, finance & payouts, inbox/messaging, real sign-in, 5-destination showcase dataset, Three.js 3D sunbed & dining booking scenes, WP-50 tour planner redesign & history, navigation feedback |
| **Sumiya Tasnim** | [@SumiyaTasnim](https://github.com/SumiyaTasnim) | 96 | 11 | Dining vertical, payments port & held checkout/ledger, complaints & lost-and-found, unified reviews, EN/BN i18n, Playwright journeys & a11y, v3 UX audit & light-only 3D design system (`ADR-004`, `WP-40`–`WP-49`), cropped drone-video hero |
| **saim1sh** | [@saim1sh](https://github.com/saim1sh) | 21 | 6 | Early frontend prototype & Cox's Bazar dataset, photographer marketplace UI, Bangladesh destination map, job checkout & discovery/emergency APIs, ride packages & timeout settlement, Bangla forms, generated beach scenes & sunbed chair details |

### Md. Maruf Rayhan — [@marufrayhan606](https://github.com/marufrayhan606)

- **Foundation (Oct 20 – Nov 10):** initialised the repository and documentation set; set up the pnpm
  workspace, shared tsconfig packages, `api-contracts` and the Prisma/PostgreSQL layer with
  migrations and seeds; built the NestJS runtime (Prisma service, auth guards, audit, health checks)
  and the Next.js app shell.
- **Sunbed booking:** beach-point catalogue, occupancy grid, interactive 2D Cox's Bazar map with
  shoreline-accurate beach points, the sunbed booking engine and orders API.
- **Hotels (Nov 11):** hotels, room types, numbered rooms and nightly inventory; room assignment,
  availability and booking endpoints; hotel discovery, property page and booking modal.
- **Visual direction (Nov 21 – Nov 30):** immersive drone landing, spot hubs and shared language;
  4K video glassmorphism UI with ambient audio; unified dark theme; Next.js 16.4.6 upgrade and
  Turbopack configuration; place-first visitor navigation; repository clean-up and naming.
- **Marketplaces and engines:** photography marketplace backend wired to the UI (WP-26 – WP-28);
  generic offering engine powering activities, boats, tours and tickets; ride fare and vehicle-hire
  marketplace with sealed bids.
- **Platform phases:** quality harness with CI and Playwright smoke tests (WP-01); component library
  gallery with keyboard/focus tests (WP-03); places, listings, media, search and nearby (WP-05 – WP-09).
- **Operations (Dec 2):** role-scoped admin, provider and desk portals with provider isolation by
  service type and `OWNER`/`STAFF` membership; Solar duotone icon set and navbar polish.
- **Tour planner (Dec 4 – Dec 5):** clickable vector tour planner with shareable routes attached to
  ride jobs.
- **Finance, messaging, offerings & sign-in (Dec 6 – Dec 8):** payouts lifecycle and admin
  payments/CSV export (WP-19); inbox, messaging and in-app notifications (WP-24); offerings jobs and
  shared checkout (WP-14, WP-15); Nautix virtual guide; real sign-in, sign-up and unique usernames
  (WP-35); Vercel monorepo config (`apps/web/vercel.json`) and `API_INTERNAL_URL` normalisation.
- **Showcase data, 3D booking scenes & Tour Planner refresh (Dec 9 – Dec 13):** 5-destination real
  Bangladesh showcase dataset and clean-wipe loader; interactive Bangladesh destination map; dining
  table food orders and menu CRUD; 1440px desktop wide layout and mobile card polish; Three.js 3D
  sunbed beach booking scene and 3D dining floor table reservation workspace; WP-50 Tour Planner
  redesign (flat MapLibre map, bookable Coastline listings, timeline–map sync, Bangla parity,
  planning history and confirmed plan hub); full navigation and click-feedback overhaul (`NavLink`,
  `useNavigate`, synchronous `loading.tsx` skeletons, living `ProgressLine`); and destination photo
  spots showcase.
- **Integration:** merged the photographers, harness, component-library, destination-map,
  tour-planner, 3D sunbed and 3D dining branches into `dev`, and `dev` into `main`.

### Sumiya Tasnim — [@SumiyaTasnim](https://github.com/SumiyaTasnim)

- **Hotel reliability (Nov 11):** fixed hotel cancellation, check-in, overbooking races and input
  validation.
- **Dining vertical (Nov 11):** delivered in four parallel streams and merged together — venues,
  menus and tables foundation; public catalogue and discovery pages; hourly table reservations;
  food delivery to a booked sunbed with a kitchen board; dining administration and operations desk;
  cross-stream journey tests and documentation.
- **Developer experience (Nov 13):** one-command Docker PostgreSQL setup (`pnpm db:up`) and a
  time-rule override for testing sunbed food orders.
- **API hardening (Nov 14):** payment-provider port with the `SANDBOX` adapter (WP-07),
  `Idempotency-Key` on booking-creating endpoints (WP-08), beach-point photos and lost-bed conflict
  details (WP-09), plain user-facing error messages and release guards (WP-10).
- **v2 redesign (Nov 17 – Nov 18):** wrote the v2 plan for a multi-destination service platform,
  rebuilt the web UI on it, and added destinations, spots, alerts and emergency contacts (WP-05),
  provider and desk workspaces with real scopes, checkout quotes and saved items; authored the
  drone-landing visual direction and prototype.
- **Lost and found (Dec 5):** end-to-end lost-and-found flows for visitors, desks, providers and
  admins — schema, contracts, help module with claim verification and expiry job, private photo
  handling and seed data (merged into `dev` on Dec 5).
- **Checkout, help, reviews, i18n & release quality (Dec 5 – Dec 8):** held checkout with `SANDBOX`
  gateway, commission rules and double-entry ledger (WP-10); complaints and desk queue (WP-22,
  WP-23); unified review system with provider replies and admin moderation (WP-25); Bangla and
  English localization across visitor surfaces (WP-29, WP-20); full Playwright journey coverage, axe
  accessibility, responsive and performance sign-off (WP-30); WP-31 legacy cleanup.
- **v3 light-only 3D experience (Dec 10 – Dec 13):** UX audit and owner interview; authored `ADR-004`,
  `apps/web/DESIGN.md` and `docs/design.md` v3 (WP-40); built light-only tokens and self-hosted fonts
  (WP-41), motion/feedback kit (WP-42), one visitor shell (WP-43), consolidated routes and redirects
  (WP-44), Saved removal (WP-45), 3D maps and planner (WP-46), destination/spot hubs and
  deterministic card-to-hero morph (WP-47), regrouped features with Nautix on `/plan` and Trips
  Requests (WP-48), and role portals on the v3 shell (WP-49); added the cropped drone-video home
  hero (`CroppedVideo`, ADR-004 amendment) and Explore destination district fixes.
- **Integration:** merged the four dining streams into the shared dining branch.

### saim1sh — [@saim1sh](https://github.com/saim1sh)

- **Early prototype (Nov 10):** set up a React + Vite frontend prototype (`frontend/`) and
  collected a Cox's Bazar reference dataset (`coxs_bazar_data/`: packages, transport, travel tips);
  both are kept on `main` only.
- **Landing and marketplace UI (Nov 25):** made the landing navbar responsive; built the
  photographer marketplace preview with activity and photographer notes; kept filled actions legible
  across themes; local setup fixes.
- **Destination map (Dec 1):** integrated the interactive Bangladesh destination map (district
  geodata), moved destination and spot navigation into the top navbar, routed destinations to
  separate pages, and scoped activities and photography to the selected destination.
- **Checkout, discovery, rides & Bangla polish (Dec 7 – Dec 9):** finished WP-10/11 job deposits and
  refund ledger posting; API-driven discovery with filtered list-map views and nearby emergency
  facilities; desk-hours complaint acknowledgement targets; provider-vertical and desk booking
  boundaries; scenic role-token refactor; server-priced ride packages with timeout settlement;
  shared planner route verification and 30-day retention; Bangla pre-checkout forms and filters;
  review rating preservation on reseed; and generated beach scenes with sunbed chair details
  (`feat/sunbed-beach-scenes`).

> Commit counts measure activity, not effort or value: a single commit may be a one-line fix or a
> full vertical. Read them together with the ownership notes above.

---

## Features

What runs on `dev` today:

1. **Multi-destination discovery and hubs** (`/`, `/destinations`, `/d/[destination]`,
   `/d/[destination]/s/[spot]`): light-only v3 UI (ADR-004), cropped drone-video hero and
   interactive Bangladesh map on `/`, photo spots showcase on `/d/[destination]`, spot hubs with
   alerts and emergency contacts, deterministic card-to-hero morph, and search (`/search?type=`).
   Cox's Bazar, Sylhet, Rangamati, Bandarban and Sundarbans are seeded with real-world showcase
   data. English primary, full Bangla secondary.
2. **3D Sunbeds** (`/d/[destination]/sunbeds`): interactive Three.js 3D beach booking scene (with
   accessible bed-list fallback) over Cox's Bazar beach points with 1–4 hour slots and row/slot
   locking against double booking.
3. **Stays and 3D dining** (`/d/[destination]/stays`, `/d/[destination]/dining`, `/l/...`):
   room-night inventory locking; interactive Three.js 3D dining floor table reservation workspace
   (with seat-grouped list fallback); table food ordering and menu CRUD; and food delivered to an
   active booked sunbed (`Placed → Preparing → Ready → Delivered`).
4. **Activities** (`/d/[destination]/activities`, `/search?type=ACTIVITY`): generic offering engine
   for boats, tours, rides and entry tickets with schedules and slots.
5. **Photographers** (`/d/[destination]/photographers`): Discover and Request bids tabs, profiles
   and packages, sealed bids and counters, job delivery and settlement on `/trips/[jobRef]`.
6. **Get around (Rides)** (`/d/[destination]/rides`; `/rides` redirects there): Fixed fares and
   Request a ride tabs with sealed bids, counters, fixed-price packages, trip jobs and
   deposit/balance checkout, with request and offer expiry.
7. **Tour planner** (`/plan`; `/planner` redirects there; `/routes/[shareCode]`): redesigned flat
   MapLibre map with category-filtered pins, bookable Coastline listings with one-click Book links,
   starter routes, progressive route drawing, timeline–map sync, route persistence and planning
   history, and road routing/stops from OpenStreetMap services (OSRM, Overpass, Nominatim) with
   fixture fallback; shareable routes attachable to ride requests and jobs. Set
   `TOUR_PLANNER_PROVIDER_MODE=fixture` to run offline.
8. **Checkout and Trips** (`/checkout/[draft]`, `/trips`): server-verified quotes, 10-minute held
   bookings paid on the sandbox gateway (`BKASH`, `NAGAD`, `CARD` via `SANDBOX`), commission and a
   balanced append-only ledger, refunds by reversal, Requests tab with bid counts, photo-job
   settlement on `/trips/[jobRef]`, and HMAC-signed QR tickets with an offline cache.
9. **Role-scoped portals** (`/provider`, `/desk`, `/admin`, `/become-a-provider`): provider
   workspaces isolated by `ProviderServiceType` and `OWNER`/`STAFF`; destination-scoped desk with
   lookup, arrivals, check-in and alerts; admin console with approvals, listing-revision diffs,
   bookings, users and roles, settings and an append-only audit log.
10. **Lost and found** (`/help/lost-found`, `/desk/lost-found`, `/provider/lost-found`,
    `/admin/lost-found`): public board without private details, claims checked against hashed
    verification answers with a three-attempt lock, desk handover, expiry and disposal, private
    photos served only to desk staff and admin.
11. **Complaints and help** (`/help`, `/help/complaints`, `/help/emergency`, `/desk/complaints`,
    `/admin/complaints`): complaints against any booking with private photos, desk queue with
    acknowledgement targets and escalation; emergency numbers and operator-classified facilities
    (no dispatch, not an official notice).
12. **Finance** (`/admin/payments`, `/admin/payouts`, `/provider/earnings`): refunds, payouts with
    approval and mark-paid ledger postings, finance summary and CSV export; every view shows each
    payment's provider field.
13. **Engagement** (`/inbox`, `/provider/inbox`, `/provider/reviews`, `/admin/reviews`): text-only
    conversations, in-app notifications, one review per booking for every booking type with
    provider reply and admin hide/restore.
14. **Nautix virtual guide** (a panel on the planner, `/plan?panel=guide`; `/guide` redirects there): grounded guide chat with a deterministic fallback when the
    AI model is disabled or unavailable.
15. **Sign-in** (`/sign-in`, `/sign-up`): username or email plus password with server sessions and
    CSRF protection.

---

## Technology Stack

| Layer | Technology | Role |
|---|---|---|
| Frontend | Next.js 16.4 (App Router), React 19, Tailwind CSS v4, Radix primitives | Light-only visitor site, universal navigation feedback, and operational portals |
| 3D & Mapping | Three.js, MapLibre GL | Interactive 3D sunbed beach & 3D dining floor booking scenes, Bangladesh destination map, flat tour planner map |
| Backend | NestJS 11.2 on Express, Node.js 22–24 | Business rules, authorisation, state transitions, OpenAPI |
| Database | PostgreSQL 16+, Prisma 6.19 | Transactions, inventory locks, audit and ledger tables |
| Contracts | TypeScript 5.9 (`packages/api-contracts`) | Shared request/response types |
| Testing | Vitest 3.2, Supertest, Playwright | Unit, API, integration and browser journeys |
| Tooling | pnpm workspaces, Docker Compose, GitHub Actions | Monorepo, local database, CI |
| Deployment | Vercel (web), Render (API), Neon (PostgreSQL 16+) | Production web (`https://coastline-bd.vercel.app/`), API, and serverless database |

The browser never connects to PostgreSQL; the API owns business rules, authorisation and state
transitions.

---

## Prerequisites

Before running the application, ensure you have the following installed:
- **Node.js**: `v24.11.1` for this project (see `.nvmrc`; Node 22–24 is supported)
- **pnpm**: `v9.0.0` or higher (`corepack enable pnpm` or `npm i -g pnpm`)
- **Docker & Docker Compose**: (Recommended for running PostgreSQL locally) or an existing PostgreSQL 16+ instance.

---

## Quick Start Guide

### 1. Clone & Install Dependencies

```bash
git clone https://github.com/Toddler-Lab/Coastline.git
cd Coastline
nvm use  # reads .nvmrc; run nvm install first if the version is not installed

# Install all workspace dependencies
pnpm install
```

If you use `nvm`, run `nvm use` from the repository root before `pnpm dev` too. This selects
the version in `.nvmrc` for the current shell only; your global Node default stays as-is.
The API uses port 3001 and the web dev script uses port 3000 even when your shell exports `PORT=3001`.

### 2. Configure Environment Variables

Create your local `.env` file by copying the example:

```bash
cp .env.example .env
```

The default values in `.env.example` work out of the box for local development:
```env
NODE_ENV=development
APP_ENV=local
PORT=3001
WEB_ORIGIN=http://localhost:3000
API_INTERNAL_URL=http://127.0.0.1:3001
CORS_ORIGINS=http://localhost:3000
DEMO_AUTH_ENABLED=true
DATABASE_URL=postgresql://coastline_app:dev_0bac4f806eae423aa5869ebf7c2f2c927f08cb5d@127.0.0.1:5432/coastline_dev?schema=public
TEST_DATABASE_URL=postgresql://coastline_app:dev_0bac4f806eae423aa5869ebf7c2f2c927f08cb5d@127.0.0.1:5432/coastline_test?schema=public
```

### 3. Start PostgreSQL Database (Docker)

The project database runs in Docker, so everyone gets the same PostgreSQL 16 setup. Docker Desktop
must be running. One command starts it and makes sure both databases exist (`coastline_dev` and
`coastline_test`):

```bash
pnpm db:up
```

> **Port 5432 already in use?** A native PostgreSQL install often uses 5432. Add
> `POSTGRES_PORT=5433` to your `.env` and use `5433` in `DATABASE_URL` and `TEST_DATABASE_URL`;
> `pnpm db:up` publishes the container on that port. Do not stop or change your native PostgreSQL.

Other database commands: `pnpm db:down` stops the container (data is kept in a Docker volume),
`pnpm db:setup` starts it, applies migrations and seeds demo data in one go.

> **After every `git pull`:** run `pnpm install` and `pnpm db:migrate`. New migrations and
> dependencies are the usual reason a fresh pull does not start. Also compare your `.env` with
> `.env.example`: new settings are added there, and `.env` is not committed.

### 4. Run Migrations & Seed Data

Apply the Prisma migrations and seed the demo data (destinations, spots, beach points, stays, dining, offerings, photographers, rides, portal accounts and sample bookings):

```bash
# Apply schema migrations
pnpm db:migrate

# Seed destinations, listings, personas and demo bookings
pnpm db:seed
```

### 5. Run the Application

Start both the backend API and frontend web application concurrently:

```bash
pnpm dev
```

Or run them in separate terminals if preferred:
```bash
# Terminal 1: Backend API (port 3001)
pnpm dev:api

# Terminal 2: Frontend Web (port 3000)
pnpm dev:web
```

---

## Application URLs & Access Points

- **Live Production (Vercel + Render + Neon):** [https://coastline-bd.vercel.app/](https://coastline-bd.vercel.app/)

Once started locally, the following services are available:

| Service | URL | Description |
|---|---|---|
| **Explore** | [http://localhost:3000](http://localhost:3000) | Cropped drone-video hero, interactive Bangladesh map, spots rail, service overview, help |
| **Discovery & search** | `/destinations`, `/search?type=` | Destination directory and cross-destination service search (`STAY`, `FOOD`, `SUNBED`, `ACTIVITY`, `PHOTOGRAPHER`, `RIDE`) |
| **Destination & spots** | [/d/coxs-bazar](http://localhost:3000/d/coxs-bazar) | Destination hub with photo spots showcase; spot hubs at `/d/coxs-bazar/s/<spot>` |
| **3D Sunbed picker** | [/d/coxs-bazar/sunbeds](http://localhost:3000/d/coxs-bazar/sunbeds) | Beach chips, time controls, Three.js 3D beach scene, accessible bed list |
| **Rides & tour planner** | `/d/coxs-bazar/rides`, [/plan](http://localhost:3000/plan) | Ride requests and sealed bids; flat MapLibre route planner with bookable listings, history, and `/routes/<code>` share links |
| **Listing & booking** | `/l/<listing>`, `/l/<listing>/book` | Stays, 3D dining floor tables, table food orders, sunbed delivery, then `/checkout/<draft>` |
| **Trips & Account** | [/trips](http://localhost:3000/trips), [/account](http://localhost:3000/account) | Bookings with QR tickets, receipts, Requests tab, photo-job settlement (`/trips/<jobRef>`), reviews, account settings |
| **Sign-in** | [/sign-in](http://localhost:3000/sign-in), `/sign-up` | Username or email plus password |
| **Help & inbox** | `/help`, `/help/complaints`, `/help/lost-found`, `/help/emergency`, `/inbox` | Complaints, lost and found, emergency numbers, messages and notifications |
| **Virtual guide** | `/plan?panel=guide` (`/guide` redirects) | Nautix guide chat panel docked on the planner |
| **Provider portal** | [/provider](http://localhost:3000/provider) | Vertical-scoped Today KPIs, bookings, listings & inventory, calendar, kitchen, rides & studio, inbox, reviews, earnings |
| **Provider onboarding** | [/become-a-provider](http://localhost:3000/become-a-provider) | Tourist-to-provider application flow with service type selection |
| **Desk** | [/desk](http://localhost:3000/desk) | Scan or type a reference (`BK`/`HTL`/`RS`/`ACT`/`PJ`), check in, arrivals, spot alerts, complaints, lost and found (desk-scoped) |
| **Admin console** | [/admin](http://localhost:3000/admin) | Overview, destinations/spots CRUD, provider & listing diff approvals, bookings, payments, payouts, complaints, reviews, lost and found, alerts, users, settings, audit |
| **REST API Base** | [http://localhost:3001/api/v1](http://localhost:3001/api/v1) | Backend REST API endpoints |
| **Swagger / OpenAPI** | [http://localhost:3001/api/docs](http://localhost:3001/api/docs) | Interactive API documentation and test harness |
| **API Health Checks** | [http://localhost:3001/api/v1/health/live](http://localhost:3001/api/v1/health/live) | Kubernetes/Docker liveness & readiness probes |

Legacy routes (`/hotels`, `/food`, `/bookings`, `/rides`, `/login`, `/help/report`, `/desk/reports`, `/admin/dining`, `/admin/points`, ...) redirect permanently to their v2 equivalents in `apps/web/next.config.ts`.

---

## Demo Personas

Sign in at `/sign-in` with a seeded username or email and the shared demo password
`Coastline123!` (demo data only). While `DEMO_AUTH_ENABLED=true` (local and staging; refused in
production) the account switcher can also pick a seeded account without signing in.

1. **Rafiq Hasan, Nusrat Jahan, Tanvir Ahmed (`TOURIST`)** (`rafiq@coastline.demo`, `nusrat@coastline.demo`, `tanvir@coastline.demo`):
   - Domestic tourist personas for testing bookings, concurrency, Trips QR tickets, and saved items.
2. **Single-Vertical Service Providers (`PROVIDER`)**:
   - **Karim Uddin (`OWNER`) & Shila Akter (`STAFF`)** (`karim@coastline.demo`, `shila@coastline.demo`): **Sea Breeze Dining** (`DINING` only — `SUG-SEAFOOD`, `KOL-KITKOT`) for testing `/provider` dining bookings, kitchen board, venue/menu edits, and `OWNER` vs `STAFF` locks.
   - **Nadia Resort Manager (`OWNER`)** (`nadia.stay@coastline.demo`): **Sayeman Beach Resort** (`STAY` only — rooms & stay bookings).
   - **Kamal Beach Ops (`OWNER`)** (`kamal.sunbed@coastline.demo`): **Kolatoli Sunbed Operations** (`SUNBED` only — beach point & sunbeds).
   - **Rafiq Rides (`OWNER`)** (`rafiq.rides@coastline.demo`): **Marine Drive Riders Co.** (`RIDE` only — ride requests, sealed bids, trips).
   - **Tarek Adventures (`OWNER`)** (`tarek@coastline.demo`): **Bay Sky Sports Cox's & Boat Guilds** (`ACTIVITY`, `BOAT`, `TOUR` — offerings & slot calendar).
   - **Farhana Tea Resort (`APPLIED`)** (`farhana@coastline.demo`): Pending provider application awaiting `/admin/providers` approval.
3. **Rana Desk (`DESK`)** (`rana@coastline.demo`):
   - Desk staff assigned to Cox's Bazar for testing `/desk` QR/reference lookup, arrivals, and check-ins.
4. **Coastline Admin (`ADMIN`)** (`admin@coastline.demo`):
   - Platform operator with access to `/admin`, `/desk`, and `/provider`.

---

## Workspace Commands & Scripts

Run these from the repository root:

| Command | Description |
|---|---|
| `pnpm dev` | Starts API and Web development servers in parallel |
| `pnpm dev:api` | Starts only the NestJS API server on port 3001 with hot reload |
| `pnpm dev:web` | Starts only the Next.js Web server on port 3000 |
| `pnpm build` | Compiles all packages and applications for production |
| `pnpm typecheck` | Runs `tsc --noEmit` across all workspace projects |
| `pnpm test` | Runs the full Vitest unit and integration test suite |
| `pnpm test:e2e` | Runs the Playwright browser journeys |
| `pnpm format` | Formats all files across the repository with Prettier |
| `pnpm format:check`| Checks formatting compliance across all files |
| `pnpm db:up` | Starts the Docker PostgreSQL and creates the dev and test databases |
| `pnpm db:down` | Stops the Docker PostgreSQL (data is kept) |
| `pnpm db:setup` | `db:up` + migrations + seed in one command |
| `pnpm db:generate` | Generates the Prisma Client |
| `pnpm db:validate` | Validates the Prisma schema |
| `pnpm db:migrate` | Runs database migrations (`prisma migrate deploy`) |
| `pnpm db:migrate:dev` | Creates/applies a development migration (`prisma migrate dev`) |
| `pnpm db:seed` | Populates destinations, spots, listings (sunbeds, stays, dining, offerings, ride packages), photographers, personas and demo bookings |
| `pnpm db:reset` | Resets the database and reapplies seeds from scratch |

---

## Testing & Quality Assurance

```bash
pnpm test            # all unit, API and integration tests
pnpm test:e2e        # Playwright browser journeys
pnpm typecheck       # tsc --noEmit across all workspaces
pnpm format:check    # Prettier compliance
```

CI ([.github/workflows/ci.yml](.github/workflows/ci.yml)) runs format check, typecheck, Prisma
schema validation, database migration and seed, the test suite, a full build and Playwright
end-to-end tests. Testing strategy is described in [docs/testing.md](docs/testing.md).

---

## REST API Overview

The API is served under `/api/v1` and documented with OpenAPI at
[http://localhost:3001/api/docs](http://localhost:3001/api/docs). The full reference is
[docs/api.md](docs/api.md).

| Area | Module(s) | Examples |
|---|---|---|
| Places & discovery | `places`, `catalogue`, `search`, `listings`, `media` | `GET /destinations`, `GET /beach-points`, `GET /search`, `GET /nearby` |
| Bookings & checkout | `checkout`, `bookings`, `hotels`, `dining`, `offerings` | `POST /checkout`, `POST /checkout/{ref}/pay`, `POST /payments/sandbox/{externalRef}/approve`, `GET /orders/{ref}` |
| Marketplaces | `photographers`, `rides` | `POST /rides/requests`, `POST /rides/requests/:ref/bids`, `POST /rides/bids/:bidId/accept` |
| Tour planner | `tour-planner` | `GET /tour-planner/catalog`, `GET /tour-planner/presets`, `GET /tour-planner/geocode`, `POST /tour-planner/route`, `GET/POST /tour-planner/routes`, `GET/PATCH/DELETE /tour-planner/routes/:shareCode` |
| Checkout & payments | `checkout`, `payments` | `POST /checkout/quote`, `GET /payments/methods`, `POST /checkout`, `POST /checkout/{ref}/pay` |
| Finance | `finance`, `payments` | `GET /admin/payments`, `POST /admin/payouts`, `GET /admin/finance/summary`, `GET /provider/earnings` |
| Help | `help` | `POST /complaints`, `GET /desk/complaints`, `GET /lost-found`, `POST /lost-found/{ref}/claims` |
| Engagement | `messaging`, `reviews` | `GET /inbox`, `POST /inbox/{id}/messages`, `POST /reviews`, `GET /listings/{id}/reviews` |
| Virtual guide | `virtual-guide` | `POST /virtual-guide/chat` |
| Workspaces | `workspaces`, `audit` | `/provider/*`, `/desk/*`, `/admin/*` |
| Identity & health | `auth`, `identity` | `POST /auth/login`, `GET /auth/me`, `GET /session`, `GET /demo/users`, `GET /health/live`, `GET /health/ready` |

---

## Engineering Invariants

Codified in [AGENTS.md](AGENTS.md):

- **Money** is stored as integer minor units with an ISO currency (`BDT 50.00` = `5000`).
- **Time** is stored in UTC and presented in `Asia/Dhaka`.
- **Inventory** is protected by database transactions, locks and constraints; conflicting bookings
  return `409 Conflict`. Bookings snapshot names, prices, commission and cancellation policy.
- **Audit and ledger rows** are append-only; corrections are made by reversal. Places, providers and
  listings are hidden, never deleted.
- **Payments** go through the payment-provider port; the only adapter is `SANDBOX`. Card numbers,
  CVVs, wallet PINs and one-time codes are never rendered or accepted.
- **Privacy:** sealed bids; lost-and-found private details and photos are visible only to the
  item's desk staff and admin; uploads are re-encoded and stripped of metadata.
- **Migrations** are checked in and never rewritten once applied.

---

## Repository Structure

```text
.
├── apps/
│   ├── web/                 # Next.js app: (visitor), provider, desk, admin route groups
│   └── api/                 # NestJS API: common/, config/, health/, modules/
├── packages/
│   ├── api-contracts/       # Shared DTOs, enums and types
│   ├── db/                  # Prisma schema, migrations and seeds
│   └── tsconfig/            # Shared TypeScript configurations
├── infra/compose.yaml       # Docker Compose PostgreSQL
├── scripts/                 # Tooling (e.g. db-up.mjs)
├── docs/                    # PRD, design, architecture, data model, API, workflows, ADRs
├── .github/workflows/       # CI pipeline
├── AGENTS.md                # Engineering rules and domain invariants
├── JOURNAL.md               # Day-by-day development journal
└── README.md
```

API modules: `audit`, `auth`, `bookings`, `catalogue`, `checkout`, `dining`, `finance`, `help`
(complaints, lost and found), `hotels`, `identity`, `listings`, `media`, `messaging`, `offerings`,
`payments`, `photographers`, `places`, `reviews`, `rides`, `search`, `tour-planner`,
`virtual-guide`, `workspaces`.

---

## Branching & Workflow

| Branch | Purpose |
|---|---|
| `main` | Stable snapshot; last synchronised from `dev` on 2026-12-08 |
| `dev` | Integration branch; all current features |
| `feat/*` | One feature per branch, merged into `dev` after review |

Commit messages follow [Conventional Commits](https://www.conventionalcommits.org/) with a scope,
for example `feat(rides): ...`, `fix(web): ...`, `docs: ...`. Work packages from the implementation
plan are referenced as `WP-nn`.

---

## Documentation Index

| Work area | Read |
|---|---|
| Any change | [AGENTS.md](AGENTS.md), then your work package in [docs/implementation-plan.md](docs/implementation-plan.md) |
| Product scope and services | [docs/PRD.md](docs/PRD.md) |
| UI, layout, navigation, pages, motion | [docs/design.md](docs/design.md) (v3), [docs/build-checklist-wp41-44.md](docs/build-checklist-wp41-44.md) (build steps), [apps/web/DESIGN.md](apps/web/DESIGN.md) (token summary; full record `apps/web/.impeccable/design-full.md`), [apps/web/PRODUCT.md](apps/web/PRODUCT.md) (product facts), [docs/ux-overhaul-plan.md](docs/ux-overhaul-plan.md); history: [docs/design-drone-landing.md](docs/design-drone-landing.md) (superseded) |
| Database and migrations | [docs/data-model.md](docs/data-model.md) |
| Endpoints | [docs/api.md](docs/api.md) |
| Booking, photographers, payments, lost and found, complaints | [docs/workflows.md](docs/workflows.md) |
| Photographers and rides marketplaces | [docs/photographers.md](docs/photographers.md), [docs/rides.md](docs/rides.md) |
| Roles, scopes, uploads, privacy | [docs/security.md](docs/security.md) |
| Modules and structure | [docs/architecture.md](docs/architecture.md), [ADR-001](docs/ADR-001-stack.md), [ADR-002](docs/ADR-002-multi-destination-platform.md), [ADR-003](docs/ADR-003-immersive-visual-direction.md) (superseded), [ADR-004](docs/ADR-004-light-modern-3d-direction.md) |
| Tests | [docs/testing.md](docs/testing.md) |
| Configuration and deployment | [docs/operations.md](docs/operations.md) |
| Milestones | [docs/delivery-plan.md](docs/delivery-plan.md) |
| Project history | [JOURNAL.md](JOURNAL.md) |

---

## License

All rights reserved.
