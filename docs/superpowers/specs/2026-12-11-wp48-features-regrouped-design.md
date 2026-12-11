# WP-48 Features regrouped: design

Date: 2026-12-11. Base: `3c2eed5` (WP-47 morph fix). Sources: [implementation-plan.md](../../implementation-plan.md)
§8 WP-48, [design.md](../../design.md) v3 §5.1, §6.1–6.2, §7.6–7.7, §7.10, §7.17, [ux-overhaul-plan.md](../../ux-overhaul-plan.md)
F5 and F6.

## Intent

v2 gave one question ("what should I do, and in what order?") three entry points (`/planner`, `/guide`
plus a Guide button, `/nearby`), and it put photographer setup inside a visitor page. WP-48 moves
each feature to its v3 home so a visitor finds planning in **Plan**, everything they asked for in
**Trips**, and providers find their tools in the provider portal. Done when the visitor journeys in
[testing.md](../../testing.md) pass on the new routes.

## What exists today (at `3c2eed5`)

| Piece | State |
|---|---|
| Guide button in the header | Already removed (WP-43; `app-header.test.tsx` asserts it) |
| `/guide` | Standalone page with `VirtualGuideChat`; `virtual-guide-drawer.tsx` links to it and is imported nowhere |
| `/plan` | `TourPlannerStudio`; no guide panel |
| Guide API | `POST /virtual-guide/chat` takes `message`, `history`, `destinationSlug`, `locale`; it grounds on a catalogue snapshot (spots, listings, alerts) |
| Planner catalogue places | Spots only, with IDs `spot:<spotId>`; endpoints may also be searched places or map pins with no catalogue ID |
| Trips → Requests | Tab exists; renders only an empty state |
| Request data | `GET /quote-requests/me` (`QuoteRequestDto`, `bids`) and `GET /rides/requests/me` (`RideQuoteRequestDto`, `bids`) |
| Photographers (`/d/[d]/photographers`) | `PhotographerMarketplace` with four views: Discover, Requests, My shoots, For photographers (studio) |
| Studio view | "UI preview" form (profile + package); saves nothing |
| Provider portal `/provider/requests` | Real Requests / Jobs / Profile tabs; no package create or edit API |
| My shoots view | The only UI for photo-job actions: selection, messages, dispute, review. Trips already lists photo jobs and `/trips/[ref]` shows their payment, without those actions |
| Request posting | On failure the view keeps **sample offers** ("not responses from real photographers") |
| Get around (`/d/[d]/rides`) | Tabs already exist: "Fixed-Fare Vehicles" and the custom-bid tab |
| Sunbeds | `/d/[d]/sunbeds?spot=&date=` exists; `/sunbeds/[beachPoint]` is a redirecting route handler |

## Goals

1. `/plan` carries the Nautix guide as a side panel (bottom sheet on phones), opened by
   `?panel=guide` and grounded in the route on screen.
2. `/guide` is gone and redirects permanently to `/plan?panel=guide`, keeping its query string.
3. Trips → Requests lists the visitor's photographer and ride requests with status, closing time
   and bid count.
4. The photographer studio preview leaves the visitor marketplace; photographers are sent to the
   real provider tools.
5. Photographers has two tabs, **Discover** and **Request bids**; Get around has **Fixed fares** and
   **Request a ride**.
6. The testing.md visitor journeys, the redirect tests and the affected specs pass on the new routes.

## Non-goals

- Photographer package create/edit (no API exists). Logged as a follow-up in
  implementation-plan.md §6.
- "Guide requests" in Trips: no hired-guide request exists in the product; Nautix is a chat guide.
  Requests lists photographer and ride requests only.
- Browser back reversing the card-to-hero morph (WP-47 open item).
- Portal restyling (WP-49). The sunbed picker layout itself (already built; only verified here).

## Anti-goals (a failure even if it works)

- Showing invented or sample bids to a visitor. Bids are sealed and real, or there are none.
- The API trusting place names, coordinates, distances or any text the browser sends as route
  context.
- The planner needing the guide: the panel is optional and the planner works with it closed, failed
  or in `FALLBACK` mode.
- Asking for GPS, or adding a planner save the visitor didn't ask for.

## Constraints

