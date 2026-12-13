# System Architecture

**Style:** TypeScript modular monolith · **Status:** as built on `dev` (2026-12-13), deployed on Vercel (web), Render (API) and Neon (PostgreSQL 16+)

## 1. Context

Browsers use the Next.js web app, which calls the NestJS REST API. The API owns business rules,
authorization and state transitions. PostgreSQL is the source of truth; the browser never reaches
it. Images go to object storage through the API. External dependencies are behind ports with a
local adapter so the system runs fully offline in development:

| Port | Adapter today | Later |
|---|---|---|
| Payments | `SANDBOX` gateway (approve or decline, no money) | Live gateway after a reviewed decision |
| File storage | Local disk (`MEDIA_STORAGE_DIR`, default `uploads/`), images re-encoded with `sharp` | S3-compatible storage |
| Notifications | In-app inbox (`notifications` table) | SMS and email |
| Weather | None (alerts are entered by staff) | A weather data provider |
| Maps | MapLibre with open tiles | Licensed tiles if needed |
| Route geometry | `OsrmRouteProvider` in `hybrid` mode with a configured OSRM URL, otherwise a straight-line fixture; `.env.example` and tests use `fixture` | Self-hosted or contracted routing |
| General places | Coastline places + fixtures; `OverpassPlaceDiscoveryProvider` (OSM) only in `hybrid` mode with a configured URL. Place search is local only (Coastline places and fixtures) | A licensed places provider or maintained OSM-derived pipeline |
| Guide model | `GeminiChatProvider` behind the `virtual-guide` module when `GEMINI_API_KEY` is set, with rate and daily budget limits; a deterministic grounded fallback otherwise | Another reviewed model provider |

## 2. Technology

- **Web:** Next.js App Router, React, TypeScript, Tailwind CSS v4 with light-only role tokens,
  native `<dialog>` for sheets/dialogs, Three.js for 3D sunbed/dining booking scenes, MapLibre GL 6
  for destination & tour planner maps, SWR for client data. Deployed on Vercel
  (`https://coastline-bd.vercel.app/`).
- **API:** Node.js 22–24, NestJS on Express, `class-validator` DTOs, `@nestjs/swagger` OpenAPI.
- **Data:** PostgreSQL 16+, Prisma for schema, migrations and ordinary queries; reviewed SQL for
  `SELECT ... FOR UPDATE` and ledger checks.
- **Images:** `sharp` for validation, resizing and stripping metadata.
- **Jobs:** in-process schedulers for checkout hold expiry, offering slot generation, complaint
  close, lost-and-found expiry, ride request/offer expiry and shared-route expiry; each job is
  idempotent and works in small batches. Photographer quote and job timeouts run from an admin
  sweep endpoint.
- **Monorepo:** pnpm workspaces; Docker Compose PostgreSQL in `infra/compose.yaml`.
- **Tests:** Vitest (unit, API, PostgreSQL integration) and Playwright (browser journeys).

See [ADR-001-stack.md](ADR-001-stack.md) and [ADR-002-multi-destination-platform.md](ADR-002-multi-destination-platform.md).

## 3. API modules

```text
apps/api/src/
  common/            auth guards (session, roles, provider scope, desk scope), errors, http,
                     prisma, time, idempotency, testing helpers
  config/            environment validation
  modules/
    auth/            username/email + password sign-in, sessions, CSRF, rate limits
    identity/        users, session lookup, seeded-account switch (local/staging only)
    places/          destinations, spots, alerts, emergency contacts
    catalogue/       beach points and sunbeds
    bookings/        sunbed orders + trips aggregation across engines
    hotels/          stay engine
    dining/          dining engine (venues, reservations, food orders)
    offerings/       generic engine for activities, boats, tours and tickets (schedules, slots)
    listings/        listings, revisions, public provider profiles
    search/          search and nearby
    media/           uploads and serving
    checkout/        held checkout, quotes, sandbox gateway, expiry job
    payments/        payment-provider port (`SANDBOX`), payment accounting
    finance/         commission rules, ledger, payouts, finance reports
    photographers/   profiles, packages, quote requests, sealed bids, counters, jobs
    rides/           fare and vehicle-hire marketplace, packages, expiry job
    tour-planner/    presets, catalogue, routing/place/geocoding adapters, shared routes
    virtual-guide/   Nautix guide chat (Gemini provider or deterministic fallback)
    help/            complaints, lost and found, claims, their jobs
    messaging/       conversations, messages, notifications
    reviews/         reviews, provider replies, moderation
    workspaces/      provider, desk and admin portals, provider applications and approvals
    audit/
  health/
```

