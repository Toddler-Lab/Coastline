# Test Strategy and Quality Gates

## 1. Objectives

Protect inventory, money and privacy invariants and authorization boundaries, and keep the main
journeys working on phones. Tests use synthetic data and never reach a live gateway or external
service.

## 2. Layers

- **Unit (Vitest):** pricing and commission arithmetic, cancellation refunds, photographer
  settlement (per photo, per package, per hour), match scoring, state machines, policy checks,
  formatters, contract validation per listing type.
- **API (Vitest + Supertest):** validation, status codes, role and scope checks for tourist,
  provider owner and staff, desk and admin; sealed bids; private lost-and-found fields; OpenAPI
  matches routes.
- **PostgreSQL integration:** migrations from empty and from the `dev` data; backfill correctness;
  constraints; slot locking; idempotency; ledger balance and reversal; payout netting.
- **Web unit (Vitest + Testing Library):** components in every state (rest, pending, disabled, error, empty, skeleton), keyboard behaviour,
  Bangla rendering, route helpers.
- **Tour planner (WP-32–34, WP-50):** implemented tests cover geometry helpers (`geo-utils.spec.ts`), the
  planner service with fixture adapters (`tour-planner.service.spec.ts`), attaching shared routes to
  ride jobs (`rides.tour-route.spec.ts`), and the planner UI (`tour-planner-studio.test.tsx`); planned WP-50 unit tests cover the flat map style and filter predicates (`coastline-map-style.test.ts`), progressive route animation (`route-animation.test.ts`), and `sessionStorage` route persistence (`planner-session.test.ts`).
  `NODE_ENV=test` forces `TOUR_PLANNER_PROVIDER_MODE=fixture`, so tests never call public OSRM,
  Overpass or Nominatim; the Playwright planner journey (journey 8 below) runs the API it starts with
  `TOUR_PLANNER_PROVIDER_MODE=fixture` and an empty `GEMINI_API_KEY`, so the Nautix guide answers in
  `FALLBACK` mode. `planner-ranking.spec.ts` covers interest/time ranking and
  the schedule; `planner-security.spec.ts` covers server-recomputed shared geometry, creator/admin
  deletion, expiry and purge, rate limits, boundary validation and no external calls by default.
  Still to add: provider timeout/throttle fallbacks and share-code collision retry.
- **End to end (Playwright):** at 360 and 1280 px:
  1. Explore -> destination -> spot -> book a sunbed -> pay -> ticket offline.
  2. Book a stay and a boat departure through the shared checkout.
  3. Post a photographer request (Photographers -> Request bids) -> two providers bid -> counter
     -> accept -> pay deposit -> Trips -> Requests shows the request with its bid count and opens
     its bids -> deliver -> select photos and pay the balance on `/trips/<jobRef>` -> commission
     visible to admin.
  4. Report lost -> desk logs found -> match -> claim -> handover.
  5. Complaint -> desk acknowledges -> resolves.
  6. Provider applies -> admin approves -> listing submitted -> approved -> visible on Explore.
  7. Admin creates a destination and spot -> visible on Explore -> hidden again.
  8. Planner loads the Laboni -> Inani preset in fixture mode -> adds a checkpoint -> sees
     Coastline and general stops with source labels -> opens the Guide panel and asks the route
     starter prompt in `FALLBACK` mode, which names the route's stops -> shares the route -> opens
     `/routes/<code>` -> attaches it to a ride request.

  Implemented as one spec per journey in `apps/web/e2e/journeys/`, run by the `desktop-1280` and
  `mobile-360` Playwright projects (the older specs in `apps/web/e2e/` run at 1280 only). A `setup`
  project signs in first, through the `/sign-in` form and `POST /api/v1/auth/login` with the seeded
  accounts, and registers one new tourist per run; each actor gets its own browser context. The
  browser resolves only loopback hosts, so no map tile, image, routing or payment service is
  reached; payments use `SANDBOX`. Journeys create uniquely named records, so they rerun against
  the same seeded database.
- **Release quality (WP-30), also in `apps/web/e2e/`:** `a11y.spec.ts` (axe WCAG 2.2 AA on visitor
  and portal pages, zero critical or serious), `responsive.spec.ts` (EN/BN at 360, 768 and 1280 px,
  no sideways scroll, 44 px primary controls at 360 px) and `performance.spec.ts` (MapLibre loads
  only on map pages; core pages load without console errors). Feature specs: `checkout.spec.ts`,
  `offerings.spec.ts`, `rides.spec.ts`, `planner.spec.ts`, `virtual-guide.spec.ts`,
  `admin-payments.spec.ts` and the `smoke.spec.ts` suite.

