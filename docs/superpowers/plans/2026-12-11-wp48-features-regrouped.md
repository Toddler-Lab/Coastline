# WP-48 Features Regrouped Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move the guide into `/plan` (grounded in the on-screen route by catalogue IDs), fill Trips →
Requests, move photo-job actions to the trip detail, and reduce Photographers and Get around to two
URL-driven tabs, with `/guide` redirecting.

**Architecture:** One optional `route` field on the guide chat contract, resolved server-side by a
direct bounded Prisma lookup; a pure web builder turns planner state into that field. The rest is
web-only rework of existing components that read the existing `/me` endpoints.

**Tech Stack:** Next.js App Router (read `apps/web/node_modules/next/dist/docs/` before touching
routing), React, Tailwind, NestJS + class-validator, Prisma, Vitest, Playwright.

**Spec:** [docs/superpowers/specs/2026-12-11-wp48-features-regrouped-design.md](../specs/2026-12-11-wp48-features-regrouped-design.md)

## Global Constraints

- Never trust client names, coordinates, distances or text as route context; only `spot:<uuid>` IDs.
- No invented or sample bids anywhere a visitor can see.
- The planner works with the guide closed, failing or in `FALLBACK` mode; no GPS; no implicit saves.
- Every new visitor string has EN and BN (follow `apps/web/src/lib/messages*`/`bookingCopy` patterns).
- Timestamps shown in Asia/Dhaka via existing `apps/web/src/lib/format` helpers.
- Shared components only: `Sheet`, `Tabs`/`TabLinks`, `EmptyState`/`ErrorState`, `Button`.
- Redirect rows live in `apps/web/redirects.mjs` (`V3_REDIRECTS`), one test row each.
- Commit after every task; never rewrite applied migrations (none expected here).
- Test commands: `pnpm --filter @coastline/api test -- <pattern>`, `pnpm --filter @coastline/web test -- <pattern>`,
  `pnpm --filter @coastline/web test:e2e -- <spec>`; API tests need the Docker PostgreSQL from `infra/compose.yaml`.
  Run `pnpm install` and `pnpm build:packages` once first (the worktree has no `node_modules`).

## Review Focus

1. A searched place `spot:<slug>` whose slug exists in two destinations: it must map to the spot in the
   destination the search result named, never the first slug match (Task 3 test).
2. The guide opened with no endpoints chosen: no `route` field is sent and default starter prompts
   show (Task 3 and Task 4 tests).
3. `?request=<ref>` that is unknown or not the visitor's: the view shows a "request not found" note on
   the Request tab and the form still works; no crash, no other user's data (Tasks 8 and 9 tests).
4. One of the two request sources failing in Trips → Requests: the other source still renders with an
   inline error (Task 6 test).
5. `/guide?lang=bn` keeps its query through the redirect (Task 5 Playwright check).

---

### Task 1: Guide route-context contract and DTO validation

**Files:**
- Modify: `packages/api-contracts/src/virtual-guide.ts`
- Modify: `apps/api/src/modules/virtual-guide/dto/virtual-guide.dto.ts`
- Test: `apps/api/src/modules/virtual-guide/virtual-guide.service.spec.ts` (DTO `describe` block)

**Interfaces:**
- Produces: `VIRTUAL_GUIDE_ROUTE_GEOMETRY = ['ROAD','PREVIEW','NONE'] as const`,
  `VirtualGuideRouteGeometry`, `VirtualGuideRouteContext { placeIds: string[]; unlistedPointCount: number; geometry: VirtualGuideRouteGeometry }`,
  `VirtualGuideChatRequest.route?: VirtualGuideRouteContext | null`, `SPOT_PLACE_ID_PATTERN = /^spot:[0-9a-f-]{36}$/i` exported from the contract.
  DTO class `VirtualGuideRouteContextDto` nested as `VirtualGuideChatDto.route`.

- [ ] **Step 1: Write failing DTO tests** (`plainToInstance` + `validate`, as the file already does):
  - valid: `{ placeIds: [uuidSpotId], unlistedPointCount: 0, geometry: 'ROAD' }` → 0 errors
  - `placeIds` of 13 IDs → error on `route`
  - `placeIds: ['spot:laboni-beach']` → error (slug form rejected)
  - `placeIds: ['listing:abc']` → error
  - `unlistedPointCount: 13` and `-1` and `1.5` → errors
  - `geometry: 'FLY'` → error
  - `route` omitted and `route: null` → 0 errors
