# REST API Specification

**Base path:** `/api/v1` · **Format:** JSON · **Contract:** OpenAPI generated from NestJS DTOs,
shared types in `packages/api-contracts`

## 1. Conventions

- Success: `{ "data": ..., "meta"?: { "nextCursor", ... } }`. Error:
  `{ "error": { "code", "message", "details", "requestId" } }`.
- Status codes: `400` validation, `401` no identity, `403` not allowed, `404` absent or out of
  scope (also for other people's records), `409` state conflict (slot taken, illegal transition),
  `422` business rule (time window, limits), `429` rate limit.
- Dates are ISO-8601 UTC; date-only parameters are Asia/Dhaka calendar dates (`2026-11-23`).
- Money is integer minor units plus ISO currency (`{ "amountMinor": 12000, "currency": "BDT" }`).
- Cursor pagination: default 20, maximum 100, stable sort.
- `Idempotency-Key` header is supported (optional; a missing header runs the request normally) on
  calls that create a booking, payment, refund, bid acceptance or payout.
- State changes are explicit commands (`POST .../cancel`), never a free status `PATCH`.
- The server derives every price, total, commission, provider scope and role. Unknown body fields
  are rejected.
- Identity: the session cookie from sign-in (section 8). When `DEMO_AUTH_ENABLED=true` (local and
  staging; refused in production) a request without a session may name a seeded account in
  `x-demo-user-id`; guards and scopes are the same for both.

## 2. Implemented endpoints (on `dev`)

Verified against the NestJS controllers on 2026-12-08. Sections 3–8 describe the full target API;
where they differ, this table is what runs today.

| Area | Endpoints |
|---|---|
| Auth & identity | `POST /auth/register`, `POST /auth/login`, `POST /auth/logout`, `POST /auth/logout-all`, `GET /auth/me`, `GET /auth/username-available`, `POST /auth/change-password` (section 8); `GET /session`, `GET /demo/users` (switcher, local/staging only) |
| Places | `GET /destinations`, `GET /destinations/{destination}`, `GET /destinations/{destination}/spots/{spot}` |
| Listings & search | `GET /listings`, `GET /listings/{slugOrId}`, `GET /providers/{publicId}`, `GET /search`, `GET /nearby` |
| Media | `POST /media` (image upload, rate-limited per user), `GET /media/{id}` |
| Sunbeds | `GET /beach-points?date=&destination=`, `GET /beach-points/{code}?date=` |
| Sunbed orders | `GET /orders`, `GET /orders/me`, `GET /orders/{ref}`, `POST /orders/{ref}/cancel` |
| Hotels | `GET /hotels?destination=&spot=`, `GET /hotels/{slug}` |
| Dining | `GET /dining/venues?destination=&spot=&kind=&beachPointCode=&reservable=&delivers=`, `GET /dining/venues/{code}`, `GET /dining/venues/{code}/availability?date=`, `GET /dining/reservations/me`, `GET /dining/reservations/{ref}`, `POST /dining/reservations/{ref}/cancel`, `GET /dining/delivery/beds`, `GET /dining/food-orders/me`, `GET /dining/food-orders/{ref}`, `POST /dining/food-orders/{ref}/cancel` |
| Offerings (activities, boats, tours, tickets) | `GET /listings/{slugOrId}/availability`, `POST /bookings`, `POST /bookings/{publicRef}/cancel`, `GET /bookings/me`, `GET /bookings/{publicRef}` |
| Photographers | `GET /photographers`, `GET /photographers/{publicId}`, `POST /photographers/{publicId}/book`, `POST /quote-requests`, `GET /quote-requests/me`, `GET /quote-requests/{ref}`, `POST /quote-requests/{ref}/cancel`, `POST /bids/{id}/counter`, `POST /bids/{id}/accept`, `GET /photo-jobs/me`, `GET /photo-jobs/{ref}`, `POST /photo-jobs/{ref}/selection\|dispute\|review\|messages` |
| Rides | `POST /rides/requests`, `GET /rides/requests/me`, `POST /rides/requests/{ref}/cancel`, `POST /rides/bids/{bidId}/counter`, `POST /rides/bids/{bidId}/accept`, `POST /rides/offers`, `GET /rides/offers/me`, `GET /rides/jobs/me`, `POST /rides/jobs/{ref}/attach-route`, `POST /rides/jobs/{ref}/settle` (see [rides.md](rides.md)) |
| Tour planner | `GET /tour-planner/catalog?destination=`, `GET /tour-planner/presets`, `GET /tour-planner/geocode?q=`, `POST /tour-planner/route`, `POST /tour-planner/routes`, `GET /tour-planner/routes/{shareCode}` (section 4.1) |
| Virtual guide | `GET /virtual-guide/status`, `POST /virtual-guide/chat` (section 4.2) |
| Checkout & Payments | `POST /checkout/quote`, `GET /payments/methods`; held checkout for sunbeds, stays, tables (deposit), food orders and offerings: `POST /checkout` (`{ kind: sunbed|stay|table|food|activity|photo|ride, request }`, holds 10 minutes; a table without a deposit is confirmed at once, `Idempotency-Key`), `GET /checkout/{ref}`, `POST /checkout/{ref}/pay` (`{ method }`, `Idempotency-Key`; returns the gateway step), `POST /payments/sandbox/{externalRef}/approve|decline` (sandbox adapter only) |
| Lost and found | `GET /lost-found?destination=`, `GET /lost-found/me`, `POST /lost-found`, `GET /lost-found/{ref}`, `POST /lost-found/{ref}/claims\|close\|renew`, `POST /lost-found/claims/{ref}/cancel`; desk: `GET/POST /desk/lost-found`, `GET /desk/lost-found/{ref}`, `POST /desk/lost-found/{ref}/receive\|dispose`, `POST /desk/matches/{id}/confirm\|dismiss`, `GET /desk/claims`, `POST /desk/claims/{ref}/verify\|reject\|handover`; provider: `GET/POST /provider/lost-found`; admin: `GET /admin/lost-found`, `GET /admin/lost-found/{ref}` |
| Complaints | `POST /complaints` (`Idempotency-Key`), `GET /complaints/me`, `GET /complaints/{ref}`, `POST /complaints/{ref}/reopen`; desk: `GET /desk/complaints?status=&q=` (`status` may be `ACTIVE`), `GET /desk/complaints/{ref}`, `POST /desk/complaints/{ref}/acknowledge\|note\|escalate\|resolve`; admin: `GET /admin/complaints?status=&destination=&category=&q=&assigned=me\|unassigned`, `GET /admin/complaints/{ref}`, `POST /admin/complaints/{ref}/assign\|note\|resolve` |
| Inbox & Notifications | `POST /conversations`, `GET /inbox`, `GET /inbox/{conversationId}`, `POST /inbox/{conversationId}/messages`, `POST /notifications/read` |
| Reviews | `POST /reviews`, `GET /reviews/bookings/{ref}`, `GET /listings/{publicId}/reviews`, `GET /providers/{publicId}/reviews`; provider: `GET /provider/reviews`, `POST /provider/reviews/{id}/reply`; admin: `GET /admin/reviews`, `POST /admin/reviews/{id}/hide|restore` |
| Finance | admin: `GET/POST /admin/commission-rules`, `GET /admin/ledger`, `GET /admin/ledger/balances`, `GET /admin/payments`, `POST /admin/payments/{id}/refund`, `GET /admin/finance/summary`, `GET /admin/reports/export.csv`, `GET/POST /admin/payouts`, `POST /admin/payouts/{id}/approve|mark-paid`; provider: `GET /provider/earnings`, `GET /provider/payouts` |
| Saved *(deprecated; removed in WP-45, ADR-004)* | `GET /saved`, `POST /saved`, `DELETE /saved` |
| Provider (scoped by `provider_members` & `ProviderServiceType`) | `POST /provider/applications`, `GET /provider/me`, `PATCH /provider/me/{providerId}`, `GET /provider/dashboard`, `GET /provider/bookings`, `POST /provider/bookings/{engine}/{ref}/{check-in\|cancel\|no-show}`, `POST /provider/tickets/validate`, `GET/POST /provider/listings`, `GET/PATCH /provider/listings/{id}`, `POST /provider/listings/{id}/{submit\|archive\|offerings}`, `PATCH /provider/offerings/{id}`, `GET /provider/listings/{id}/slots`, `POST /provider/slots/{id}/block`, `PATCH /provider/room-types/{id}`, `PATCH /provider/hotel-rooms/{id}`, `PATCH /provider/beach-points/{code}`, `PATCH /provider/sunbeds/{id}`, `PATCH /provider/dining-tables/{id}`; `DINING`-gated `GET /provider/today`, `GET /provider/venues`, `PATCH /provider/venues/{code}`, `PATCH /provider/menu-items/{id}`, `GET /provider/reservations`, `POST /provider/reservations/{ref}/check-in\|cancel`, `GET /provider/food-orders`, `POST /provider/food-orders/{ref}/status`; `RIDE`-gated `GET /provider/rides/requests`, `POST /provider/rides/requests/{ref}/bids`, `POST /provider/rides/bids/{bidId}/withdraw`, `POST /provider/rides/counters/{counterId}/respond`, `GET /provider/rides/offers`, `POST /provider/rides/offers/{ref}/respond`, `GET /provider/rides/jobs`, `POST /provider/rides/jobs/{ref}/start\|complete`; `PHOTOGRAPHER`-gated `GET/PATCH /provider/photographer/profile`, `GET /provider/requests`, `POST /provider/requests/{ref}/bids`, `PATCH /provider/bids/{id}`, `POST /provider/bids/{id}/withdraw`, `POST /provider/counters/{id}/accept\|decline`, `GET /provider/jobs`, `POST /provider/jobs/{ref}/approve\|decline\|start\|deliver` |
| Desk (scoped by `desk_assignments`) | `GET /desk/destinations`, `GET /desk/arrivals`, `GET /desk/unified-arrivals`, `POST /desk/lookup` (`BK`/`HTL`/`RS`/`ACT`/`PJ`), `POST /desk/bookings/{ref}/check-in`, `GET/POST /desk/alerts`, `POST /desk/alerts/{id}/end` |
| Admin (operational console) | `GET /admin/platform-overview`; places: `GET/POST /admin/destinations`, `GET /admin/destinations/{idOrSlug}`, `PATCH /admin/destinations/{id}`, `POST /admin/destinations/{id}/spots`, `POST /admin/destinations/{id}/spots/reorder`, `PATCH /admin/spots/{id}`, `POST /admin/destinations/{id}/emergency-contacts`, `PATCH/DELETE /admin/emergency-contacts/{id}`, `GET/POST /admin/alerts`, `POST /admin/alerts/{id}/end`; providers: `GET /admin/providers`, `GET /admin/providers/{id}`, `POST /admin/providers/{id}/decision\|service-types\|members`, `DELETE /admin/providers/{id}/members/{userId}`; listings: `GET /admin/listings`, `GET /admin/listings/{id}`, `POST /admin/listings/{id}/decision`, `GET /admin/revisions`, `POST /admin/revisions/{id}/decision`; bookings: `GET /admin/bookings`, `POST /admin/bookings/{engine}/{ref}/check-in\|cancel`, `POST /admin/jobs/{ref}/resolve-dispute`, `POST /admin/photographers/sweep-timeouts`; platform: `GET /admin/users`, `PATCH /admin/users/{id}/role\|status`, `POST /admin/desk-assignments`, `DELETE /admin/desk-assignments/{id}`, `GET/PATCH /admin/settings`, `GET /admin/audit-events`; finance: `GET/POST /admin/commission-rules` (`?listingType=&providerId=&includeClosed=`), `GET /admin/ledger?providerId=&sourceId=&cursor=&limit=`, `GET /admin/ledger/balances`; legacy: `GET /admin/overview`, `GET /admin/beach-points`, `GET /admin/orders`, `POST /admin/orders/{ref}/cancel\|check-in`, `POST /admin/tickets/validate`, `/admin/dining/*` |
| Health | `GET /health/live`, `GET /health/ready` |

Checkout (WP-10): sunbeds, stays, tables, food orders and offerings are booked only through `POST /checkout`
(hold) and paid through `POST /checkout/{ref}/pay` and the gateway result. `POST /checkout` takes
the engine's create request rather than `{ kind, ref }` of an existing booking, so a hold and its
booking are one step; the request carries no `paymentMethod` (400), which is chosen at pay. The
pay-at-once create endpoints `POST /orders`, `POST /hotels/bookings`, `POST /dining/reservations`
and `POST /dining/food-orders` were removed on 2026-12-06. Photographer and ride deposits and
offering bookings still charge on their own endpoints.
The `/admin/dining/*` API routes remain (covered by the dining API specs); the web app no longer calls them and its old `/admin/dining` pages redirect to the provider portal.

## 3. Public

| Endpoint | Purpose |
|---|---|
| `GET /destinations` | Active destinations with accent, hero, service-type counts, active alert summary |
| `GET /destinations/{slug}` | Destination with content, spots, service tiles, emergency contacts |
| `GET /destinations/{slug}/spots/{spot}` | Spot hub in one call: spot, alerts, bookable types with top listings, nearby facilities, know content, help contacts |
| `GET /listings?destination=&spot=&type=&q=&priceMin=&priceMax=&rating=&sort=&cursor=` | Listing cards |
| `GET /listings/{publicId}` | Listing detail with media, offerings, policy, rating, provider card |
| `GET /listings/{publicId}/availability?date=&offering=` | Slots or departures with remaining capacity |
| `GET /listings/{publicId}/reviews?cursor=&limit=` | Published reviews, newest first, with the listing rating; `nextCursor` pages. Also accepts the listing slug and the visitor ids `hotel-<slug>` / `dining-<code>` |
| `GET /providers/{publicId}` | Public provider profile (photographer portfolio and packages) with `ratingAvg`/`ratingCount` |
| `GET /providers/{publicId}/reviews?cursor=&limit=` | Published reviews of the provider across every booking type, with its rating |
| `GET /search?q=&destination=&type=` | Grouped results: destinations, spots, listings, providers |
| `GET /nearby?lat=&lng=&type=&radius=` | Facilities and listings by distance |
| `GET /lost-found?destination=&category=&spot=&cursor=` | Public board of found items (public fields only) |
| `GET /media/{id}` | Public media; private media needs authorisation |

## 4. Tourist

| Endpoint | Purpose |
|---|---|
| `POST /bookings` | Draft a generic booking (listing, offering, slot, quantity); holds inventory |
| `GET /trips?tab=upcoming\|past\|requests\|reports` | One timeline across all engines |
| `GET /trips/{ref}` | Ticket or order detail for any engine |
| `POST /bookings/{ref}/cancel` | Cancel with the snapshotted policy |
| `POST /checkout` | Create a checkout for a pending booking (`{ kind, request }`; job requests carry `{ ref }`); returns totals, fee lines and allowed methods |
| `POST /checkout/{ref}/pay` | `{ method }` with `Idempotency-Key`; returns the gateway step |
| `POST /payments/sandbox/{externalRef}/approve` and `/decline` | Sandbox gateway result (sandbox adapter only) |
| `GET /payments/{id}/receipt` | Receipt |
| `POST /quote-requests` | Post a photographer, guide or charter request |
| `GET /quote-requests/me`, `GET /quote-requests/{ref}` | Requests and their bids (sealed per provider) |
| `POST /quote-requests/{ref}/cancel` | Cancel an open request |
| `POST /bids/{id}/counter` | One counter-offer |
| `POST /bids/{id}/accept` | Accept; creates booking and job |
| `POST /jobs/{id}/selection` | Select kept photos or confirm count |
| `POST /jobs/{id}/dispute` | Open a dispute |
| `GET /inbox`, `GET /inbox/{conversationId}`, `POST /inbox/{conversationId}/messages`, `POST /conversations` | Messages and notifications |
| `POST /notifications/read` | Mark read |
| `POST /reviews` | Review any completed booking (stays, dining, sunbeds, activities, settled photo jobs, completed rides): `{ bookingRef, rating, body? }` (text optional, 10-2,000 characters when given); listing and provider come from the booking. `422` (with `details.reason`) when not completed, void or past 14 days; `409` when already reviewed |
| `GET /reviews/bookings/{ref}` | Whether the caller can review this booking now, the deadline and any existing own review |
| `GET/POST/DELETE /saved` | Saved items. **Deprecated:** removed with the Saved feature (WP-45) |
| `POST /lost-found` | Report a lost item or a found item |
| `GET /lost-found/me`, `GET /lost-found/{ref}` | Own reports and matches |
| `POST /lost-found/{ref}/claims` | Claim with verification answers and pickup time |
| `POST /complaints`, `GET /complaints/me`, `GET /complaints/{ref}`, `POST /complaints/{ref}/reopen` | Complaints |
| `POST /media` | Upload an image (multipart, purpose required) |

### 4.1 Tour planner (WP-32–34, as built)

A visual route builder: the visitor picks an origin and a destination (preset, Coastline spot,
place search or map pin), adds up to ten checkpoints, and gets a road route plus stop suggestions
along it. There is no chat and no AI guide; the `GuideModel` step from the original design is not
implemented. All endpoints are `@AllowAnonymous`.

| Endpoint | Purpose |
|---|---|
| `GET /tour-planner/catalog?destination=` | Active destinations plus active spots and approved bookable Coastline listings (hotels, dining venues, activities/offerings) with coordinates, category, photo, optional from-price/currency, rating, and canonical `/l/[listing]` + `/l/[listing]/book` links |
| `GET /tour-planner/presets` | Preset routes: `laboni-to-inani`, `ratargul-to-jaflong`, `rangamati-to-coxs-bazar` |
| `GET /tour-planner/geocode?q=` | Place search (`q` ≤ 120 chars): Coastline places and fixtures first, then OpenStreetMap Nominatim bounded to Bangladesh when fewer than six local matches |
| `POST /tour-planner/route` | Compute a route and stop candidates |
| `POST /tour-planner/routes` | Save a route and return a share code (`RT-XXXXXX`) |
| `GET /tour-planner/routes/{shareCode}` | Load a shared route (case-insensitive code) |

`POST /tour-planner/route` request: `origin` and `destination` (`TourPlacePoint`: `name`,
optional `nameBn`/`subtitle`/`placeRef`, `latitude`/`longitude` within Bangladesh bounds
20.3–26.7 N, 88.0–92.8 E, `source` of `COASTLINE`/`OSM`/`FIXTURE`/`MAP_PIN`); optional
`checkpoints` (≤ 10); optional `categories` (≤ 6 of `FOOD`, `TOURIST_SPOT`, `VIEWPOINT`, `NATURE`,
`CULTURE`, `FACILITY`); optional `corridorMeters` (integer 200–5000; default 1000 m for spans under
15 km, 2800 m under 60 km, otherwise 3500 m).

Response `data`: `geometry` (GeoJSON LineString), `geometrySource`, `attribution`,
`isDemoGeometry`, nullable `distanceMeters`/`durationSeconds`, `candidates[]`
(`TourStopCandidateDto`: `candidateId`, `kind` `COASTLINE_LISTING`|`GENERAL_PLACE`, `category`,
coordinates, nullable `description`, `distanceFromRouteMeters`, `routeProgress`,
`source { name, ref, url, attribution, retrievedAt }`, `freshness`, `listingPublicId`),
`limitations[]` (plain-language notes when a provider failed or was skipped), and
`externalNavigationUrl` (a Google Maps directions link; Coastline gives no turn-by-turn guidance).

Behaviour:

1. **Routing** uses OSRM (`TOUR_PLANNER_OSRM_URL`, default the public demo server) with a 6 s
   timeout, at most one request per second and a 24-hour in-memory cache. In `fixture` mode, when
   throttled, or on any failure it returns a straight waypoint line with `isDemoGeometry=true`,
   null distance/duration and a limitation message. Distance and duration are only ever reported
   from OSRM output.
2. **Stop discovery** merges Coastline places first, then OpenStreetMap places from Overpass
   (`TOUR_PLANNER_OVERPASS_URL`; 8 s timeout, 6-hour cache; skipped in `fixture` mode), then fixture
   candidates. A failed lookup adds a limitation and keeps the Coastline and fixture results.
3. **Geocoding** uses Nominatim (`TOUR_PLANNER_NOMINATIM_URL`), 4.5 s timeout, ≥ 1.05 s between
   requests, 24-hour cache.
4. **Sharing:** `POST /tour-planner/routes` takes `title` (optional, ≤ 160), `origin`,
   `destination`, `checkpoints` (≤ 10), `geometry` (2–5000 coordinates), `geometrySource`,
   `isDemoGeometry` and optional non-negative `distanceMeters`/`durationSeconds`, stores a
   `tour_routes` row with the current user as creator when there is one, and retries share-code
   collisions up to three times.
5. **Rides:** a ride request can carry `tourRouteId`, and a tourist can attach a shared route to an
   active ride job with `POST /rides/jobs/{ref}/attach-route`; both show the route summary to the
   operator.

Known gaps against the original specification, tracked in [security.md](security.md) section 10:
no per-IP rate limit on the planner endpoints; shared-route geometry, distance and duration are
client-supplied and stored as sent; no AI or template guide; external providers are on by default
outside tests (`TOUR_PLANNER_PROVIDER_MODE=hybrid`).

### 4.2 Virtual guide chatbot (guide panel in `/plan`)

A conversational travel assistant shown as a side panel of the `/plan` route builder in v3 (`/guide` redirects to `/plan?panel=guide`). Both
endpoints are `@AllowAnonymous`.

| Endpoint | Purpose |
|---|---|
| `GET /virtual-guide/status` | Returns whether Gemini AI is configured (`AI` vs `FALLBACK`), active model name, and bilingual starter prompts |
| `POST /virtual-guide/chat` | Accepts `{ message, history?, destinationSlug?, locale?, route? }`, grounds answers in active Coastline destinations, spots, listings and alerts, and returns `{ reply, mode, model, suggestedLinks, disclaimer, notice? }` |

`route` (optional, `VirtualGuideRouteContext`) is the planner route on screen, sent as catalogue IDs
only: `{ placeIds, unlistedPointCount, geometry }`.

- `placeIds`: at most 12, each `spot:<uuid>`, in route order (origin, checkpoints, destination).
- `unlistedPointCount`: integer 0–12, the searched places and map pins with no catalogue ID. They
  are counted, never named.
- `geometry`: `ROAD`, `PREVIEW` (straight-line fallback) or `NONE`. With `PREVIEW` the guide quotes
  no distance or travel time.

The API trusts no name, coordinate or distance from the browser. It looks the IDs up itself (active
spots in visible destinations); unknown or hidden IDs are dropped and counted as unlisted. A route
that resolves to spots grounds the answer in every destination on it, in route order, and
`destinationSlug` is used only when it resolves to none. In `FALLBACK` mode a route question ("What
should I stop for along this route?") answers with the resolved stops in order and links to their
spot pages, keeping one link slot for the planner.

When `GEMINI_API_KEY` is configured (outside `NODE_ENV=test`), `GeminiChatProvider` calls the
Google AI Studio Gemini Developer API (`VIRTUAL_GUIDE_MODEL`, default `gemini-flash-lite-latest`). If the
key is unset, the daily server-wide AI budget (`VIRTUAL_GUIDE_DAILY_AI_BUDGET`) is exhausted, or
Gemini returns `429`/times out, `VirtualGuideService` falls back cleanly to a deterministic
Coastline catalog-grounded response (`mode: 'FALLBACK'`). `POST /virtual-guide/chat` is rate-limited
per IP (`VIRTUAL_GUIDE_RATE_LIMIT_PER_MIN`, default `12`/min, returning `429 RATE_LIMITED`).

## 5. Provider (`/provider`, scoped by membership)

| Endpoint | Purpose |
|---|---|
| `POST /provider/applications`, `GET /provider/applications/me` | Onboarding |
| `GET /provider/me`, `PATCH /provider/me` | Business profile |
| `GET /provider/today` | Arrivals, pending orders, open requests, earnings |
| `GET/POST /provider/listings`, `GET/PATCH /provider/listings/{id}`, `POST /provider/listings/{id}/submit`, `POST /provider/listings/{id}/archive` | Listings and revisions |
| `GET/POST/PATCH /provider/listings/{id}/offerings`, `/schedules`, `POST /provider/slots/{id}/block` | Inventory |
| Engine-specific: `/provider/hotels/{id}/rooms`, `/provider/venues/{code}/menu`, `/provider/venues/{code}/tables`, `/provider/beach-points/{code}/sunbeds` | Existing engines' setup |
| `GET /provider/bookings?status=&date=`, `GET /provider/bookings/{ref}`, `POST /provider/bookings/{ref}/check-in`, `POST /provider/bookings/{ref}/cancel`, `POST /provider/bookings/{ref}/no-show` | Bookings |
| `POST /provider/tickets/validate` | Scan |
| `GET /provider/food-orders`, `POST /provider/food-orders/{ref}/status`, `GET /provider/reservations`, `POST /provider/reservations/{ref}/check-in` | Kitchen and tables |
| `GET /provider/requests`, `POST /provider/requests/{ref}/bids`, `PATCH /provider/bids/{id}`, `POST /provider/bids/{id}/withdraw`, `POST /provider/counters/{id}/accept\|decline` | Bidding |
| `GET /provider/jobs`, `POST /provider/jobs/{id}/deliver` | Photographer jobs |
| `GET /provider/earnings?from=&to=`, `GET /provider/payouts` | Money |
| `GET /provider/reviews?status=`, `POST /provider/reviews/{id}/reply` | The caller's providers with their ratings, and their reviews (photo jobs and rides included); one reply per review (`409` on a second); other providers' reviews `404` |
| `POST /provider/lost-found` | Log a found item at the business |

## 6. Desk (`/desk`, scoped by destination assignment)

`GET /desk/destinations`, `GET /desk/arrivals`, `GET /desk/unified-arrivals`, `POST /desk/lookup`,
`POST /desk/bookings/{ref}/check-in`, `GET/POST /desk/alerts`, `POST /desk/alerts/{id}/end`
*(implemented)*; also implemented: `GET/POST /desk/lost-found`, `GET /desk/lost-found/{ref}`, `POST /desk/lost-found/{ref}/receive`,
`POST /desk/matches/{id}/confirm|dismiss`, `GET /desk/claims`, `POST /desk/claims/{ref}/verify|reject`,
`POST /desk/claims/{ref}/handover`, `POST /desk/lost-found/{ref}/dispose`,
`GET /desk/complaints`, `GET /desk/complaints/{ref}`, `POST /desk/complaints/{ref}/acknowledge|note|escalate|resolve`
*(lost and found and complaints implemented, see section 2)*.

## 7. Admin (`/admin`)

| Area | Endpoints |
|---|---|
| Overview | `GET /admin/overview?destination=&from=&to=` |
| Places | `GET/POST /admin/destinations`, `PATCH /admin/destinations/{id}`, `POST /admin/destinations/{id}/spots`, `PATCH /admin/spots/{id}`, `POST /admin/destinations/{id}/reorder`, `GET/POST/PATCH /admin/emergency-contacts`, `GET/POST/PATCH /admin/alerts` |
| Providers | `GET /admin/providers?status=`, `POST /admin/providers/{id}/approve\|request-changes\|reject\|suspend\|reinstate`, `POST /admin/providers/{id}/service-types`, `POST /admin/providers/{id}/members` |
| Listings | `GET /admin/listings?status=`, `GET /admin/revisions?status=`, `POST /admin/listings/{id}/approve\|request-changes\|reject\|suspend`, `POST /admin/revisions/{id}/approve\|reject` |
| Bookings | `GET /admin/bookings?engine=&destination=&status=&q=`, `POST /admin/bookings/{ref}/cancel`, `POST /admin/jobs/{id}/resolve-dispute` |
| Money | `GET /admin/payments`, `POST /admin/payments/{id}/refund`, `GET /admin/ledger`, `GET /admin/finance/summary`, `GET/POST /admin/commission-rules`, `GET/POST /admin/payouts`, `POST /admin/payouts/{id}/approve\|mark-paid`, `GET /admin/reports/export.csv` |
| Help | `GET /admin/lost-found`, `GET /admin/complaints`, `GET /admin/complaints/{ref}`, `POST /admin/complaints/{ref}/assign\|note\|resolve`, `GET/POST /admin/desk-assignments` |
| Platform | `GET /admin/users`, `PATCH /admin/users/{id}/role`, `GET/PATCH /admin/settings`, `GET /admin/audit-events`, `GET /admin/reviews?status=`, `POST /admin/reviews/{id}/hide` and `POST /admin/reviews/{id}/restore` (`{ reason }`; audited; recalculate listing and provider ratings) |

## 8. Sign-in (WP-35)

`POST /auth/register`, `POST /auth/login` (accepts `username` or `email`), `POST /auth/logout`,
`POST /auth/logout-all`, `GET /auth/me`, `GET /auth/username-available`, `PATCH /auth/profile`,
`POST /auth/change-password`, and `POST /admin/users/{id}/reset-password` (issues a one-time
temporary password and revokes active sessions). Cookie-authenticated writes require `x-csrf-token`
matching the session's `coastline_csrf` cookie. The `/demo/users` endpoint and the `x-demo-user-id`
header are disabled outside local/staging (`DEMO_AUTH_ENABLED=false` in production).

## 9. Representative responses

- **Listing card:** `publicId`, `type`, `title`, `titleBn`, `photo`, `destination`, `spot`,
  `distanceMeters?`, `rating`, `ratingCount`, `fromPrice { amountMinor, currency, unit }`,
  `keyFact`, `saved` (field removed in WP-45).
- **Trip item:** `ref`, `engine` (`SUNBED`, `STAY`, `TABLE`, `FOOD`, `BOOKING`, `JOB`), `title`,
  `spot`, `startsAt`, `endsAt`, `status`, `total`, `paid`, `canCancelUntil`, `ticket?`.
- **Bid (to the requesting tourist):** `id`, `provider { publicId, name, rating, jobsDone,
  portfolio[] }`, `priceUnit`, `unitPrice`, `includedCount`, `extraUnitPrice`, `estimatedTotal`,
  `deliveryHours`, `message`, `status`, `counter?`.
- **Payment:** `id`, `type`, `purpose`, `provider`, `method`, `status`, `amount`, `commission`,
  `providerNet`, `externalRef`, `createdAt`. Tourist responses omit `commission` and `providerNet`.
- **Found item (public):** `ref`, `category`, `title`, `publicDescription`, `spot`, `foundOn`,
  `desk`. Never private details, private photos or questions' answers.

### WP-10/11 job checkout completion (2026-12-06)

- Photographer direct booking and bid acceptance create an unpaid `PENDING_PAYMENT` job;
  ride bid acceptance creates `PENDING_DEPOSIT` with `depositPaidMinor: 0`. These calls do not charge.
- `POST /checkout` accepts `{ kind: "photo" | "ride", request: { ref } }` for an owned job.
  It resumes the initial deposit hold or opens a ten-minute balance checkout after photo selection
  or ride completion. Amount, purpose, provider and commission come from the server.
- Photo selection saves the priced selection; a positive balance awaits checkout approval.
  A zero balance settles immediately and excess deposit is refunded. Admin resolution and the
  48-hour photo sweep prepare a positive balance for visitor approval rather than silently charging.
  `POST /rides/jobs/{ref}/settle` validates and returns the job for checkout handoff without charging.
- Both job kinds use the existing pay and sandbox approve/decline endpoints. Approval and retries
  post payment allocations, balanced ledger entries and paid audit events exactly once. Expired
  deposits cancel the unpaid job; balance expiry preserves the delivered/completed job for retry.
- Payments in receipts, admin payments, ledger and payment CSV include `purpose` (`FULL`, `DEPOSIT`,
  `BALANCE`) alongside the actual gateway `provider`. Refunds retain the reversed charge purpose
  (parent-level refunds use the latest succeeded charge unless explicitly specified by the server).
- Confirmed photo/ride job DTOs include signed tickets; ride DTOs also include payment receipts.
  Browser ticket summaries are account-scoped, refreshed on Trips/detail/checkout completion and
  removed on cancellation or account switch. A public service-worker shell opens saved QR tickets
  on full offline reload; it caches no authenticated HTML or API responses.

### Engine-wide staff scope (2026-12-07, WP-04)

Provider operational reads/writes require both membership and the owning provider's explicit
approved service type. Linked assets cannot grant a missing or revoked capability. Photography
profile/quote pricing and ride quote/fare decisions require OWNER membership. Unknown and foreign
job/bid records return 404. Whole-order operations require every line to fall within the caller's
provider/destination scope; mixed-scope orders are handled by admins. Desk `PJOB-*` lookups omit
previews, original delivery URLs and messages. Desk/provider `RIDE-*` lookups return
`{ kind: "ride_job", booking: UnifiedPortalBookingDto }`; check-in starts a confirmed ride once
inside a transaction with an audit event.

### Discovery data and maps

Destination and spot summaries expose nullable `heroMediaId` for the public media endpoint. Visitor discovery uses active API destinations and spots, including new regions without district shapes. An empty or unavailable catalogue never restores static demo offers. Service maps use the same filtered inventory as lists; where exact coordinates are absent, pins explicitly identify the associated spot.

The emergency page requests `/nearby?type=FACILITY` within 5 km and selects explicit `attributes.facilityKind` values `HOSPITAL`, `FIRST_AID[_POST]`, `LIFEGUARD[_POST]`. Destination-centred results are scoped to that destination; the visitor may explicitly use their current location instead. Public listings and directions do not promise availability or dispatch.

### Complaint acknowledgement hours

`ComplaintOwnSummaryDto` and staff responses include `acknowledgeDueAt`, snapshotted when filed or reopened. Admin settings `desk_open_hour` (0–23) and `desk_close_hour` (0–24) set a daily Asia/Dhaka shift, default 09:00–17:00. Earlier closing hours represent an overnight shift; 0–24 represents all day; identical hours and fractional hours are rejected. `complaint_ack_hours` counts only open hours. Existing complaint targets are unchanged by configuration edits.

### Planner scheduling and public sharing

`POST /tour-planner/route` accepts `availableMinutes` (30–1440, default 240), `interests` (up to six
known stop categories) and `visitMinutes` (5–240, default 30). Candidates rank by interest match,
route deviation, freshness, route progress and stable ID. Up to eight budgeted stops are scheduled
in route order. Travel time comes only from the route provider: fixture timing stays null, so the
UI explicitly asks visitors to allow additional travel time. Visit durations are visitor assumptions.
`response.schedule` contains travel/visit/total minutes, over-budget state and stop arrival offsets;
unknown timing remains null. All existing route/source metadata is retained.

Planner endpoints limit each request IP to 60 reads / 20 writes per minute by default, configured
with `TOUR_PLANNER_READ_LIMIT_PER_MIN` / `TOUR_PLANNER_WRITE_LIMIT_PER_MIN`. Excess requests return
`429 RATE_LIMITED` with `Retry-After`. Autocomplete is local-only. External providers require hybrid
mode and explicit URLs and are disabled in tests.

`POST /tour-planner/routes` requires an account and recomputes geometry and all derived values;
legacy client geometry fields are accepted for compatibility but ignored. Responses include
`expiresAt`, stored `attribution` and caller-specific `canDelete`. Public GET remains anonymous;
expired or deleted routes return 404. `DELETE /tour-planner/routes/{shareCode}` permits the creator
or admin, audits the removal and returns `{data:{deleted:true}}`. The expiry sweep removes content
at startup and every 15 minutes; ride references are cleared without deleting booking/payment rows.

### Database ride packages and fare offers

`GET /rides/packages?destination={slug}` returns active, approved RIDE package listings, their
server prices, capacity, driver options and provider review aggregates. `attributes.ridePackage`
identifies the dedicated ride-job engine rather than generic offering slots. Listing detail links
open the destination ride sheet. Prices use BDT integer minor units.

`POST /rides/packages/{slug}/book` takes `BookRidePackageInput`: future Dhaka `rideDate`/`pickupTime`,
`pickupPoint`, optional `withDriver`, `passengerCount` (1–60), `estimatedHours` (1–24) and `message`.
The server checks package capacity/options and returns a PENDING_DEPOSIT job. Send it to shared
`POST /checkout` with `{kind:"ride",request:{ref}}`. No charge is created at booking time.

`POST /rides/offers` adds `packageSlug` and `offeredFareMinor` (100–2147483647). Provider ID,
package title/vehicle/destination fields and listed fare are server-owned; obsolete client fields
are rejected. The response includes `jobRef` once accepted. Provider OWNER acceptance is atomic
and repeat-safe. Provider counters are accepted by the tourist using
`POST /rides/offers/{ref}/accept-counter`, returning the same unpaid job on retries. Fixed booking
and tourist counter acceptance support `Idempotency-Key`.

Requests expire at `bidsCloseAt`; unaccepted offers expire after 24 hours. A minute background sweep
closes them and audits once. Forty-eight hours after completion, a covered fare settles (or refunds
an overpayment); positive balances require explicit SANDBOX approval and produce an in-app notice.
Provider start/complete and pricing transitions are scoped and audited. No live gateway is enabled.