## 3. Concurrency and money tests

Race separate connections for the last slot, seat, room night, bed hour and table hour: exactly one
wins. Repeat payment and bid-acceptance calls with the same key: one effect. Two acceptances on one
request: one wins. Expiry and cancellation release once. Every ledger entry balances; refunds
reverse commission proportionally; a payment is in at most one payout.

## 4. Quality gates

Run after every work package:

```bash
pnpm format:check
pnpm typecheck
pnpm db:validate
pnpm test
pnpm build
```

Plus the Playwright suite (`pnpm test:e2e`), and a manual check of changed pages at 360, 768 and
1280 px (plus 390, 1366 and 1440 for v3 pages) by keyboard, in `lite` mode and with reduced motion. Do not report a check as passed unless it was run; list
gaps separately from failures.


### 4.1 v3 experience gates (WP-41 to WP-49)

- **Shell:** a Playwright test asserts that the same `AppHeader`, `BottomBar` (at 390 px) and,
  inside `/d/*`, `PlaceBar` render on `/`, `/d/[d]`, `/d/[d]/s/[s]`, `/l/[listing]`, `/trips` and
  `/help`. Nothing overflows horizontally at 320 and 390 px.
- **Redirects:** one test per row of design.md §6.2, checking the permanent status and that the
  query string is kept.
- **Feedback:**
  - With network throttling, navigation shows the progress line.
  - Buttons that wait become `aria-busy`, keep their width and show the spinner.
  - Data regions render skeletons before content.
  - Unit tests cover the `Button` pending and disabled states.
- **Theme:** no `data-theme` attribute and no dark styles. With the browser forced to
  `prefers-color-scheme: dark`, the page renders identically.
- **Motion modes:**
  - With `prefers-reduced-motion: reduce`, nothing translates or scales, and fades still run.
  - With Save-Data emulated (`lite`), there is no backdrop blur, no WebGL canvas and one hero image
    request.
- **3D:** each WebGL scene has a list alternative reachable by keyboard. Fixture mode renders
  without network access. The card-to-hero morph is reviewed in a motion capture.
  - `e2e/hubs-morph.spec.ts` reads the browser's view-transition animations: a photo group flight
    in full motion, none in `lite` (a cross-fade of 260 ms or less) and none under reduced
    motion (a fade). It attaches frames of a slowed morph, and checks the hubs (design.md
    §7.2–7.3) and the desktop-only flyover dialog.
  - `e2e/scenes-3d.spec.ts` drives the home map, destination Spots in 3D, and the flat Coastline-themed planner map on
    loopback only (offline fallback style on `/plan`, bundled terrain on destination hubs), in `lite` mode, with filter chips, and with axe including the map pins.
  - `e2e/performance.spec.ts` checks that `/`, `/d/[d]` and `/plan` paint before MapLibre loads
    and never load it in `lite` mode.
  - Unit tests cover the tile resolver, the zoom cap, the load gate and the list fallbacks.
- **Portals (WP-49):** `e2e/portals.spec.ts` signs in as the provider (`rafi`), desk (`rana`) and
  admin personas. At 1366 px the sidebar shows the design.md §5.4 group headings; at 390 px the
  bottom bar shows the §5.4 items plus More. Every page in the persona's navigation renders its
  heading and the "View site" link and never scrolls sideways at either width. A throttled
  sidebar press shows the progress line and the table skeleton. Unit tests
  (`workspace-nav.test.ts`, `workspace-shell.test.tsx`) cover the groups, the compact bars, the
  provider service-type filter, every §6.3 route being reachable, and the Bangla labels.
- **Accessibility:** axe on every page shape. Contrast of text over hero photos is checked on
  every rotating hero image.
- **Performance:** Lighthouse mobile on `/`, `/d/[d]` and `/plan` against design.md §12.
- **Design check:** `impeccable detect` on changed UI files, with findings fixed or justified.

## 5. Fixtures

Deterministic synthetic seeds and a controllable clock. Tests use the isolated test database
(`TEST_DATABASE_URL`). Seeds for local use are separate from test fixtures. No real personal data,
no real phone numbers other than public emergency numbers.