Each module owns its tables and invariants. Cross-module calls go through exported services, for
example `checkout` asks each engine to confirm or release a booking through a small
`BookableEngine` interface (`price`, `confirm`, `release`, `refundable`). Modules never write
another module's tables directly. No microservices, broker or Kubernetes. Rides and photographers
are separate modules rather than one shared `quotes` module.

## 4. Web app structure

```text
apps/web/src/
  app/
    (visitor)/        v3 routes (design.md §6): Explore, /destinations, /search, /d/[d] and its
                      sections and service lists, /d/[d]/s/[s], /l/[listing], /plan, /routes/[shareCode],
                      /become-a-provider, checkout/[draft], trips, inbox, account, help,
                      (retired v2 paths redirect from next.config.ts)
                      sign-in, sign-up
    provider/         provider workspace
    desk/             desk workspace
    admin/            admin console
    dev/components    component gallery (local only)
  components/
    ui/               foundations (button, chip, sheet, dialog, tabs, field, icons, ...)
    patterns/         bars, cards, search, help, order summary, ticket, alerts, session, ...
    landing/          scenic hero, video backdrop, destination and spot hubs, fly transition
    flows/            sunbed, stay, table, food-order, checkout flows
    workspace/        provider, desk and admin shared workspace UI
    activities/ auth/ complaints/ guide/ lost-found/ map/ motion/ photographers/ planner/
    reviews/ rides/ trips/ dev/   feature folders
  lib/                api client, session, places, checkout, format, i18n, services, motion (lite detection), imagery
```

Server components fetch public data; client components handle interaction. Each workspace has its
own layout and navigation. Old routes redirect (see [design.md](design.md) section 6.3).

## 5. Key runtime decisions

- REST under `/api/v1`; UUIDs internally; separate non-secret public references for anything a
  person reads aloud (`CXB-SB-4821`).
- UTC storage, Asia/Dhaka presentation and business rules (opening hours, cut-offs).
- Transactions for every booking, payment, refund, payout and ledger posting.
- Public catalogue responses may be cached briefly; anything personal or money-related is not.
- Tour planning has explicit ports in `tour-planner.ports.ts`: `RouteProvider` (OSRM),
  `PlaceDiscoveryProvider` (Coastline places + Overpass + fixtures) and `GeocodingProvider`
  (Coastline places + fixtures; autocomplete never calls Nominatim). Adapters are injected into
  the NestJS module; the browser never calls a provider. `TOUR_PLANNER_PROVIDER_MODE=fixture`
  (in `.env.example` and tests) keeps everything local; `hybrid` calls the configured OSRM and
  Overpass URLs. Each adapter has a timeout and an in-memory cache, and falls back to fixture or
  Coastline data with a limitation message.
- Only explicitly shared routes are persisted (`tour_routes`, 30-day retention, geometry
  recomputed by the server); computed routes and unshared plans are not. Computed routes report
  distance and duration only from routing output. Controls and the operational requirements for
  external providers are in [security.md](security.md) section 10.
- The Nautix guide (`virtual-guide`) is separate from the planner; no route or location text from
  the planner is sent to the model.
- Health: `/health/live` (process) and `/health/ready` (database and storage).

## 6. Trade-offs

A modular monolith keeps a small team fast while module boundaries keep features separable. A
generic offering engine avoids writing one engine per new service; the three existing engines stay
because they are tested and have special rules (bed map, nights, menus). A common `Trips`
aggregation gives the visitor one timeline without merging the engines' tables.
