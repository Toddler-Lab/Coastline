# Implementation Plan: v2 Redesign

**Audience:** engineers and coding agents · **Working branch:** `dev` (absorbed `redesign/v2` and
`design/drone-landing`) · **Last revised:** 2026-12-13

This plan turns [design.md](design.md), [data-model.md](data-model.md), [workflows.md](workflows.md)
and [api.md](api.md) into ordered work packages (WPs). Each WP is one reviewable change that leaves
the site building and working. [delivery-plan.md](delivery-plan.md) holds the milestone summary.

How to use it: take the lowest-numbered open WP whose dependencies are done, read its section and the
documents it cites, do exactly that scope, run the checks in section 3, then tick it in section 6.

## 1. Current baseline (`dev`, verified 2026-12-13 after WP-50 & deployment)

| Area | Fact |
|---|---|
| Web | Next.js 16.4 App Router, React 19, Tailwind CSS v4 with light-only role tokens (ADR-004), MapLibre GL 6, Three.js 3D sunbed & dining floor booking scenes, SWR. Deployed on Vercel (`https://coastline-bd.vercel.app/`). Cropped drone-video hero & interactive Bangladesh map on `/`, photo spots showcase on `/d/[destination]`, top-level `/destinations` & `/search?type=`, `/d/[destination]/rides`, `/plan` (flat MapLibre tour planner with bookable listings, planning history, Nautix guide panel) & `/routes/[shareCode]`, `/checkout/[draft]`, `/trips` (with Requests tab & `/trips/[jobRef]`), `/help`, `/inbox`, `/account`, `/sign-in`, `/sign-up`, `/become-a-provider`, `/dev/components` gallery (local only), role-scoped provider/desk/admin portals on the v3 shell; EN/BN; universal navigation click feedback (`NavLink`, `useNavigate`, synchronous `loading.tsx`, `ProgressLine`); Vitest + Testing Library unit tests and Playwright journeys, a11y, responsive and performance specs under `apps/web/e2e` |
| API | NestJS 11 + Express (`health`, `auth`, `identity`, `catalogue`, `bookings`, `hotels`, `dining`, `places`, `workspaces`, `checkout`, `payments`, `finance`, `audit`, `listings`, `media`, `search`, `offerings`, `photographers`, `rides`, `tour-planner`, `virtual-guide`, `help`, `messaging`, `reviews`; `saved` removed in WP-45). Deployed on Render; background jobs for checkout expiry, complaint close, lost-and-found expiry, offering slots, ride expiry and shared-route expiry; CI workflow in `.github/workflows/ci.yml` |
| Data | 46 applied migrations on Neon PostgreSQL 16+, the latest `20261213184500_tour_route_nullable_expiry` (full list in [data-model.md](data-model.md) section 1). `Destination` -> `Spot` seeded with the 5-destination real Bangladesh showcase dataset (`Cox's Bazar`, `Sylhet`, `Rangamati`, `Bandarban`, `Sundarbans`); listings, offerings, photographer and ride marketplaces, `TourRoute` (with planning history); payments with purpose, allocations, commission rules, balanced append-only ledger and payouts; complaints, lost and found, conversations, notifications, reviews; user sessions; roles `TOURIST`, `PROVIDER`, `DESK`, `ADMIN` |
| Auth | Username or email plus password with server sessions (`coastline_session`), CSRF and rate limits; the seeded-account switcher (`x-demo-user-id`) is a fallback only when `DEMO_AUTH_ENABLED=true` and is refused in production; `ProviderScope` (via `provider_members` and approved `provider_service_types`) and `DeskScope` (via `desk_assignments`) enforced |
| Follow-ups | Outside the work packages; listed at the end of section 6 |

The earlier `redesign/v2`, `design/drone-landing` and `wp/*` branches were merged or superseded and
have been deleted.

## 2. Ground rules

1. Follow [AGENTS.md](../AGENTS.md). Before writing Next.js code read the matching guide in
   `apps/web/node_modules/next/dist/docs/`; this Next.js version differs from older ones.
2. One WP per pull request into `dev`. The site builds and tests pass after each one.
3. UI uses role tokens and shared components only (design.md sections 3 and 8). No raw colours.
4. Contract changes land in `packages/api-contracts`, the API, the web app and tests together.
5. Migrations are forward-only with a backfill and a rollback note. Never edit an applied one.
6. Money and inventory changes come with concurrency and ledger tests.
7. Every privileged transition writes an audit event.
8. New dependencies are named in the pull request with the reason.
9. Report checks that were actually run; list gaps separately.

## 3. Checks

```bash
pnpm format:check
pnpm typecheck
pnpm db:validate
pnpm test
pnpm build
```

From WP-01 on, also the web unit tests and Playwright. For UI WPs, check changed pages at 360, 768
and 1280 px, light and dark, by keyboard.

## 4. Order

```text
Phase A  Foundation        WP-01 -> WP-02 -> WP-03 -> WP-04
Phase B  Places, listings  WP-05 -> WP-06 -> WP-07 -> WP-08 -> WP-09
Phase C  Booking, money    WP-10 -> WP-11 -> WP-12 -> WP-13
Phase D  New services      WP-14 -> WP-15
Phase E  Portals           WP-16 -> WP-17 -> WP-18 -> WP-19
Phase F  Help              WP-20 -> WP-21 -> WP-22 -> WP-23
Phase G  Engagement        WP-24 -> WP-25
Phase H  Photographers     WP-26 -> WP-27 -> WP-28
Phase I  Release quality   WP-29 -> WP-30 -> WP-31
Phase J  Tour planner      WP-32 -> WP-34
Phase K  Sign-in           WP-35
```

After Phase B, the API work of one phase can run in parallel with the UI work of the previous one.

## 5. Work packages

### Phase A: Foundation

#### WP-01 Quality harness (M)
- **Scope:** CI workflow running the checks; Vitest + Testing Library in `apps/web`; Playwright with
  a seeded database; remove the empty placeholder module folders in `apps/api/src/modules`.
- **Done when:** CI runs on pull requests; one web unit test and one Playwright smoke test pass.

#### WP-02 Tokens, theme and type (M)
- **Scope:** role tokens for light and dark and the destination accents (design.md 3.2) in
  `globals.css`; Inter and Hind Siliguri via `next/font`; theme switch (system, light, dark) with a
  no-flash script; breakpoints. Old token names stayed mapped to new roles until WP-31 removed them.
- **Done when:** every existing page renders in light and dark without unreadable text.

#### WP-03 Component library (L)
- **Scope:** foundations and patterns from design.md section 8 under `components/ui` and
  `components/patterns` (using native `<dialog>` for sheets/dialogs or Radix primitives where
  needed); a `/dev/components` gallery page available only in local.
- **Tests:** keyboard and focus tests for sheet, dialog, tabs, chips, steppers.
- **Done when:** gallery shows every component in both themes at 360 and 1280 px.

#### WP-04 Workspace shells and roles (M)
- **Scope:** visitor shell (top bar, bottom bar, Help button and sheet), provider, desk and admin
  shells with sidebars; workspace switcher; roles `TOURIST`, `PROVIDER`, `DESK`, `ADMIN`;
  `provider_members` and `desk_assignments` tables (minimal) so guards can scope; seeded accounts
  for each role; guards `@Roles`, `ProviderScope`, `DeskScope`.
