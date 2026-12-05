# System Architecture

**Style:** TypeScript modular monolith · **Status:** v2 target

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
| Route geometry | `OsrmRouteProvider` (public OSRM by default) with a straight-line fixture fallback; `fixture` mode in tests | Self-hosted or contracted routing |
| General places | Coastline places + `OverpassPlaceDiscoveryProvider` (OSM) + fixtures; place search via `NominatimGeocodingProvider` | A licensed places provider or maintained OSM-derived pipeline |
| Guide model | Not implemented | A `GuideModel` port, specified and reviewed before any model is added |

## 2. Technology

- **Web:** Next.js App Router, React, TypeScript, Tailwind CSS v4 with role tokens, native `<dialog>`
  for sheets/dialogs, MapLibre GL 6 for maps, SWR for client data.
- **API:** Node.js 22–24, NestJS on Express, `class-validator` DTOs, `@nestjs/swagger` OpenAPI.
- **Data:** PostgreSQL 16+, Prisma for schema, migrations and ordinary queries; reviewed SQL for
  `SELECT ... FOR UPDATE` and ledger checks.
- **Images:** `sharp` for validation, resizing and stripping metadata.
- **Jobs:** an in-process scheduler for hold expiry, slot generation, quote and lost-and-found
  expiry, and match scoring; each job is idempotent and works in small batches.
- **Monorepo:** pnpm workspaces; Docker Compose PostgreSQL in `infra/compose.yaml`.
- **Tests:** Vitest (unit, API, PostgreSQL integration) and Playwright (browser journeys).

See [ADR-001-stack.md](ADR-001-stack.md) and [ADR-002-multi-destination-platform.md](ADR-002-multi-destination-platform.md).

## 3. API modules

```text
apps/api/src/
  common/            auth guards (roles, provider scope, desk scope), errors, http, prisma,
                     time, idempotency, audit writer, storage port, payments port
  modules/
    places/          destinations, spots, alerts, emergency contacts
    tour-planner/    presets, catalogue, routing/place/geocoding adapters, shared routes
    providers/       applications, members, service types
    listings/        listings, revisions, media links, search, nearby
    inventory/       offerings, schedules, slots (generic engine)
    bookings/        generic bookings + trips aggregation across engines
    sunbeds/         existing sunbed engine (renamed from bookings + catalogue)
    hotels/          existing stay engine
    dining/          existing dining engine
    quotes/          requests, bids, counters, jobs, previews
    checkout/        checkout sessions, payments, receipts, sandbox gateway
    finance/         commission rules, ledger, payouts, reports
    help/            lost and found, claims, matching, complaints
    engagement/      conversations, messages, notifications, reviews, saved
    media/           uploads and serving
    identity/        users, seeded-account switch (sign-in last)
    admin/           overview, settings, users, audit search
    audit/
  health/
```

Each module owns its tables and invariants. Cross-module calls go through exported services, for
example `checkout` asks each engine to confirm or release a booking through a small
`BookableEngine` interface (`price`, `confirm`, `release`, `refundable`). Modules never write
another module's tables directly. No microservices, broker or Kubernetes.

The current `apps/api/src/modules/` layout on `dev` (2026-12-05) holds `audit`, `bookings` (sunbed
orders and legacy admin orders), `catalogue` (beach points), `checkout` (quote engine), `dining`,
`hotels`, `identity`, `listings` (listings and public provider profiles), `media`, `offerings`
(generic engine for activities, boats, tours and tickets), `payments` (`SANDBOX` port),
`photographers`, `places`, `rides` (fare and vehicle-hire marketplace), `saved`, `search` (search
and nearby), `tour-planner` and `workspaces` (provider, desk and admin portals, including provider
applications and approvals). Target modules still to land: `finance` (WP-10/19), `help` (WP-21/22;
lost and found is in review on `feat/lost-and-found`) and `engagement` (WP-24/25). Rides and
photographers kept separate modules rather than a shared `quotes` module.

## 4. Web app structure

Target v2 layout (current `apps/web/src/components/` uses `ui/`, `patterns/`, `landing/`, `flows/`,
`trips/`, `photographers/`, `workspace/`, `map/`):

```text
apps/web/src/
  app/
    (visitor)/        Explore, /destinations, /stays, /dining, /sunbeds, /activities, /photographers,
                      /rides, /planner, /routes/[shareCode], /become-a-provider,
                      destination, spot, lists, listing, sunbeds/[beachPoint],
                      checkout/[draft], trips, inbox, saved, help, profile, search
    provider/         provider workspace
    desk/             desk workspace
    admin/            admin console
  components/
    ui/               foundations (button, chip, sheet, dialog, tabs, field, ...)
    patterns/         bars, cards, search, help, order summary, ticket, alerts, ...
    landing/          drone stage hero, Bangladesh map, spots rail, spot hero, fly transition
    flows/            sunbed, stay, table, food-order, checkout flows
    workspace/        provider, desk and admin shared workspace UI
    ...               (target feature folders as remaining WPs land)
  lib/                api client, session, places, checkout, format, i18n, theme, imagery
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
  (Coastline places + fixtures + Nominatim). Adapters are injected into the NestJS module; the
  browser never calls a provider. `TOUR_PLANNER_PROVIDER_MODE=fixture` (default in tests) keeps
  everything local. Each adapter has a timeout and an in-memory cache (routing and geocoding
  are also throttled to about one request per second), and falls back to fixture or Coastline data with a limitation message.
- Only explicitly shared routes are persisted (`tour_routes`); computed routes and unshared plans
  are not. Computed routes report distance and duration only from routing output. There is no
  guide model. Open
  items (public endpoints by default, autocomplete against Nominatim, client-supplied shared
  geometry, retention) are tracked in [security.md](security.md) section 10.2.
- Health: `/health/live` (process) and `/health/ready` (database and storage).

## 6. Trade-offs

A modular monolith keeps a small team fast while module boundaries keep features separable. A
generic offering engine avoids writing one engine per new service; the three existing engines stay
because they are tested and have special rules (bed map, nights, menus). A common `Trips`
aggregation gives the visitor one timeline without merging the engines' tables.