- AGENTS.md invariants: validate at the boundary with shared contracts; never trust client-derived
  values; timestamps stored UTC, shown Asia/Dhaka; Bangla and English for every new string.
- design.md: shared components and role tokens only; `Sheet` for the phone bottom sheet; tabs via
  the existing `Tabs`/`TabLinks`; footer stays hidden on `/plan`; motion follows the three motion
  modes.
- Redirects live in `apps/web/redirects.mjs` (`V3_REDIRECTS`), one test per row (testing.md §4.1).

## Approaches considered (guide grounding)

1. **Destination only.** Reuse the chat and send the planner's destination slug. No contract change,
   but the guide does not know the route, which misses design.md §7.17.
2. **Route by IDs.** *Chosen.* The chat request gains an optional route context made of catalogue
   place IDs; the API resolves them against its own catalogue. Meets the spec, works before saving,
   trusts nothing from the client. Costs a contract change, API validation, fallback changes, tests.
3. **Saved route share code.** Reuses the route loader but only works after a save, so opening the
   guide would silently create route records.

Studio: (A) *chosen* remove the preview and link to the real provider profile; package editing is a
follow-up. (B) build package editing now: rejected for this package, it roughly doubles WP-48.

## Design

### 1. Guide route context (contract and API)

`packages/api-contracts/src/virtual-guide.ts`:

```ts
export const VIRTUAL_GUIDE_ROUTE_GEOMETRY = ['ROAD', 'PREVIEW', 'NONE'] as const;

export interface VirtualGuideRouteContext {
  /** Catalogue IDs (`spot:<id>`) in route order: origin, checkpoints, destination. */
  placeIds: string[];
  /** Endpoints or checkpoints that were a searched place or a map pin (no catalogue ID). */
  unlistedPointCount: number;
  /** ROAD = routed geometry, PREVIEW = straight-line fallback, NONE = not computed yet. */
  geometry: (typeof VIRTUAL_GUIDE_ROUTE_GEOMETRY)[number];
}

export interface VirtualGuideChatRequest {
  // ...existing fields
  route?: VirtualGuideRouteContext | null;
}
```

- **ID form (my call).** The contract key is the catalogue form `spot:<spot UUID>` only. The planner
  also holds `spot:<slug>` for searched places that match a Coastline spot (`placeRef` from
  `nominatim-geocoding.provider.ts`); slugs are unique only per destination. The web route-context
  builder maps those to the catalogue UUID by slug + destination name from the loaded catalogue;
  anything it cannot map counts in `unlistedPointCount`. Nothing is dropped silently on the client.
- DTO validation: `placeIds` at most 12, each `spot:` + a UUID; `unlistedPointCount` integer 0–12;
  `geometry` in the enum.
- **Resolution (my call).** The service looks the route's spots up directly (one bounded query on
  the ≤12 IDs, active spots in visible destinations only), not through the guide snapshot, which
  caps spots at 60. Unknown, inactive or hidden IDs are dropped without error and counted as
  unlisted in the prompt, so the guide never claims a stop it could not resolve.
- The prompt gets the ordered stop names, and nearby listings for those spots (bounded like today's
  destination context). When the route has unlisted points the prompt says so without naming them.
  When geometry is `PREVIEW` the guide must not quote distance or time.
- **Several destinations (my call).** A route may cross destinations. The prompt covers every
  destination on the route, in route order: listings are split across them within today's bound,
  and alerts are included for all of them (safety first). `destinationSlug` is used only when the
  route resolves to no spots.
- Fallback mode: route-matching questions (the existing route regex) answer with the resolved stops
  and links to their spot pages.
- Rate limit and existing guards unchanged.

### 2. Guide panel on `/plan`

- `/plan` reads `?panel=guide`. A **Guide** button in the planner panel toggles it with
  `router.replace` (no scroll, no history entry per toggle).
- Desktop: a panel docked to the right of the map canvas; the map stays interactive. Compact and
  medium: `Sheet` as a bottom sheet. Closing removes `panel` from the URL.
- `VirtualGuideChat` gains a `route?: VirtualGuideRouteContext` prop built from planner state:
  `origin`, `checkpoints`, `destination` → `placeIds` for places whose `id` starts with `spot:`,
  the rest counted in `unlistedPointCount`; `geometry` from `routeData` (routed vs preview) or
  `NONE`. The chat sends the current context with each message.