- **Done when:** the switcher moves between workspaces; each shell renders its navigation; a
  tourist gets `403` on provider, desk and admin routes.

### Phase B: Places and listings

#### WP-05 Destinations and spots (M)
- **Scope:** `destinations`, `spots`, `emergency_contacts`, `spot_alerts`; backfill Cox's Bazar and
  one beach spot per beach point; `beach_points.spot_id`; `hotels.destination_id` and `area`
  replacing `HotelZone`; `dining_venues.destination_id`; places module with public endpoints
  (api.md section 3); seeds for Sylhet and Rangamati.
- **Tests:** migration on empty and on seeded `dev` data; endpoints; hidden destination behaviour.

#### WP-06 Providers and listings core (L)
- **Scope:** `providers`, `provider_service_types`, `listings`, `listing_media`,
  `listing_revisions`; backfill a provider and listing for each hotel, venue and beach point; shared
  contracts per listing type; `GET /listings`, `GET /listings/{id}`, `GET /providers/{id}`.
- **Tests:** only active listings of approved providers in active destinations are public; backfill
  counts match.

#### WP-07 Media uploads (M)
- **Scope:** `media` table, storage port with the local adapter, `POST /media`, public and private
  serving, `sharp` processing, limits from security.md section 4.
- **Tests:** type sniffing, size limits, EXIF removal, private media authorisation.

#### WP-08 Explore, destination and spot pages (L)
- **Scope:** `/`, `/d/[destination]`, `/d/[destination]/s/[spot]` per design.md 7.1-7.3, using the
  hub endpoint; alerts banner; emergency contacts; Nearby list with facilities (seeded
  `FACILITY` listings); old `/` map moves behind `/sunbeds/[beachPoint]` (unchanged UI for now).
- **Done when:** journeys from Explore to any spot work at 360 and 1280 px; a destination added in
  the database appears with no code change.

#### WP-09 Lists, listing detail and search (L)
- **Scope:** `/d/[destination]/[service]`, `/d/[destination]/s/[spot]/[service]`, `/l/[listing]`,
  `/search` with full-text and trigram search, `/nearby`; filter bar and sheet; list and map
  toggle; existing hotel and venue detail content moved into the listing detail shape; redirects
  from `/hotels*` and `/food*`.
- **Tests:** search ranking basics, filters, redirects.

### Phase C: Booking and money

#### WP-10 Payment port, checkout, commission and ledger (L)
- **Scope:** payments port and `SANDBOX` adapter; `commission_rules`, `ledger_entries`,
  `ledger_lines`, `settings`; extend `payments` (parents, purpose, method, status, commission,
  provider net; relabel `MOCK` to `SANDBOX`); `/checkout` endpoints and sandbox gateway; refactor the
  sunbed, hotel, reservation and food-order services to create pending bookings paid through
  checkout; `Idempotency-Key` on all creating calls.
- **Tests:** commission rounding, ledger balance per currency, refund reversal, idempotent retries,
  declined payment leaves inventory held until expiry.

#### WP-11 Checkout UI and tickets (M)
- **Scope:** `/checkout/[draft]` flow (design.md 7.8) with the gateway screen; receipt; ticket
  component; offline cache of tickets.
- **Done when:** sunbed, stay, table and food order all pay through the new checkout.

#### WP-12 Trips (M)
- **Scope:** `GET /trips`, `GET /trips/{ref}` aggregating all engines; `/trips` and `/trips/[ref]`
  pages; redirects from `/bookings*` and `/food/orders|reservations/*`.
- **Done when:** every existing booking type appears in one timeline with its ticket.

#### WP-13 Existing engines in the new UI (L)
- **Scope:** sunbed picker restacked (beach chips and time controls on top, full-width map,
  accessible bed list, summary bar) at `/sunbeds/[beachPoint]`; stay booking flow; table
  reservation and food-to-sunbed flows in the listing detail and flow shapes. Map camera driven by
  destination coordinates instead of fixed Cox's Bazar bounds.
- **Done when:** the old three-column map layout and its components are no longer used.

### Phase D: New services

#### WP-14 Generic offering engine (L)
- **Scope:** `offerings`, `offering_schedules`, `offering_slots`, `bookings`, `booking_lines`;
  slot generation job; hold expiry job; `POST /bookings`, availability, cancel, check-in, no-show;
  engine registered with checkout and trips.
- **Tests:** last-seat race, expiry releases once, cancellation refunds per policy.

#### WP-15 Rides, boats, tours, activities, tickets UI (M)
- **Scope:** booking inputs for `TIME_SLOT`, `DEPARTURE` and `ENTRY` in listing detail and flow;
  seeds for each type in all three destinations; redirects from `/rides` and `/activities`.
- **Done when:** a Kaptai Lake boat departure and an eco-park ticket book end to end.

### Phase E: Portals

#### WP-16 Provider onboarding and approvals (M)
- **Scope:** application flow, document upload (private media), admin approval queue with
  request-changes and reject; service-type approval; members.
- **Done when:** a new applicant becomes an approved provider of chosen types.

#### WP-17 Provider workspace (L)
- **Scope:** Today, listing editor adapting to booking mode, revisions, calendar and blocking,
  bookings with check-in and cancel, scan, kitchen and table desk moved from admin to the venue's
  members, engine-specific setup (rooms, menu, tables, sunbeds).