- [ ] **Step 2: Run** `pnpm --filter @coastline/api test -- virtual-guide.service` → new cases FAIL.
- [ ] **Step 3: Implement** the contract types and DTO (`@IsArray @ArrayMaxSize(12) @Matches(SPOT_PLACE_ID_PATTERN, {each:true})`, `@IsInt @Min(0) @Max(12)`, `@IsIn(VIRTUAL_GUIDE_ROUTE_GEOMETRY)`, `@IsOptional @ValidateNested @Type`).
- [ ] **Step 4: Run** the same command → PASS; `pnpm build:packages` succeeds.
- [ ] **Step 5: Commit** `feat(api): guide chat accepts a route context of catalogue IDs`.

### Task 2: Resolve the route server-side and ground prompt and fallback

**Files:**
- Modify: `apps/api/src/modules/virtual-guide/virtual-guide-context.service.ts`
- Modify: `apps/api/src/modules/virtual-guide/virtual-guide.service.ts`
- Test: `apps/api/src/modules/virtual-guide/virtual-guide.service.spec.ts`

**Interfaces:**
- Consumes: `VirtualGuideRouteContext` (Task 1).
- Produces:
  - `VirtualGuideContextService.resolveRoute(route: VirtualGuideRouteContext): Promise<ResolvedGuideRoute>`
    where `ResolvedGuideRoute = { stops: Array<{ id: string; name: string; nameBn: string | null; slug: string; destinationSlug: string; destinationName: string }>; destinationSlugs: string[]; unlistedCount: number; geometry: VirtualGuideRouteGeometry }`.
  - `buildCatalogPromptContext(snapshot, destinationSlug?, route?: ResolvedGuideRoute | null): string`.