- When a route exists, starter prompts switch to route prompts (for example "What should I stop
  for along this route?"), in EN and BN.
- Guide `PLANNER` links point at `/plan` (no change if already so).
- `/plan` metadata title/description mention the guide.

### 3. Remove `/guide`

- Delete `app/(visitor)/guide/page.tsx` and `components/guide/virtual-guide-drawer.tsx`.
- Add `{ source: '/guide', destination: '/plan?panel=guide', permanent: true }` to `V3_REDIRECTS`
  and update the comment there; drop `/guide` from the Plan nav `match`.
- `e2e/virtual-guide.spec.ts` moves to `/plan?panel=guide` (desktop panel and phone sheet).

### 4. Trips → Requests

- Server-load `/quote-requests/me` and `/rides/requests/me` with `Promise.allSettled`, like
  `loadTrips`. A failed source shows an inline error next to whatever loaded.
- **"Open" means status `OPEN` only (my call).** The API never sets a ride *request* to `CLOSED`
  (only bids); requests end as `ACCEPTED`, `CANCELLED` or `EXPIRED`. Any `CLOSED` request is grouped
  with the ended ones.
- One list, open requests first (by `bidsCloseAt` ascending), then the rest (by `createdAt`
  descending). Each card: type (Photographer / Ride), reference, destination, date and time window,
  status chip, **bid count** (`bids.length`), and "Bids close …" in Asia/Dhaka for open requests.
- The card links to where the request is managed:
  `/d/[d]/photographers?tab=bids&request=<ref>` and `/d/[d]/rides?tab=request&request=<ref>`.
  Both views load that request on arrival.
- The Requests tab label shows the count of open requests. The existing empty state stays.

### 5. Photo-job actions move to the trip detail

- Extract the My shoots actions (photo selection, messages, dispute, review) into a client
  `PhotoJobPanel` and render it on `/trips/[ref]` for `kind === 'photo'`, below the existing payment
  block. Same API calls as today.
- Remove the My shoots view. Where the marketplace switched to it (after accepting a bid or booking
  a package), go to checkout when a payment is due, otherwise to the trip (a "request only"
  photographer must approve before there is anything to pay).

### 6. Photographers and Get around tabs

- `PhotographerMarketplace` keeps two views, **Discover** and **Request bids**, driven by `?tab=`
  (`discover` default, `bids`), plus `?request=<ref>` to open an existing request.
- Remove the sample-offer fallback: when posting fails, show the error and keep the form filled; no
  offers appear until real bids arrive.
- Remove the studio view and its copy. `/become-a-provider` gets a line for photographers already on
  Coastline linking to `/provider/requests` (profile and bids).
- `RidesDirectory` tabs relabel to **Fixed fares** / **Request a ride** (EN + BN), driven by
  `?tab=` (`fixed` default, `request`) and `?request=<ref>`; `?route=` keeps opening the request tab.

### 7. Tests

- API: DTO validation (ID pattern, max counts, enum); context resolution (order kept, unknown and
  hidden IDs dropped, preview omits distance/time); fallback answer with a route.
- Web unit: route-context builder from planner state; panel open/close via URL; Trips requests
  ordering, bid count and partial failure; `PhotoJobPanel`; marketplace has no studio view and no
  sample offers; rides tab labels.
- Redirects: `/guide` → `/plan?panel=guide` permanent, query kept.
- Playwright: `virtual-guide.spec.ts` on the panel; journey 8 opens the guide with the route; the
  photographer and ride request journeys reach Trips → Requests; a11y/responsive lists drop `/guide`
  and cover `/plan?panel=guide`.

### 8. Docs

implementation-plan.md (WP-48 status, follow-up row for package editing), api.md (chat `route`
field), testing.md, design.md §7.17 (grounding by catalogue IDs), JOURNAL.md.

## Left to the builder

- Whether the chat stays mounted while the panel is closed (to keep its history) or lifts history
  into the planner.
- Panel width and the exact BN copy (following existing translations).
- How the marketplace and rides directory fetch a request by `?request=` (existing
  `GET /quote-requests/:ref`; the ride equivalent if present, otherwise from `requests/me`).