- **Tests:** provider isolation (another provider's IDs return `404`), staff limits.

#### WP-18 Admin console (L)
- **Scope:** overview; destinations and spots editor (photos, accent, content, ordering, help
  contacts); listing and revision approvals with a diff; bookings; users and roles; settings; audit
  search. Retire `/admin/points` and `/admin/dining/*` pages in favour of the provider workspace.
- **Done when:** the acceptance walkthrough step "admin creates a destination" passes.

#### WP-19 Earnings, payouts and finance (M)
- **Scope:** provider earnings page; admin payments, refunds, commission rules, ledger view,
  payouts (draft, approve, mark paid), CSV export with the payment provider column.
- **Tests:** payout netting with pay-at-venue commission; a payment in at most one payout.

### Phase F: Help

#### WP-20 Alerts, emergency and Know content (S)
- **Scope:** desk and admin alert management; emergency page; Know sections on spots.

#### WP-21 Lost and found (L)
- **Scope:** tables from data-model.md section 7; report lost and found, public board, matching
  job, claims with hashed answers and lockout, handover, expiry and disposal; tourist pages and
  Trips Reports tab.
- **Tests:** private fields never public; claim brute-force lockout; handover closes other claims.

#### WP-22 Complaints (M)
- **Scope:** report form, statuses, notes with visibility, escalation, reopen, link to booking and
  refund.

#### WP-23 Desk workspace (M)
- **Scope:** scan and check-in, lost-and-found desk screens, complaints queue, alerts; scope by
  `desk_assignments`.

### Phase G: Engagement

#### WP-24 Inbox, messages and notifications (M)
- **Scope:** conversations, messages, notifications; inbox pages for visitor and provider;
  notifications emitted by bookings, payments, matches, complaints and alerts; unread badge.

#### WP-25 Reviews and saved (S)
- **Scope:** reviews after completion with provider reply and admin hide; rating recalculation;
  saved items and `/saved`.

### Phase H: Photographers

#### WP-26 Photographer profiles and packages (M)
- **Scope:** `PHOTOGRAPHER` listings with per-photo, per-package and per-hour offerings, portfolio,
  `/photographers/[provider]`, direct package booking creating a job.

#### WP-27 Requests, bids and counters (L)
- **Scope:** `quote_requests`, `bids`, `bid_counters`; request flow and page; provider requests
  board and bid form; sealed visibility; counter; acceptance transaction with deposit booking;
  closing job; notifications.
- **Tests:** sealed bids, one active bid per provider, concurrent acceptance, expiry.

#### WP-28 Jobs, delivery and settlement (M)
- **Scope:** `jobs`, `job_previews`; deliver with watermarked previews or a link; tourist
  selection; balance payment or refund; auto-settle job; disputes resolved by admin; guide and
  charter requests reuse the flow.
- **Tests:** settlement arithmetic for each unit, auto-settlement, dispute outcome in the ledger.

### Phase I: Release quality

#### WP-29 Bangla and English (M)
- **Scope:** message catalogue, language switch, Bangla numerals and money format, `name_bn`
  fields shown when Bangla is selected; layout check with Bangla text.

#### WP-30 Accessibility, responsive, end to end, performance (M)
- **Scope:** the Playwright journeys in testing.md section 2; accessibility automation; performance
  budget from design.md section 12.

#### WP-31 Clean-up (S)
- **Scope:** remove old tokens, components and routes not covered by redirects; update README and
  docs to the final state.

### Phase J: Route-aware tour planner and virtual guide

The planner is a visual itinerary feature, not a chat-first experience. It may recommend places
outside Coastline's listings. Use map/place/routing data only through replaceable adapters and obey
each provider's current terms, attribution and rate limits. A free tier is for prototype traffic,
not a service guarantee. The whole planner must remain usable when a provider or the AI model is
unavailable. See [architecture.md](architecture.md) section 5, [data-model.md](data-model.md)
section 12, [api.md](api.md) section 4.1, [design.md](design.md) section 7.17,
[workflows.md](workflows.md) section 11 and [security.md](security.md) section 10.

**Status on `dev` (2026-12-05).** Phase J shipped on 2026-12-04 (`d6b39bb`) in a different shape
from the packages below. Treat this note as the record of what exists; the WP text remains the
reference for what is still missing.

- **Built:** `tour-planner` module with `RouteProvider` (OSRM), `PlaceDiscoveryProvider`
  (Coastline + Overpass + fixtures) and `GeocodingProvider` (Nominatim) ports; three presets
  (Laboni -> Inani, Ratargul -> Jaflong, Rangamati -> Cox's Bazar); free origin/destination via
  place search or map pin with up to ten checkpoints; stops along a route corridor with source,
  attribution and freshness; `fixture`/`hybrid` mode switch; shareable routes stored in
  `tour_routes` (`/routes/[shareCode]`) and attachable to ride requests and jobs; `/planner` UI.
  API in [api.md](api.md) section 4.1.
- **Deviations from the WP text:** routes are persisted (WP-33 said no persistence); endpoints are
  `catalog`/`presets`/`geocode`/`route`/`routes` instead of `routes` + `recommendations`;
  arbitrary coordinates within Bangladesh are accepted. External providers now default to `fixture`.
- **Completed follow-up:** available-time/interest ranking, a schedule with visitor-selected visit
  duration and explicitly unknown fixture travel time, per-IP read/write limits, server-recomputed
  shared geometry, source attribution, 30-day expiry and creator/admin deletion, local-only search,
  opt-in configured external providers, and fixture Playwright journeys. Nautix is the separate
  virtual guide; planner suggestions use deterministic templates.
- **Review:** [security.md](security.md) section 10.2 records the resolved prototype controls and
  operational requirements before external providers or multi-instance deployment.


These packages may start after WP-09 and WP-14; they do not depend on provider onboarding,
commission, checkout, sign-in or a persistent itinerary database. Keep sign-in as the final phase.

#### WP-32 Route catalogue and place discovery adapters (M)
- **Scope:** define `RouteProvider` and `PlaceDiscoveryProvider` ports; add two deterministic demo
  routes (Laboni Beach -> Inani Beach; Rangamati -> Cox's Bazar) as versioned GeoJSON/config data,
  with synthetic route geometry clearly marked as demo data until replaced by a verified route
  source. Resolve route endpoints from known Coastline destination/spot IDs. Add an optional
  `OsrmRouteProvider` using the [documented OSRM Route API](https://project-osrm.org/docs/v5.24.0/api/#route-service) path
  `/route/v1/driving/{startLon},{startLat};{endLon},{endLat}?overview=full&geometries=geojson`
  against configured `TOUR_PLANNER_ROUTE_BASE_URL`; default remains `fixture`. Request only after
  the visitor opens a supported route, cache successful geometry for 24 hours, and make no more
  than one route-provider request per second. If configured to the public [FOSSGIS OSRM server](https://map.project-osrm.org/about.html),
  follow its current attribution, contact and fair-use requirements. Preserve route source, OSM attribution and source
  timestamp when supplied. Provide a fixture place-discovery adapter for local development and
  tests. Add an optional `OverpassPlaceDiscoveryProvider` using configured
  `TOUR_PLANNER_OVERPASS_URL` (suggested public interpreter
  `https://overpass-api.de/api/interpreter`, subject to [Overpass usage guidance](https://wiki.openstreetmap.org/wiki/Overpass_API))
  and OpenStreetMap read-only data. Call it only for a
  visitor's explicit route search, cache
  normalized results with a bounded TTL, retain source/licence attribution, and provide a switch to
  disable or replace it. Never scrape tiles or bulk-query the public geocoder. The existing map
  tile source remains configurable and must follow its own terms. No admin-authored stop catalogue
  is required for MVP; existing Coastline listings are merged as a separate candidate source.
- **Data contract:** a candidate has stable source ID, source name, source URL/reference, licence or
  attribution text, category, coordinates, localized names when supplied, optional description,
  optional opening-hours/price fields only when present in the source, retrieval time, and a
  freshness/status marker. Missing data stays null; never infer it from the name.
- **Tests:** route geometry and endpoint matching; duplicate removal; malformed and missing source
  fields; attribution retained; cache expiry and provider-off behavior; external requests mocked.
- **Done when:** both demo routes load without network access, display fixtures and Coastline
  listings together, and can switch off external place lookup without breaking the page.

#### WP-33 Tour planning and grounded guide API (M)
- **Scope:** add a `tour-planner` NestJS module and shared API contracts. `GET /tour-planner/routes`
  returns supported route options. `POST /tour-planner/recommendations` accepts a route slug,
  available minutes, optional interest categories, party size and locale; the API fetches route
  candidates, filters by route corridor and valid coordinates, ranks deterministically using the
  algorithm in api.md section 4.1, then optionally asks a `GuideModel` adapter to order the top
  candidates. Send only route slug, available minutes, interest categories, party size, locale, and
  candidate ID/kind/category/route position/optional visit duration/`hasSourceDetails`; omit names,
  descriptions, source text, user identity and coordinates. The model cannot call tools, browse,
  book, or create place facts. Its exact structured output is
  `{ "orderedCandidateIds": ["candidate-id", ...], "reasons": [{ "candidateId":
  "candidate-id", "reasonCode": "MATCHES_INTEREST|ALONG_ROUTE|HAS_SOURCE_DETAILS" }] }`;
  require 1–8 unique candidate IDs from the supplied set and one reason for every ID. The server
  ignores free-form model text and renders localized reason copy from `reasonCode`. If any ID,
  schema or required reason is invalid, discard the whole model response and use deterministic order
  and template copy. Add `GuideModel` interface with a no-op/template adapter as default and an
  opt-in Gemini Developer API adapter for prototype experiments. API key is server-only. Add
  configuration for provider, model, timeout, request/token limits and per-IP rate limit. Do not
  persist prompts, user location, or itineraries in this phase. No open-ended chat endpoint.
- **Response:** ordered candidate IDs and reasons, source/attribution and freshness per stop,
  approximate detour and visit duration only when derivable, plus localized reason text from
  server-owned message templates and explicit uncertainty. AI may select/order supplied candidates
  only; it never generates free-form prose. A failure, timeout,
  invalid JSON, quota response or disabled key returns the deterministic result with `guideMode` set
  to `TEMPLATE`.
- **Tests:** shared contract bounds; route/source filtering; deterministic sorting; AI output cannot
  add candidates, names, prices, hours, distances or safety claims; reject ineligible reason codes;
  malformed output and provider timeout
  fall back; rate limits; no external network in tests; secrets and prompt text absent from logs.
- **Done when:** API returns useful suggestions with AI disabled, and with a mocked model it returns
  only cited candidate IDs while preserving source data and fallback semantics.

#### WP-34 Visual planner UI and end-to-end journey (M)
- **Scope:** `/planner` route selection and `/planner/[routeSlug]` planning page; map route line,
  accessible stop list, category filters, available-time input, stop cards, add/remove/reorder, and
  estimated schedule. Add a small optional “Why this stop?” guide panel; do not make chat the primary
  interaction. Label each card `Coastline listing` or `General place`, show source and last-checked
  state, and link bookable Coastline items to their existing listing pages. Store the visitor's
  temporary selection in browser state/local storage only; do not sync until a separately designed
  account feature. On API/model failure show the route and fixture/previously loaded candidates with
  a plain retry message. Follow design tokens, keyboard, responsive, Bangla/English and map
  accessibility requirements.
- **Tests:** route selection and itinerary edits; accessible list alternative; 360/768/1280 widths;
  both themes and locales; AI-off, API-error and empty-data states; Playwright journey for each demo
  route using fixtures only.
- **Done when:** a tourist can select either demo route, view general and Coastline stops, create and
  reorder a plan, understand each source, and complete the flow without AI or external network.

### Phase K: Sign-in

#### WP-35 Sign-in (L)
- **Scope:** username or email plus password (built in place of the originally planned phone and
  one-time code), sessions, CSRF, rate limits, account page; refuse the seeded-account switcher in
  production; migrate seeded accounts.
- **Done when:** every journey passes with real sign-in and the switcher is refused in production.

## 6. Progress

**Codebase audit sync (2026-12-01, `dev` @ `35d10c5`; rows refreshed through 2026-12-08 with WP-31).** `redesign/v2` and `design/drone-landing` are
merged into `dev`; the static `design/drone-landing/` prototype has been retired. What each WP
delivered and what remains open:

| Area | Delivered on `dev` | Still open |
|---|---|---|
| WP-01 harness | GitHub Actions CI workflow (`.github/workflows/ci.yml`), Vitest + Testing Library in `apps/web`, Playwright smoke suite (`apps/web/e2e/smoke.spec.ts`), unused placeholder API module folders removed | None (journeys delivered in WP-30) |
| WP-02 tokens | Role tokens light/dark, destination accents, Inter + Hind Siliguri + Instrument Serif + JetBrains Mono, theme cookie | None: scenic consumers use shared role tokens and color mixes; legacy compatibility aliases removed in WP-31 (2026-12-08) |
| WP-03 components | `components/ui` and `components/patterns`; sheets use native modal `<dialog>`; local `/dev/components` gallery; keyboard/focus unit tests | None |
| WP-04 shells & roles | `TOURIST`, `PROVIDER`, `DESK`, `ADMIN`; `provider_members` + `desk_assignments` migration, `WorkspacesModule`, guards, shells, switcher | None: explicit per-provider approved verticals; whole-order scope checks; PJOB/RIDE desk tickets with private-field redaction; OWNER-only pricing and audited ride check-in (2026-12-07) |
| WP-05 places | `destinations`, `spots`, `emergency_contacts`, `spot_alerts` migration; `PlacesModule`; Cox's Bazar, Sylhet, Rangamati, Bandarban and Sundarbans seeds; `HotelZone` dropped in favour of free-text `area` | Optional `hero_video` / spot media |
| WP-06 listings | `Provider` (`public_id`), `Listing`, `ListingMedia`, `ListingRevision`, `ProviderServiceType`, `Media`; `ListingsModule` (`GET /listings`, `GET /listings/:slugOrId`, `GET /providers/:publicId`); listing backfill from hotels, venues and beach points | None |
| WP-08/09 discovery | Explore, `/destinations`, `/stays`, `/dining`, `/sunbeds`, `/activities`, `/d/[destination]`, `/d/[destination]/s/[spot]`, service lists, `/l/[listing]`, `/search`, `/nearby`, interactive Bangladesh map, legacy redirects | None. Explore/Hub/Spot and activity discovery use API data, public hero media and explicit empty/error states. List/map views preserve filters; maps show filtered results, with spot-level pins labelled where exact locations are unavailable. |
| WP-10/11/12/13 booking | Held checkout for sunbeds, stays, tables (deposit) and food orders (2026-12-06): 10-minute `PENDING_PAYMENT` holds, `POST /checkout`, `/checkout/{ref}/pay`, sandbox gateway approve/decline confirming exactly once, minute expiry job, web checkout on the gateway step; pay-at-once create endpoints removed, checkout the only way to book these four. Commission and ledger (2026-12-06): `commission_rules`, `payment_allocations` (multi-provider split), balanced append-only `ledger_entries`/`ledger_lines` enforced by triggers, commission on every charge and proportional reversal on refunds, `GET/POST /admin/commission-rules`, `GET /admin/ledger` (each payment entry carries its gateway, method and reference), `GET /admin/ledger/balances`, `GET /admin/payments`, `POST /admin/payments/:id/refund`, admin `/admin/payments` page; `PaymentProvider` port (`SANDBOX`), `IdempotencyKey`, `POST /checkout/quote`, `GET /payments/methods`, `/checkout/[draft]`, `/trips`, restacked sunbed picker | None for WP-10/11. Completed 2026-12-06: payment purpose/backfill; photo and ride deposit/balance gateway checkout; account-scoped ticket/receipt/QR cache with offline reload shell. |
| WP-19 finance & payouts | `payouts` & `payout_items` (unique `payment_allocation_id`), `PAY_AT_VENUE` method, `GET/POST /admin/payouts`, `POST /admin/payouts/:id/approve\|mark-paid` (posting `PAYOUT_PAID` ledger entry), `GET /admin/finance/summary`, `GET /admin/reports/export.csv`, `GET /provider/earnings`, `GET /provider/payouts`, live `/admin/payouts`, `/admin/payments` refund & CSV UI, and `/provider/earnings` | None |
| WP-14/15 offerings | `OfferingsModule`, `Offering`/`OfferingSchedule`/`OfferingSlot`/`OfferingBooking` models + constraints, `OfferingSlotGeneratorService` & 6-hour `OfferingSlotGeneratorJob`, `OfferingCheckoutEngine` registered on shared checkout (`kind: 'activity'`) + `CheckoutExpiryJob` release, `offerings.spec.ts` (last-seat race, expiry, cancellation policy, slot job), multi-destination seeds (`Cox's Bazar`, `Sylhet`, `Rangamati`) across `RIDE`/`BOAT`/`TOUR`/`ACTIVITY`/`TICKET`, live `GET /listings` directory & service lists, `/l/activity-*` booking panel, `/trips/ACT-*` ticket & cancel, Playwright E2E (`offerings.spec.ts`) | None |
| WP-22/23 complaints | `help` module (2026-12-06): `complaints`, append-only `complaint_events`, private `complaint_media`; tourist file (own booking reference across engines, private photos), list, detail and reopen once within 7 days; desk queue scoped by `desk_assignments` (acknowledge, internal or visitor notes, escalate, resolve); admin list with filters, assign, note, resolve; 15-minute close sweep; audit on every transition; `/help/complaints`, Trips Reports, `/desk/complaints`, `/admin/complaints` | None. Configurable daily Dhaka desk hours pause acknowledgement targets outside shifts; filing/reopening snapshot the target and visitors see it. Refund from a complaint stays with the payments flow (WP-19). |
| WP-24 inbox & notifications | `messaging` module (2026-12-06): `conversations`, `messages` (text-only, <=2000 chars), `notifications`; `POST /conversations`, `GET /inbox`, `GET /inbox/:id`, `POST /inbox/:id/messages`, `POST /notifications/read`; `NotificationsService.notify` wired into checkout, complaints, and lost-and-found matches; live `/inbox` and `/provider/inbox` UI with unread nav badges | None |
| WP-21 lost and found | `help` module (merged 2026-12-05): lost/found reports, public board without private fields, desk receive/match/claim verification (HMAC answers, three-attempt lock), handover, expiry and disposal job, provider logging, admin view, private photos via `/lost-found-photo/[id]` | None |
| WP-16/17/18/23 portals | `/become-a-provider` with document upload; admin provider decisions, service types and members; provider portal isolated by `ProviderServiceType` with Today, bookings, check-in/cancel/no-show, ticket validation, listing editor with revisions, slot calendar, kitchen, rides board and photo studio; desk lookup, arrivals, check-in and alerts; admin overview, destinations/spots/emergency-contacts editor, listing/revision approvals with diff, bookings, users/roles/desk assignments, settings, audit log | None (finance and payouts delivered in WP-19) |
| Rides (outside the WP list) | `RidesModule`: requests, sealed bids, one counter, acceptance with 20 % sandbox deposit, start/complete/settle, fare offers on listed vehicles, tour-route attachment | None for the tracked gaps (see "Rides follow-up completion" below). Cancellation tiers, disputes UI and ride-specific messaging remain separate target features in [rides.md](rides.md) |
| WP-32–34 planner | See Phase J status note; deterministic interest/time ranking and estimated schedule; configured external adapters default off; local search; verified shared geometry and attribution; 30-day retention and creator/admin deletion; rate limits and fixture browser journeys; Nautix guide is separate | None for the tracked follow-up. External-provider and multi-instance operational requirements remain documented in security.md §10.2. |
| WP-25/26–28 | `SavedModule` + `/saved`; `ReviewsModule` + `reviews` (2026-12-06): one review system for every booking type (sunbed/hotel orders, table reservations, food orders, activity bookings, settled photo jobs, completed rides) within 14 days, one per `booking_ref`, rating with optional text; listing, provider and photographer-profile ratings recalculated from published reviews in the same transaction under row locks (0 / "New" until the first review); provider list with ratings + reply once; admin hide and restore with reason (audited, tourist notified); public listing and provider review pages; `/l/[listing]` reviews and live activity rating, photographer profile reviews, `/trips/[ref]` review form for every booking type (activity and ride trips now have detail pages and rides appear in Trips), `/provider/reviews`, `/admin/reviews`; legacy `POST /photo-jobs/{ref}/review` writes through the shared service and earlier photo-job reviews are backfilled; `PhotographersModule` + `PhotographerProfile`/`QuoteRequest`/`Bid`/`BidCounter`/`PhotoJob` models + wired `/photographers` UI (`WP-26`–`28`) | None. Offering and photographer seeds omit review aggregates, preserving genuine published-review ratings on reseed; new rows use zero defaults. A forward repair recomputes existing demo aggregates. Review editing by the tourist is not offered. |
| WP-29 Bangla and English | EN/BN message catalogue (`MESSAGES`, `translate`, `localizedName`, `listingTypeLabel`) in `apps/web/src/lib/i18n.ts`; `getI18n()` (`lang`, catalogue `m`, inline `t`) for server components in `lib/i18n-server.ts` and `useLanguage()` (`m`, `t`) for client components; the switch writes the `coastline_lang` cookie, sets `<html lang>` and refreshes server components; locale-aware `format.ts` (Bangla digits, South Asian grouping, `৳১,২০০`, Bangla weekdays, months and parts of day in Asia/Dhaka) and an optional `lang` on `Money`/`PriceUnit`, listing cards, `OrderSummary`, `ErrorState` (`retryLabel`) and the dining, lost-and-found and complaint status helpers. Visitor surfaces in both languages: nav, bottom bar, help drawer, footer, Explore, `/destinations`, `/d/[destination]` and its service lists' cards, spot hub, `/search`, `/nearby`, `/saved`, `/l/[listing]` (stays and dining), checkout, `/trips` (all statuses) and Trips Reports, `/help`, `/help/emergency`, lost and found (board, report, item, claim) and complaints (list, new, detail, reopen). Bangla layout checked at 360, 768 and 1280 px with no sideways scroll | Operator content (alert titles, spot rules and tips, scenic `best`/`getThere`, listing descriptions, checkout draft lines built by booking flows) has no Bangla field and shows as entered; booking flows before checkout (sunbed, stay/table/food, activity, ride and photographer forms), accessible labels, shared step/price summaries and service-list headings/filters now use the shared booking catalogue; desk, provider and admin portals are English by design |
| WP-20 Know and emergency | Desk and admin alert management (WP-18/23); `/help/emergency` shows operator numbers with 999 fallback, active destination alerts, call guidance and the no-dispatch note; spot Know shows operator rules and tips plus general safety, transport and tide/weather guidance with a "not an official notice" source line; destination Know/Help sections; all in EN and BN | None. Emergency page shows operator-classified hospitals, first aid and lifeguard posts from Nearby, with optional location lookup, directions and explicit availability/outage states. |
| WP-30 accessibility, responsive, e2e, performance | Playwright journeys 01–08 from testing.md section 2 under `apps/web/e2e/journeys` at 1280 and 360 px with real WP-35 sign-in, loopback-only network, `SANDBOX` payments and the fixture planner (plus the bugs they exposed, fixed); `a11y.spec.ts` (axe WCAG 2.2 AA on 14 visitor and portal pages, zero critical/serious; skip link, focus rings, sheet focus trap and return); `responsive.spec.ts` (14 pages × EN/BN × 360/768/1280 px, no sideways scroll, 44 px primary controls at 360 px); `performance.spec.ts` (non-map pages never load the MapLibre script, stylesheet or worker, the sunbed map page does; core visitor pages paint and load with no console or page errors). Performance fixes (2026-12-08): MapLibre CSS moved from `globals.css` into the lazily loaded map components (−10 KB CSS on every non-map page); icon registry split into one side-effect-free module per icon behind the `components/ui/icons` barrel, with `"sideEffects": ["*.css"]` in `apps/web/package.json`, so pages ship only the icons they render (about −30 KB gzip JS per visitor page); card-grid images on stays, dining, sunbed and photographer pages `loading="lazy"` + `decoding="async"` | Measured on `next start` (gzip): visitor pages ship 248–373 KB of JavaScript against the 200 KB budget: React DOM + Next runtime ≈ 115 KB, `motion` ≈ 60–75 KB on every page because the shared nav, `save-button` and landing components use the full `motion` component (moving them to `LazyMotion` + `m` touches frozen landing files and needs review). The FCP budget is recorded per page, not asserted, since CI is not the reference phone. Frozen landing items from the a11y/responsive checks (hub contrast over video, undersized top-bar controls) await review |
| WP-35 sign-in | `auth` module: username or email plus password (scrypt), `user_sessions` with `coastline_session` cookie, CSRF, sign-in rate limits, `/sign-in`, `/sign-up`, change password and sign out everywhere; seeded accounts migrated with usernames; `DemoAuthGuard` prefers the session and falls back to `x-demo-user-id` only when `DEMO_AUTH_ENABLED=true` (refused in production); Playwright journeys sign in for real | None |
| WP-31 clean-up | Removed the 16 legacy CSS aliases; deleted unimported modules (seven unrendered landing sections, media credits, workspace orders page and reservation desk, old activities marketplace, a stray HTML prototype); removed the unreachable `/rides` page; `/help/report` and `/desk/reports` became `next.config.ts` redirects with live links pointing straight at the complaint pages; retired the `'MOCK'` payment-method alias (photographer and ride payment DTOs accept only `BKASH`/`NAGAD`/`CARD`); moved the live Earnings and Payouts links out of the workspace nav's "Next phases" group and removed that group; aligned the rides persona username in the seeds; README, AGENTS.md and docs updated to the as-built state | None |

Status key: `☑` Done · `◐` Partial · `☐` Open

| WP | Title | Status |
|---|---|---|
| 01 | Quality harness | ☑ |
| 02 | Tokens, theme and type | ☑ |
| 03 | Component library | ☑ |
| 04 | Workspace shells and roles | ☑ |
| 05 | Destinations and spots | ☑ |
| 06 | Providers and listings core | ☑ |
| 07 | Media uploads | ☑ |
| 08 | Explore, destination and spot pages | ☑ |
| 09 | Lists, listing detail and search | ☑ |
| 10 | Payment port, checkout, commission, ledger | ☑ |
| 11 | Checkout UI and tickets | ☑ |
| 12 | Trips | ☑ |
| 13 | Existing engines in the new UI | ☑ |
| 14 | Generic offering engine | ☑ |
| 15 | Rides, boats, tours, tickets UI | ☑ |
| 16 | Provider onboarding and approvals | ☑ |
| 17 | Provider workspace | ☑ |
| 18 | Admin console | ☑ |
| 19 | Earnings, payouts and finance | ☑ |
| 20 | Alerts, emergency, Know content | ☑ |
| 21 | Lost and found | ☑ |
| 22 | Complaints | ☑ |
| 23 | Desk workspace | ☑ |
| 24 | Inbox, messages, notifications | ☑ |
| 25 | Reviews and saved | ☑ |
| 26 | Photographer profiles and packages | ☑ |
| 27 | Requests, bids and counters | ☑ |
| 28 | Jobs, delivery and settlement | ☑ |
| 29 | Bangla and English | ☑ |
| 30 | Accessibility, responsive, e2e, performance | ☑ |
| 31 | Clean-up | ☑ |
| 32 | Route catalogue and place discovery adapters | ☑ |
| 33 | Tour planning and grounded guide API | ☑ |
| 34 | Visual planner UI and end-to-end journey | ☑ |
| 35 | Sign-in | ☑ |
| 40 | v3 decisions and docs | ☑ |
| 41 | Light-only foundations | ☑ |
| 42 | Motion and feedback kit | ☑ |
| 43 | One visitor shell | ☑ |
| 44 | Information architecture and routes | ☑ |
| 45 | Remove Saved | ☑ |
| 46 | 3D map, terrain and planner map | ☑ |
| 47 | Hubs and spatial transitions | ☐ |
| 48 | Features regrouped | ☑ |
| 49 | Portals on the new system | ☐ |
| 50 | Tour planner refresh (flat themed map, filter chips, Coastline pins, easy booking) | ☐ |

### Follow-ups outside the work packages

Every WP is done. These items were found along the way and are not scheduled; each needs its own
reviewed change.

| Item | Why it is open |
|---|---|
| JavaScript budget (WP-30): visitor pages ship 248–373 KB gzip against 200 KB | `motion` loads on every page through the shared nav, save button and landing; moving to `LazyMotion` + `m` touches frozen landing files and needs review |
| Hub text contrast over video and undersized landing top-bar controls | Decided by ADR-004: photo heroes with scrims, new shell (WP-43, WP-47) |
| Dead classes in `scenic-landing.css` and the drone utilities block in `globals.css` | Whole file and block deleted in WP-41 (ADR-004) |
| Bangla fields for operator content (alert titles, spot rules and tips, listing descriptions) | Needs a data-model change; shown as entered today |
| Ride cancellation tiers, disputes UI and ride-specific messaging | Separate target features in [rides.md](rides.md) |
| Photographer quote and job timeouts on a scheduler | Today they run only from `POST /admin/photographers/sweep-timeouts` |
| Flaky first-contentful-paint check in `performance.spec.ts` (WebGL scene pages) | Under two local workers FCP on `/plan` or `/d/bandarban` is sometimes not recorded within 5 s or exceeds the 5 s ceiling; seen before WP-48 too. Needs a sturdier measurement (or serial scene tests) |
| Intermittent room availability in Playwright Journey 02 (stay and boat checkout) | The second WP-48 full run timed out waiting 20 s for an enabled room at `desktop-1280`. On 2026-12-11, focused runs of `02-stay-and-boat-checkout.spec.ts` on pre-WP-48 `0c2bdb3` and WP-48 `32e523f` each passed 9 of 9 checks (seven setup checks and the journey at desktop and mobile widths). Both runs used production web builds, two Playwright workers, no retries, planner fixtures, and separate copies of the same fresh seed. The failure did not reproduce in the comparison, and its cause remains open. Capture the availability response and room inventory if it recurs under full-suite load. |
| Photographer package create/edit API and portal UI | No API exists; WP-48 removed the visitor-side studio preview, and packages come from seeds. `/provider/requests` has Requests, Jobs and Profile but no package editor |
| Unused request types in `packages/api-contracts` (the API re-declares them as DTOs) | Optional tidying |
| External planner providers and multi-instance deployment | Operational requirements in [security.md](security.md) section 10.2 |
| Live payment gateway | Separate, reviewed change; `SANDBOX` is the only adapter |

## 7. Risks

| Risk | Mitigation |
|---|---|
| Backfill migrations break existing bookings | Run each on a copy of seeded `dev` data in tests; keep engines' tables intact |
| Payment refactor touches four services' transactions | One engine at a time behind the `BookableEngine` interface, with tests before switching the UI |
| Scope is large for the team | Phases are independently demonstrable; stop after any phase with a working product |
| Uploaded images leak private data | EXIF stripping, private media endpoint, watermarking, tests |
| Sealed bids leak through list endpoints | Dedicated tests on every bid-returning endpoint |
| Free route/place/AI endpoints are unavailable or rate-limited | Local fixtures, bounded cache, deterministic ranking, model-off default, provider adapters, explicit retry and no public availability promise |
| Sparse or stale external place data is presented as fact | Show source and freshness; null missing facts; AI may only select/explain retrieved candidates; never claim verification or current conditions |
| Recorded sandbox payments read as real money | Payment provider field on every receipt, export and finance view |

### Rides follow-up completion (2026-12-08)

The tracked catalogue/security/background-job gaps in [rides.md](rides.md) are complete: database
RIDE packages; server-owned pricing/provider snapshots; fixed and negotiated jobs through shared
checkout; repeat-safe request/offer expiry and covered-fare settlement. Positive balances require
visitor approval. API tests cover tampering, roles, concurrency, gateway retries, expiry and balanced
ledger entries; browser/unit journeys cover real handoff and failure states. Separate target features
(cancellation tiers, disputes UI and ride-specific messaging) remain documented in rides.md.

## 8. v3 experience work packages (WP-40 to WP-49)

These were approved on 2026-12-11. The sources are:

- [ADR-004](ADR-004-light-modern-3d-direction.md)
- [design.md](design.md) v3
- `apps/web/DESIGN.md` (tokens)
- `apps/web/PRODUCT.md` (owner decisions)
- [ux-overhaul-plan.md](ux-overhaul-plan.md) §4 (phases)

The reference build is `apps/web/public/design-preview/index.html`. Each package ships on its own,
and the site works after each one. Order: WP-40 → 41 → 42 → 43 → 44/45 → 46/47 → 48 → 49.

### Phase L: Light, modern 3D experience

#### WP-40 Decisions and docs (S), done 2026-12-11
- **Scope:**
  - Interview record in PRODUCT.md, ADR-004, DESIGN.md and sidecar, design.md v3.
  - Overhaul plan; PRD, API, data model, security, testing and README updates; approved preview.

#### WP-41 Light-only foundations (M), done 2026-12-11
Step-by-step files for WP-41 to WP-45: [build-checklist-wp41-44.md](build-checklist-wp41-44.md).

- **Scope:**
  - Port the DESIGN.md tokens into `globals.css` (`@theme`).
  - Delete the dark blocks, `prefers-color-scheme` handling, `ThemeChoice`, `lib/theme.ts` and the
    theme cookie.
  - Delete `scenic-landing.css`, the JetBrains Mono and Instrument Serif fonts, the raw hex and
    `white/NN` utilities.
  - Self-host Figtree, Baloo Da 2 and Noto Sans Bengali via `next/font/local`.
  - Set `themeColor` to the light background.
  - New logo SVG and one `Container` (1200).
- **Done when:**
  - No `data-theme` or dark rule remains.
  - The detector is clean on `globals.css`.
  - Contrast passes on every page shape.

#### WP-42 Motion and feedback kit (M), done 2026-12-11
- **Scope:**
  - `Button` pending, ripple and press states; `ProgressLine` driven by `useLinkStatus` /
    `useTransition`.
  - `Skeleton` set and a `loading.tsx` for every page shape; `Toast`; spring `Sheet`; sliding-pill
    `Tabs`.
  - `lite` detection (Save-Data, effective type, device memory) as a root class.
  - Reduced-motion rules.
  - `/dev/components` showing every component in every state.
- **Done when:** Vitest covers pending and disabled states, and Playwright asserts that the progress
  line and skeletons appear on a throttled navigation.

#### WP-43 One visitor shell (M), done 2026-12-11
- **Scope:**
  - `AppHeader`, `BottomBar` (Explore · Plan · Trips · Inbox · Account), `PlaceBar` from the
    `/d/[destination]` layout, `PageHeader`.
  - Remove the `HubNavigation` portal and the duplicate Trips, Planner and Search pills.
  - Fixed-bar page padding, so errors never render under the bar.
  - Home and hub error and empty states.
- **Done when:** the shell is identical across the six reference routes, and nothing overflows at
  320 or 390 px.

#### WP-44 Information architecture and routes (M), done 2026-12-11
- **Scope:**
  - Service vocabulary in `lib/services.ts`.
  - Five place tabs at both levels; spot services via `?spot=`.
  - Every redirect in design.md §6.2 in `next.config.ts`.
  - `HelpHub` behind `/help`, `/d/[d]/help` and `/d/[d]/s/[s]/help`.
  - Actionable home service chips; a footer generated from data.
  - `/profile` → `/account`.
- **Done when:** Playwright redirect tests pass for every retired path.

#### WP-45 Remove Saved (S), done 2026-12-11
- **Scope:**
  - Delete `SaveButton`, `/saved` and the saved hooks.
  - Delete the `/saved` endpoints, `SavedModule` and the `saved` field on listing cards.
  - A migration drops `saved_items`. The migration is new, never a rewrite of an applied one.
  - Update contracts and tests.
- **Done when:** no `saved` reference remains outside migration history.

#### WP-46 3D map, terrain and planner map (L), done 2026-12-11
- **Status:** verified on a fresh database with all 43 migrations: API 506 tests, web 252 unit
  tests, and Playwright 117 of 117 (desktop 1280 and mobile 360, loopback only), including
  `scenes-3d.spec.ts`, the WebGL budget in `performance.spec.ts` and axe on every page shape.
  - Terrain source: AWS Terrain Tiles with a bundled offline set (`apps/web/public/terrain`,
    operations.md §5.1).
  - Home fallback is the photo poster, not the §7.1 carousel, so `lite` keeps one hero image.
  - 2026-12-12: `MapHero3D` was retired in favour of the cropped drone-video home hero (ADR-004
    amendment, `docs/superpowers/specs/2026-12-12-home-video-hero-design.md`); `/` now loads no
    MapLibre and `scenes-3d.spec.ts` checks the video hero instead.
  - Hidden and missing visitor pages stream behind `loading.tsx` (WP-42), so they answer `200` with
    the not-found UI and `noindex`; journeys assert that. `/sunbeds/[beachPoint]` is a route
    handler so old links get a real `308`.
- **Scope:**
  - `MapHero3D` (home) and `TerrainSpots3D` (destination) on MapLibre with a raster-DEM terrain
    source.
  - A 3D tilted planner map with the route drawn above the terrain.
  - Load after first paint and near the viewport; never in `lite` mode.
  - Photo or 2D fallback and a list alternative for each scene.
- **Done when:** fixture mode works offline, the performance budget (design.md §12) holds, and
  axe passes.

#### WP-47 Hubs and spatial transitions (M), built 2026-12-11
- **Status:** built and verified; open items below.
  - Built: `PhotoHero` with the desktop flyover dialog, `DestinationCard`/`PlaceCard` with tilt,
    press and the loading veil, the card-to-hero morph for destinations and spots, and the
    destination and spot hubs per design.md §7.2–7.3. The drone HUD remnants (coordinates and
    altitude) are gone, and the home "Where to next" rail replaces the 2D district map.
  - Verified: the morph in a slowed motion capture (`hubs-morph.spec.ts`): a 520 ms flight in full
    motion, a 260 ms cross-fade in place in `lite`, and a 200 ms fade under reduced motion.
  - Open: browser back does not reverse the morph. React renders `popstate` updates
    synchronously (for scroll restoration), so no view transition starts; back is an instant swap.
  - Fixed: the morph no longer depends on what Next commits first. On a plain press the card
    commits a hero-sized copy of its photo (`MorphFlight`), and only then navigates in a separate
    transition. Measured 36 of 36 presses morphing as expected in full, `lite` and reduced motion
    (previously one in four to one in ten swapped instantly). Modified clicks still open new tabs.
- **Scope:**
  - `PhotoHero` and `DestinationCard` with tilt and press.
  - Card-to-hero morph with React `<ViewTransition>`, reversed on back.
  - Destination and spot hubs per design.md §7.2–7.3, with the optional desktop "Watch flyover".
  - Remove the drone HUD, ambient audio, the Lite/HD toggle and `FixedVideoBackdrop` on hubs.
- **Done when:** the morph is verified in a motion capture, and it degrades to a cross-fade in
  `lite` mode and to a fade under reduced motion.

#### WP-48 Features regrouped (M), done 2026-12-11
- **Status:** built and verified on a fresh `coastline_e2e` database (migrated and seeded), with
  `next build` + `next start`, the API in planner fixture mode and the guide in `FALLBACK` mode.
  - `pnpm typecheck` and `pnpm format:check` pass; `pnpm test`: API 526 of 526 (57 files, the
    database specs ran), web 322 of 322 (60 files).
  - Playwright (`PLAYWRIGHT_SKIP_WEBSERVER=1 npx playwright test`, 137 tests: 7 setup, 122 at
    `desktop-1280`, 8 journeys at `mobile-360`): first full run 136 passed, 1 failed; second
    full run 135 passed, 2 failed. Every journey passed at both widths in the first full run.
    Journey 02 failed once at `desktop-1280` in the second run (no free room within 20 s) and
    passed when rerun alone (9 of 9). The other failures are the flake below.
  - Open: `performance.spec.ts` "paints before its scene" is flaky under two workers (first
    contentful paint not recorded within 5 s, or over the 5 s ceiling, on `/plan` or
    `/d/bandarban`). The pre-WP-48 build (`0c2bdb3`) shows the same `/plan` failure, so it
    predates WP-48. It passes with one worker.
  - Shipped: the Nautix guide as a `/plan?panel=guide` panel grounded in the route by catalogue
    IDs (`/guide` redirects there); Trips → Requests lists photographer and ride requests with
    bid counts; photo-job actions on `/trips/<jobRef>`; Photographers tabs Discover / Request
    bids; Get around tabs Fixed fares / Request a ride; the studio preview removed (package editing
    is a follow-up below).
- **Scope:**
  - `/plan` with the guide panel; remove `/guide` and the Guide button.
  - Trips Requests tab with bid counts.
  - Photographer studio moved to `/become-a-provider` and `/provider/requests`.
  - Photographers and Get around tabs; sunbed picker at `/d/[d]/sunbeds`.
- **Done when:** the visitor journeys in testing.md pass on the new routes.

#### WP-49 Portals on the new system (M), done 2026-12-12
- **Status:** built and verified on the `coastline_e2e` database (43 migrations), with
  `next build` + `next start` and the API in planner fixture mode. Design:
  [WP-49 design](superpowers/specs/2026-12-12-wp49-portals-design.md).
  - `pnpm format:check`, `pnpm typecheck` and `pnpm db:validate` pass; `pnpm test`: API 535 of
    535 (57 files, the database specs ran), web 343 of 343 (63 files).
  - Playwright (`PLAYWRIGHT_SKIP_WEBSERVER=1 npx playwright test`): 145 of 145 passed in one full
    run, including the new `portals.spec.ts` (provider, desk and admin at 1366 and 390 px, every
    page in each persona's navigation) and axe on the portal pages.
  - Shipped: navigation data in `components/workspace/workspace-nav.ts` with the §5.4 groups and
    compact bars (admin: Overview · Approvals · Help desk), Bangla labels, a header with the
    progress line and a persistent "View site" link, `NavLink`s on every portal link, and calmer
    motion (`.portal` caps `--t-slow`; colour-only active states).
  - Fixed: a portal had one `loading.tsx` at its root, so moving between sibling pages kept the
    old page on screen (an already-mounted boundary never falls back during a transition). Every
    portal page folder now has its own, guarded by `app/portal-loading.test.ts`. The rides board
    shows `pending` on the pressed action, and the rides, photo-studio and calendar views show
    row skeletons instead of loading text or a false empty state.
- **Scope:**
  - `WorkspaceShell` on the new tokens, with grouped admin and provider sidebars (design.md §5.4).
  - "View site" link; skeletons and pending states; calmer motion.
- **Done when:** role-portal tests pass and every portal page passes the 1366 / 390 checks.

#### WP-50 Tour planner refresh (M), done 2026-12-13
- **Status:** built and verified on `dev` (`feat/tour-planner-redesign` merged), including flat Coastline MapLibre map, POI filter chips, bookable Coastline listings with real-world coordinates (`20261213150000_dining_venue_coordinates`), progressive route drawing, timeline–map sync, `sessionStorage` route persistence across booking navigation, Bangla parity, planning history and confirmed plan hub (`20261213184500_tour_route_nullable_expiry`), and Playwright E2E verification.
- **Post-WP-49 enhancements (Dec 12 – Dec 13):** cropped drone-video home hero (ADR-004 amendment), destination photo spots showcase replacing 3D terrain, Three.js 3D sunbed beach & 3D dining floor booking scenes, table food ordering & menu CRUD (`20261212000001_table_food_orders_and_menu_archive`), and universal navigation & click-feedback overhaul (`NavLink`, `useNavigate`, synchronous `loading.tsx` skeletons, living `ProgressLine`).
- **Design & Plan:** [Tour Planner Refresh design](superpowers/specs/2026-12-12-tour-planner-refresh-design.md), [Tour Planner Refresh plan](superpowers/plans/2026-12-12-tour-planner-refresh.md).
- **Scope:**
  - Enrich `GET /tour-planner/catalog` and `ListedPlannerPlaceDto` with approved bookable Coastline listings (hotels, dining venues, activities/offerings), optional real from-price/currency, rating aggregates, and canonical `/l/[listing]` + `/l/[listing]/book` links.
  - Replace the 3D tilted/terrain + satellite planner map with a flat top-down (`pitch: 0`) Coastline-themed OpenFreeMap vector style + flat offline fallback style.
  - Add map filter chips (`All · On Coastline · Spots · Food · Stays · Transport · Nature`) excluding everyday POI clutter (shops, ATMs, banks, offices, clinics).
  - Render Coastline places as clustered category-coloured badge pins labelled `"On Coastline"` / `"Listed on Coastline"`, with a rich place card and one-click **Book** links (plus `sessionStorage` route persistence and `"Back to planner"` when opened with `?from=plan`).
  - Add motion-safe progressive route drawing (with ghost line during recompute) and timeline ↔ map hover/reorder highlight & camera glide (disabled under `prefers-reduced-motion` and `lite` mode).
- **Tests & Done when:** contracts build, API & web unit tests (`tour-planner.service.spec.ts`, `coastline-map-style.test.ts`, `route-animation.test.ts`, `planner-session.test.ts`, `tour-planner-studio.test.tsx`), Playwright planner + axe checks at 1280/360 px in fixture mode, and `.claude/skills/impeccable/scripts/impeccable detect` on changed UI files all pass.