- [ ] **Step 1: Write failing tests** with the mocked Prisma already used in the spec:
  - `resolveRoute` keeps request order across `placeIds` (Prisma returns them shuffled).
  - one `findMany` call, `where: { id: { in: uuids }, isActive: true, destination: { isActive: true } }`.
  - an ID Prisma doesn't return is dropped and adds 1 to `unlistedCount` (on top of `unlistedPointCount`).
  - `destinationSlugs` are distinct, in route order (Cox's Bazar stop, Sylhet stop → `['coxs-bazar','sylhet']`).
  - prompt context with a route contains each stop name in order and a line naming every route destination; contains alerts for every route destination.
  - `geometry: 'PREVIEW'` → prompt contains an instruction not to state distance or travel time; `ROAD` → no such line.
  - `unlistedCount > 0` → prompt says how many unlisted points, and contains no coordinates.
  - `chat()` with a route that resolves to stops ignores `destinationSlug` for grounding; with a route that resolves to none, falls back to `destinationSlug`.
  - fallback reply for "what should I stop at on my route?" with a resolved route lists the stop names and suggested links include `/d/<d>/s/<slug>` for each stop.
- [ ] **Step 2: Run** `pnpm --filter @coastline/api test -- virtual-guide` → FAIL.
- [ ] **Step 3: Implement** `resolveRoute`; extend `buildCatalogPromptContext` (listings split across route destinations within the existing 16 cap); in `chat()`, resolve when `dto.route` is present, pass the result into prompt building, `buildFallbackReply` and `matchSuggestedLinks` (add a `route` parameter to each).
- [ ] **Step 4: Run** → PASS. Also `pnpm --filter @coastline/api typecheck`.
- [ ] **Step 5: Commit** `feat(api): ground the guide in the planner route`.

### Task 3: Route-context builder in the web app

**Files:**
- Create: `apps/web/src/components/planner/guide-route-context.ts`
- Test: `apps/web/src/components/planner/guide-route-context.test.ts`

**Interfaces:**
- Consumes: `RealMapPlace` (`tour-planner-map-inner.tsx`), `ListedPlannerPlaceDto` catalogue, `ComputeTourRouteResponse`, `VirtualGuideRouteContext`, `SPOT_PLACE_ID_PATTERN`.
- Produces: `buildGuideRouteContext(input: { origin: RealMapPlace | null; checkpoints: RealMapPlace[]; destination: RealMapPlace | null; catalog: ListedPlannerPlaceDto[]; routeData: ComputeTourRouteResponse | null }): VirtualGuideRouteContext | null`.

- [ ] **Step 1: Write failing tests:**
  - all three empty → `null`.
  - catalogue places `spot:<uuid>` pass through in order origin, checkpoints…, destination.
  - `spot:laboni-beach` with `subtitle: "Cox's Bazar"` maps to the catalogue entry whose `destinationName` is `Cox's Bazar` and whose `href` ends `/s/laboni-beach`; the same slug in another destination is not chosen.
  - unmatched `spot:<slug>`, Nominatim places and map pins → counted in `unlistedPointCount`, not in `placeIds`.
  - `routeData` null → `geometry: 'NONE'`; routed → `'ROAD'`; straight-line fallback → `'PREVIEW'` (use the field `TourPlannerStudio` already reads to label the preview).
- [ ] **Step 2: Run** `pnpm --filter @coastline/web test -- guide-route-context` → FAIL.
- [ ] **Step 3: Implement** the pure function.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(web): build the guide route context from planner state`.

### Task 4: Guide panel on `/plan`

**Files:**
- Modify: `apps/web/src/components/guide/virtual-guide-chat.tsx`
- Create: `apps/web/src/components/planner/planner-guide-panel.tsx`
- Modify: `apps/web/src/components/planner/tour-planner-studio.tsx`
- Modify: `apps/web/src/app/(visitor)/plan/page.tsx` (metadata mentions the guide)
- Test: `apps/web/src/components/planner/planner-guide-panel.test.tsx`, `apps/web/src/components/planner/tour-planner-studio.test.tsx`

**Interfaces:**
- Consumes: `buildGuideRouteContext` (Task 3), `sendVirtualGuideMessage` (`lib/virtual-guide-api.ts`).
- Produces: `VirtualGuideChatProps.route?: VirtualGuideRouteContext | null` (sent on every message when non-null); `PlannerGuidePanel({ open, onClose, route }: { open: boolean; onClose: () => void; route: VirtualGuideRouteContext | null })`.

- [ ] **Step 1: Write failing tests:**
  - `VirtualGuideChat` with `route` sends `{ ..., route }` in the request body; with `route` null the body has no `route` key.
  - with a non-null route, starter prompts include "What should I stop for along this route?"; without, the existing starters.
  - studio: rendering with search param `panel=guide` shows the panel (`role="complementary"` named "Nautix guide" at desktop width; `Sheet` dialog on compact); clicking **Guide** calls `router.replace` with `panel=guide` and `{ scroll: false }`; closing removes `panel` and keeps other params.
  - studio with the guide API rejecting: the route panel and map controls still render and work.
- [ ] **Step 2: Run** `pnpm --filter @coastline/web test -- planner virtual-guide-chat` → FAIL.
- [ ] **Step 3: Implement.** Read `panel` with `useSearchParams`; desktop docked right of the canvas, map interactive; compact/medium use `Sheet`. Keep the chat mounted while closed so history survives (spec leaves this to you; this is the simpler path). Guide button sits in the planner panel header.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(web): Nautix guide panel on /plan`.

### Task 5: Remove `/guide`

**Files:**
- Delete: `apps/web/src/app/(visitor)/guide/page.tsx`, `apps/web/src/components/guide/virtual-guide-drawer.tsx`
- Modify: `apps/web/redirects.mjs` (row + header comment), `apps/web/src/components/patterns/visitor-nav.tsx` (drop `/guide` from Plan `match`)
- Test: `apps/web/src/lib/redirects.test.ts`, `apps/web/e2e/redirects.spec.ts`, `apps/web/e2e/virtual-guide.spec.ts`

- [ ] **Step 1: Write failing tests:** add `['/guide', '/plan?panel=guide']` to `TABLE`; in `redirects.spec.ts`, `/guide?lang=bn` lands on a URL with `panel=guide` and `lang=bn` after a permanent redirect; rewrite `virtual-guide.spec.ts` to open `/plan?panel=guide`, send a starter prompt, see Coastline links, at 1280 (panel) and 390 (sheet).
- [ ] **Step 2: Run** `pnpm --filter @coastline/web test -- redirects` → FAIL.
- [ ] **Step 3: Implement** the deletions and the row; grep `apps/web` for `/guide'` and `virtual-guide-drawer` and fix remaining references (including a11y/responsive page lists).
- [ ] **Step 4: Run** unit tests → PASS; `pnpm --filter @coastline/web test:e2e -- redirects virtual-guide` → PASS.
- [ ] **Step 5: Commit** `feat(web): /guide redirects to the planner guide panel`.

### Task 6: Trips → Requests

**Files:**
- Create: `apps/web/src/lib/trip-requests.ts` (server loader + pure sort), `apps/web/src/components/trips/trip-request-card.tsx`
- Modify: `apps/web/src/app/(visitor)/trips/page.tsx`
- Test: `apps/web/src/lib/trip-requests.test.ts`, `apps/web/src/components/trips/trip-request-card.test.tsx`

**Interfaces:**
- Produces: `type TripRequest = { kind: 'PHOTO' | 'RIDE'; ref: string; destinationSlug: string; destinationName: string; date: string; timeWindow: string; status: string; bidCount: number; bidsCloseAt: string; createdAt: string; href: string }`;
  `loadTripRequests(userId: string): Promise<{ requests: TripRequest[]; failed: Array<'PHOTO' | 'RIDE'> }>`;
  `sortTripRequests(list: TripRequest[]): TripRequest[]`; `openRequestCount(list): number` (status `OPEN` only).
  Hrefs: `/d/<d>/photographers?tab=bids&request=<ref>`, `/d/<d>/rides?tab=request&request=<ref>`.

- [ ] **Step 1: Write failing tests:**
  - sort: `OPEN` first by `bidsCloseAt` ascending, then everything else (including `CLOSED`) by `createdAt` descending.
  - `bidCount` equals `bids.length` for both DTOs; `openRequestCount` counts only `OPEN`.
  - loader with the ride source rejecting → photo requests returned, `failed: ['RIDE']`.
  - card: open request shows "Bids close" with the Dhaka time and "3 bids"; expired request shows no closing line; link has the href above.
- [ ] **Step 2: Run** `pnpm --filter @coastline/web test -- trip-request` → FAIL.
- [ ] **Step 3: Implement**; page passes `openRequestCount` to the `requests` tab count and renders the inline `ErrorState` for `failed` sources above the list; empty state unchanged.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(web): Trips Requests lists photographer and ride requests with bid counts`.

### Task 7: Photo-job actions on the trip detail

**Files:**
- Create: `apps/web/src/components/trips/photo-job-panel.tsx`
- Modify: `apps/web/src/app/(visitor)/trips/[ref]/page.tsx` (render for `kind === 'photo'`)
- Test: `apps/web/src/components/trips/photo-job-panel.test.tsx`

**Interfaces:**
- Produces: `PhotoJobPanel({ job }: { job: PhotoJobDto })`, a client component that owns selection, messages, dispute and review using the existing `lib/photographers.ts` calls the My shoots view uses.

- [ ] **Step 1: Write failing tests:** a `DELIVERED` job shows heading "Your preview gallery", select/deselect buttons with the existing accessible names (`Select photo 21`, `Deselect photo 20`), the "N selected" count and the unlock button; a `SCHEDULED` job shows messages but no gallery; sending a message calls the job message API with the ref.
- [ ] **Step 2: Run** `pnpm --filter @coastline/web test -- photo-job-panel` → FAIL.
- [ ] **Step 3: Implement** by moving the My shoots JSX and handlers out of `marketplace.tsx` (keep labels identical so the journey selectors carry over).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(web): photo-job actions on the trip detail`.

### Task 8: Photographers: Discover and Request bids

**Files:**
- Modify: `apps/web/src/components/photographers/marketplace.tsx`, `apps/web/src/app/(visitor)/d/[destination]/[service]/page.tsx` (pass `tab`/`request` search params), `apps/web/src/app/(visitor)/become-a-provider/page.tsx`, `apps/web/src/lib/booking-copy.ts`
- Test: `apps/web/src/components/photographers/marketplace.test.tsx` (create if absent)

**Interfaces:**
- Consumes: `PhotoJobPanel` route (Task 7) as the post-accept destination when no payment is due.
- Produces: `PhotographerMarketplace` props `initialTab?: 'discover' | 'bids'`, `initialRequestRef?: string`.

- [ ] **Step 1: Write failing tests:**
  - tabs are exactly "Discover" and "Request bids"; no "My shoots", no "For photographers", no text "UI preview" or "samples".
  - switching tabs updates `?tab=` via `router.replace`.
  - `initialRequestRef` loads `GET /quote-requests/:ref` and shows its bids; a 404 shows "Request not found" and the form.
  - posting a request that rejects shows the error, keeps the form values, and renders zero offer cards.
  - accepting a bid with a deposit due goes to checkout; booking a "request only" package goes to `/trips/<ref>`.
  - `/become-a-provider` has a link "Already a photographer on Coastline? Manage your profile and bids" to `/provider/requests`.
- [ ] **Step 2: Run** `pnpm --filter @coastline/web test -- marketplace become-a-provider` → FAIL.
- [ ] **Step 3: Implement**: delete the studio and shoots views, their state and copy; remove the sample-offer fallback; wire URL tabs.
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(web): photographers Discover and Request bids tabs`.

### Task 9: Get around tabs

**Files:**
- Modify: `apps/web/src/components/rides/rides-directory.tsx`, `apps/web/src/app/(visitor)/d/[destination]/[service]/page.tsx`, `apps/web/src/lib/booking-copy.ts`
- Test: `apps/web/src/components/rides/rides-directory.test.tsx` (existing or create; use `rides-api.test-fixture.ts`)

**Interfaces:**
- Produces: `RidesDirectory` props `initialTab?: 'fixed' | 'request'`, `initialRequestRef?: string`; `?route=` still forces `request`.

- [ ] **Step 1: Write failing tests:** tab names "Fixed fares" and "Request a ride" (BN via the copy helper); `?tab=request` opens the request tab; `initialRequestRef` found in `listMyRideRequests()` is shown with its bids, an unknown ref shows "Request not found"; `initialRouteCode` still opens the request tab.
- [ ] **Step 2: Run** `pnpm --filter @coastline/web test -- rides-directory` → FAIL.
- [ ] **Step 3: Implement** (internal `'custom'` mode becomes `'request'`).
- [ ] **Step 4: Run** → PASS.
- [ ] **Step 5: Commit** `feat(web): Get around Fixed fares and Request a ride tabs`.

### Task 10: Journeys, docs and full verification

**Files:**
- Modify: `apps/web/e2e/journeys/03-photographer-marketplace.spec.ts`, `apps/web/e2e/journeys/08-tour-planner-share-route.spec.ts`, `apps/web/e2e/journeys/01-sunbed-offline-ticket.spec.ts` (only if it uses old routes), `apps/web/e2e/rides.spec.ts`, `apps/web/e2e/a11y.spec.ts`, `apps/web/e2e/responsive.spec.ts`
- Modify: `docs/implementation-plan.md` (WP-48 status; §6 follow-up row "Photographer package create/edit API and portal UI"), `docs/api.md` (chat `route`), `docs/testing.md`, `docs/design.md` §7.17 (grounding by catalogue IDs), `JOURNAL.md`

- [ ] **Step 1: Update journeys:** journey 03 uses tab "Request bids" instead of "My requests", reaches the request from Trips → Requests (asserts the bid count), and does step 7 on `/trips/<jobRef>`; journey 08 opens the Guide panel after building the route and sends the route starter prompt (fixture/`FALLBACK` mode) and sees a stop name; rides spec uses the new tab names; sunbed journey uses `/d/coxs-bazar/sunbeds`.
- [ ] **Step 2: Run** `pnpm --filter @coastline/web test:e2e` → all pass at `desktop-1280` and `mobile-360`, no retries.
- [ ] **Step 3: Run** `pnpm typecheck`, `pnpm format:check`, `pnpm test` → all pass; record counts.
- [ ] **Step 4: Update docs** listed above with the real commands and results.
- [ ] **Step 5: Commit** `docs: WP-48 features regrouped done` and report the commands and results.
