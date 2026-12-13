# Tour Planner Redesign Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform `/plan` (and `/routes/[shareCode]`) into a flat, Coastline-themed route planner with a unified desktop sidebar, peekable mobile bottom sheet, catalog-derived starter day routes, clustered Coastline pins, one-click booking with session persistence, and full WCAG 2.2 AA + Bangla parity.

**Architecture:** Enrich `GET /tour-planner/catalog` with bookable Coastline listings and exclude vehicle rentals from route stop suggestions; build a checked-in flat MapLibre style (`OpenFreeMap` + offline fallback) with clustered pins and reduced-motion-safe route animation; split `TourPlannerStudio` into focused components (`PlannerSearchCombobox`, `PlannerPlaceCard`, `PlannerRouteTimeline`, `PlannerAlongRouteList`, `PlannerMobileSheet`) inside a viewport-locked `/plan` canvas with full EN/BN parity.

**Tech Stack:** TypeScript, NestJS + Prisma (`apps/api`), shared contracts (`packages/api-contracts`), Next.js 16 App Router + React 19 + Tailwind CSS v4 + MapLibre GL (`apps/web`), Vitest + Testing Library, Playwright + Impeccable CLI (`detect`).

**Spec:** [`docs/superpowers/specs/2026-12-13-tour-planner-redesign-design.md`](../specs/2026-12-13-tour-planner-redesign-design.md)

## Global Constraints

- **Light theme only:** `#F7F8F6` ground, `#FFFFFF` surface, `#F0F3F1` surface-alt, `#14201B` ink, `#56625C` muted, `#E2E7E4` line, `#006A4E` primary/route; never add dark styles or a theme switch.
- **No glass on content cards:** Use solid `bg-surface` and Mangrove Ink shadows (`var(--sh-1)` / `var(--sh-2)`) on sidebars, sheets, and content cards; reserve `--glass` strictly for floating bars/pills.
- **Copy & authority:** Label Coastline places `"On Coastline"` / `"Listed on Coastline"` (`কোস্টলাইনে তালিকাভুক্ত`). Never use `"Verified"` or imply government/police endorsement.
- **Data honesty:** Store/pass money as integer minor units + ISO currency; omit missing price, rating, or photo cleanly without inventing values or rendering raw GPS lat/lng.
- **Typography, touch & contrast:** Multi-word labels and helper copy must be `≥ 13px` (`text-xs` / caption); interactive mobile controls must be `≥ 44px` (`min-h-11 min-w-11`); contrast `≥ 4.5:1`.
- **Bangla parity & motion/offline safety:** Translate every visible string, unit, and `aria-label` (`t(en, bn)`); respect `prefers-reduced-motion` and `useLite()`; support zero-network fixture/CI mode; never add a Saved feature.

## Review Focus

1. **Offline / unreachable OpenFreeMap tiles** — `TourPlannerMapInner` falls back cleanly to `buildOfflinePlannerStyle()` with zero crashes or console errors (pinned in Task 2 & Task 3).
2. **Corrupt or stale `sessionStorage` route payload** — `loadPlannerSession()` catches parse/schema errors and returns `null` without crashing `/plan` (pinned in Task 5).
3. **Coastline listings with `null` price, rating, or image** — `PlannerPlaceCard` and catalog mapper omit missing fields cleanly without `৳0`, `0.0 ★`, or broken `<img>` tags (pinned in Task 1 & Task 6).
4. **Rapid route edits while an animation frame is in flight** — cancels prior `requestAnimationFrame` cleanly and keeps the ghost line visible without orphaned markers (pinned in Task 4).
5. **`prefers-reduced-motion: reduce` or `lite` mode** — disables progressive draw and `easeTo` glide immediately and switches empty-state guidance to quick-pick Coastline spot chips (pinned in Task 3, Task 4 & Task 7).
6. **Desktop `Nautix Guide` drawer & Mobile `BottomBar` clearance** — `Share with Hired Ride` never overlaps MapLibre's `+` zoom control, `fitBounds` accounts for open side panels, and mobile sheets/attribution clear `var(--bottombar-h)` (pinned in Task 3 & Task 7).

---

## File Structure

- **Contracts & API (Task 1):**
  - `packages/api-contracts/src/tour-planner.ts` — `PlannerListingType` and enriched `ListedPlannerPlaceDto` fields.
  - `apps/api/src/modules/tour-planner/tour-planner.service.ts` — `getCatalog` queries `spot`, `hotel`, `diningVenue`, `listing` with real min price & review aggregates.
  - `apps/api/src/modules/tour-planner/adapters/overpass-place-discovery.provider.ts` — canonical `/l/...` URLs and exclusion of vehicle-hire/car-rental listings from along-route stops.
- **Map Style, Pins & Animation (Tasks 2–4):**
  - `apps/web/src/components/planner/coastline-map-style.ts` (+ `.test.ts`) — `buildCoastlinePlannerStyle`, `buildOfflinePlannerStyle`, `applyPlannerMapFilter`, `matchesPlannerFilter`.
  - `apps/web/src/components/planner/route-animation.ts` (+ `.test.ts`) — `sliceLineStringByProgress`, `computeCheckpointProgresses`.
  - `apps/web/src/components/planner/tour-planner-map-inner.tsx` & `tour-planner-map.tsx` — flat `pitch: 0` map, clustered Coastline GeoJSON pins, ghost/animated route line, padding-aware `fitBounds`, mobile `BottomBar` attribution clearance.
- **Pure Helpers & Return Links (Task 5):**
  - `apps/web/src/components/planner/planner-session.ts` (+ `.test.ts`) — `sessionStorage` save/load + `withPlannerReturnQuery`.
  - `apps/web/src/components/planner/starter-routes.ts` (+ `.test.ts`) — `buildStarterRoutes` derived from real `initialCatalog.places`.
  - `apps/web/src/components/planner/planner-format.ts` (+ `.test.ts`) — localized `formatPlannerDistance`, `formatPlannerDuration`, `formatPlannerPrice`, `dedupeSearchResults`.
  - `apps/web/src/app/(visitor)/l/[listing]/page.tsx` & `book/page.tsx` — `"Back to planner"` return bar when `?from=plan`.
- **Modular Workspace & Share Views (Tasks 6–8):**
  - `apps/web/src/components/planner/planner-search-combobox.tsx` (+ `.test.tsx`) — ARIA `combobox`/`listbox`, `Esc`/arrow keys, empty state, deduplication.
  - `apps/web/src/components/planner/planner-place-card.tsx` (+ `.test.tsx`) — rich photo/price/rating card, primary **Book**, dynamic `Set as Start (A)` → `Set as End (B)` → `Add stop` CTA.
  - `apps/web/src/components/planner/planner-route-timeline.tsx` (+ `.test.tsx`) — A/Checkpoints/B timeline, **Book** links, 5s Undo on `Clear`, `Share` docked in footer.
  - `apps/web/src/components/planner/planner-along-route-list.tsx` (+ `.test.tsx`) — semantic `<button>` rows + **Book** link, deduplicated `"On Coastline"` chip, `13px+` type.
  - `apps/web/src/components/planner/planner-mobile-sheet.tsx` (+ `.test.tsx`) — single solid `bg-surface` bottom sheet (`peek`/`half`/`full`) above `BottomBar`.
  - `apps/web/src/components/patterns/site-footer.tsx` — suppress footer on `/plan` for viewport-locked canvas.
  - `apps/web/src/components/planner/tour-planner-studio.tsx` (+ `.test.tsx`) — orchestrates desktop sidebar, mobile floating bar + sheet, `lite` quick-picks, `aria-live` status, and `Nautix Guide` layout.
  - `apps/web/src/components/planner/planner-guide-panel.tsx` — fix pill scrollbar, textarea height, and duplicate `banner` landmark.
  - `apps/web/src/components/planner/share-route-sheet.tsx` & `shared-route-view.tsx` (+ `.test.tsx`) — full EN/BN parity, ride fetch timing, copy fallback, `bg-primary` badges, `"Copy to my planner"`.

---

### Task 1: Contracts & Catalog API Enrichment

**Files:**
- Modify: `packages/api-contracts/src/tour-planner.ts:125-160`
- Modify: `apps/api/src/modules/tour-planner/tour-planner.service.ts:86-143`
- Modify: `apps/api/src/modules/tour-planner/adapters/overpass-place-discovery.provider.ts:201-231`
- Test: `apps/api/src/modules/tour-planner/tour-planner.service.spec.ts`

**Interfaces:**
- Produces (`packages/api-contracts/src/tour-planner.ts`):
  - `export type PlannerListingType = 'SPOT' | 'STAY' | 'DINING' | 'ACTIVITY';`
  - `ListedPlannerPlaceDto` extended with optional `listingType?: PlannerListingType`, `fromPriceMinor?: number | null`, `currency?: string | null`, `ratingAvg?: number | null`, `ratingCount?: number | null`, `bookHref?: string | null`.

- [ ] **Step 1: Write the failing tests in `apps/api/src/modules/tour-planner/tour-planner.service.spec.ts`**

```ts
it('getCatalog includes active spots plus approved hotels, dining venues, and listings with canonical links and omits null price/rating', async () => {
  // Mock destination, spot, hotel (min room rate + reviews), diningVenue, and listing
  const res = await service.getCatalog('coxs-bazar');
  const stay = res.places.find((p) => p.listingType === 'STAY');
  const dining = res.places.find((p) => p.listingType === 'DINING');
  const activity = res.places.find((p) => p.listingType === 'ACTIVITY');

  expect(stay).toMatchObject({
    kind: 'COASTLINE_LISTING',
    href: '/l/hotel-sea-pearl',
    bookHref: '/l/hotel-sea-pearl/book',
    fromPriceMinor: 450000,
    currency: 'BDT',
  });
  expect(dining).toMatchObject({
    kind: 'COASTLINE_LISTING',
    href: '/l/dining-mermaid',
    bookHref: '/l/dining-mermaid/book',
    fromPriceMinor: null,
    ratingAvg: null,
  });
  expect(activity).toMatchObject({
    kind: 'COASTLINE_LISTING',
    href: '/l/activity-parasailing',
    bookHref: '/l/activity-parasailing',
  });
});

it('OverpassPlaceDiscoveryProvider excludes vehicle-hire listings and uses canonical /l/ URLs', async () => {
  // Verify VEHICLE / car-rental listings are excluded from along-route stops and STAY/DINING get canonical /l/hotel- /l/dining- URLs
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/api test -- tour-planner`
Expected: FAIL because `getCatalog` queries only `spot` and `OverpassPlaceDiscoveryProvider` includes vehicle listings with `/l/activity-` URLs.

- [ ] **Step 3: Update `packages/api-contracts/src/tour-planner.ts` and build contracts**

Add `PlannerListingType` and optional fields on `ListedPlannerPlaceDto`, then run `pnpm --filter @coastline/api-contracts build`.

- [ ] **Step 4: Implement enriched `getCatalog` and stop filtering**

- In `tour-planner.service.ts`, query active `spot`, active `APPROVED` `hotel` (coords from hotel or `spot`, min active room `nightlyPriceMinor`), active `APPROVED` `diningVenue`, and active `APPROVED` `listing` (visitable offerings only—exclude vehicle-hire/rental categories). Aggregate published reviews (`ratingAvg`, `ratingCount`) only when `count > 0`, else `null`. Map canonical `href` and `bookHref`.
- In `overpass-place-discovery.provider.ts`, exclude vehicle-hire/car-rental listings from along-route stop candidates (`F10`) and map `STAY` → `/l/hotel-${slug}`, `DINING` → `/l/dining-${code}`, other → `/l/activity-${slug}`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @coastline/api test -- tour-planner`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add packages/api-contracts/src/tour-planner.ts apps/api/src/modules/tour-planner/
git commit -m "feat(tour-planner): enrich catalog with bookable listings and filter non-stop rentals"
```

---

### Task 2: Coastline Flat MapLibre Style & Filter Predicates

**Files:**
- Create: `apps/web/src/components/planner/coastline-map-style.ts`
- Test: `apps/web/src/components/planner/coastline-map-style.test.ts`

**Interfaces:**
- Consumes: `ListedPlannerPlaceDto` (`@coastline/api-contracts`)
- Produces (`apps/web/src/components/planner/coastline-map-style.ts`):
  - `export type PlannerMapFilter = 'ALL' | 'COASTLINE' | 'SPOTS' | 'FOOD' | 'STAYS' | 'TRANSPORT' | 'NATURE';`
  - `export function buildCoastlinePlannerStyle(): StyleSpecification`
  - `export function buildOfflinePlannerStyle(): StyleSpecification`
  - `export function applyPlannerMapFilter(map: MapLibreMap, filter: PlannerMapFilter): void`
  - `export function matchesPlannerFilter(place: Pick<ListedPlannerPlaceDto, 'category' | 'kind' | 'listingType'>, filter: PlannerMapFilter): boolean`

- [ ] **Step 1: Write the failing tests in `apps/web/src/components/planner/coastline-map-style.test.ts`**

```ts
it('buildCoastlinePlannerStyle uses #F7F8F6 ground, Coastline ink labels, and excludes everyday POI clutter', () => {
  const style = buildCoastlinePlannerStyle();
  expect(style.sources).toHaveProperty('openmaptiles');
  const bg = style.layers.find((l) => l.id === 'background');
  expect(bg && 'paint' in bg ? bg.paint : null).toMatchObject({ 'background-color': '#F7F8F6' });
  const poiLayer = style.layers.find((l) => l.id === 'coastline-osm-poi');
  expect(JSON.stringify(poiLayer?.filter ?? '')).not.toContain('atm');
  expect(JSON.stringify(poiLayer?.filter ?? '')).not.toContain('bank');
});

it('buildOfflinePlannerStyle has zero external sources and uses #F7F8F6 ground', () => {
  const style = buildOfflinePlannerStyle();
  expect(Object.keys(style.sources)).toHaveLength(0);
  expect(style.layers.some((l) => l.id === 'background')).toBe(true);
});

it('matchesPlannerFilter filters Coastline places accurately per chip', () => {
  const stay = { category: 'FACILITY', kind: 'COASTLINE_LISTING', listingType: 'STAY' } as const;
  const spot = { category: 'TOURIST_SPOT', kind: 'GENERAL_PLACE', listingType: 'SPOT' } as const;
  expect(matchesPlannerFilter(stay, 'STAYS')).toBe(true);
  expect(matchesPlannerFilter(stay, 'FOOD')).toBe(false);
  expect(matchesPlannerFilter(stay, 'COASTLINE')).toBe(true);
  expect(matchesPlannerFilter(spot, 'SPOTS')).toBe(true);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test -- coastline-map-style.test`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `coastline-map-style.ts`**

Style OpenFreeMap vector layers (`https://tiles.openfreemap.org/planet`) with `#F7F8F6` land, soft desaturated coastal water (`#DCEAE4`), `#E2E7E4` / `#FFFFFF` roads, `#14201B` primary labels, `#56625C` secondary labels, and a filtered `coastline-osm-poi` layer (excluding shops, ATMs, banks, offices, clinics). Implement `buildOfflinePlannerStyle()`, `applyPlannerMapFilter()`, and `matchesPlannerFilter()`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- coastline-map-style.test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/coastline-map-style.ts apps/web/src/components/planner/coastline-map-style.test.ts
git commit -m "feat(tour-planner): add flat Coastline MapLibre style and POI filter predicates"
```

---

### Task 3: Clustered Coastline Pins, Flat Map & Padding-Aware `fitBounds`

**Files:**
- Modify: `apps/web/src/components/planner/tour-planner-map-inner.tsx`
- Modify: `apps/web/src/components/planner/tour-planner-map.tsx`
- Test: `apps/web/src/components/planner/tour-planner-map.test.tsx` (create focused test)

**Interfaces:**
- Consumes: `buildCoastlinePlannerStyle`, `buildOfflinePlannerStyle`, `applyPlannerMapFilter`, `matchesPlannerFilter`, `PlannerMapFilter` (Task 2); `ListedPlannerPlaceDto`, `PlannerListingType` (Task 1)
- Produces (`apps/web/src/components/planner/tour-planner-map-inner.tsx`):
  - `RealMapPlace` extended with optional `imageUrl?: string | null`, `fromPriceMinor?: number | null`, `currency?: string | null`, `ratingAvg?: number | null`, `ratingCount?: number | null`, `bookHref?: string | null`, `listingType?: PlannerListingType`.
  - `TourPlannerMapProps` extended with `catalogPlaces?: ListedPlannerPlaceDto[]`, `mapFilter?: PlannerMapFilter`, `hoveredStopId?: string | null`, `reducedMotion?: boolean`, `loadingRoute?: boolean`, `leftInsetPx?: number`, `rightInsetPx?: number`, `bottomInsetPx?: number`.

- [ ] **Step 1: Write failing tests in `apps/web/src/components/planner/tour-planner-map.test.tsx`**

Test that `TourPlannerMap` renders its `lite` fallback without mentioning "3D map", and verify a pure helper `computeFitBoundsPadding({ leftInsetPx, rightInsetPx, bottomInsetPx })` reserves clearance for open desktop sidebars/Guide drawers and mobile bottom sheets.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test -- tour-planner-map.test`
Expected: FAIL

- [ ] **Step 3: Update `tour-planner-map.tsx` and `tour-planner-map-inner.tsx`**

- Remove `PLANNER_PITCH = 50`, `addTerrainToStyle`, `SATELLITE_STYLE`, and the `Map | Satellite` toggle (`F1`, `F6`). Initialize with `pitch: 0`, `maxPitch: 0`, `buildOfflinePlannerStyle()`, then switch to `buildCoastlinePlannerStyle()` with error fallback to offline style.
- Replace legacy `#0e6e6a` / `#16a34a` / `#e11d48` / `#e8a93a` colors with Coastline tokens (`#006A4E` Flag Green route & Start, `#1C7A43` ok, `#B8152E` danger) (`F2`).
- Add clustered GeoJSON source `coastline-places` (`cluster: true`, `clusterMaxZoom: 13`, `clusterRadius: 44`) filtered by `matchesPlannerFilter(place, mapFilter)` (`F3`). Cluster clicks zoom in; unclustered pin clicks call `onClickMapPlace` with full `RealMapPlace` metadata.
- Pass `computeFitBoundsPadding` into `map.fitBounds` so route endpoints never clip behind desktop sidebar or open `Nautix Guide` drawer (`F5`).
- Add CSS/style offset on `.maplibregl-ctrl-bottom-right` / `.maplibregl-ctrl-bottom-left` on `<1024px` (`bottom: calc(var(--bottombar-h) + 16px)`) so MapLibre attribution never hides behind `BottomBar` (`F6`).
- Update `TourPlannerMap` lite-mode message to omit "3D map".

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- tour-planner-map.test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/tour-planner-map.tsx apps/web/src/components/planner/tour-planner-map-inner.tsx apps/web/src/components/planner/tour-planner-map.test.tsx
git commit -m "feat(tour-planner): switch to flat Coastline map, clustered pins, and drawer-aware bounds"
```

---

### Task 4: Route Draw Animation, Ghost Line & Timeline ↔ Map Sync

**Files:**
- Create: `apps/web/src/components/planner/route-animation.ts`
- Test: `apps/web/src/components/planner/route-animation.test.ts`
- Modify: `apps/web/src/components/planner/tour-planner-map-inner.tsx`

**Interfaces:**
- Produces (`apps/web/src/components/planner/route-animation.ts`):
  - `export function sliceLineStringByProgress(coords: [number, number][], progress: number): [number, number][]`
  - `export function computeCheckpointProgresses(routeCoords: [number, number][], checkpoints: Array<{ id: string; latitude: number; longitude: number }>): Record<string, number>`

- [ ] **Step 1: Write the failing tests in `apps/web/src/components/planner/route-animation.test.ts`**

```ts
it('sliceLineStringByProgress slices coordinates smoothly by cumulative distance', () => {
  const coords: [number, number][] = [[91.97, 21.42], [91.98, 21.42], [91.99, 21.42]];
  expect(sliceLineStringByProgress(coords, 0)).toEqual([]);
  expect(sliceLineStringByProgress(coords, 1)).toEqual(coords);
  const mid = sliceLineStringByProgress(coords, 0.5);
  expect(mid.length).toBeGreaterThanOrEqual(2);
  expect(mid[mid.length - 1]![0]).toBeCloseTo(91.98, 2);
});

it('computeCheckpointProgresses returns ordered 0..1 progress along route', () => {
  const coords: [number, number][] = [[91.97, 21.42], [91.99, 21.42]];
  const res = computeCheckpointProgresses(coords, [{ id: 'cp1', latitude: 21.42, longitude: 91.98 }]);
  expect(res.cp1).toBeGreaterThan(0.4);
  expect(res.cp1).toBeLessThan(0.6);
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test -- route-animation.test`
Expected: FAIL with module not found.

- [ ] **Step 3: Implement `route-animation.ts` and wire into `tour-planner-map-inner.tsx`**

- Implement `sliceLineStringByProgress` and `computeCheckpointProgresses`.
- In `tour-planner-map-inner.tsx`, add `coastline-planner-route-ghost` (dashed `#006A4E`, opacity `0.32`) while `loadingRoute` is true; animate `sliceLineStringByProgress` over ~550 ms via `requestAnimationFrame` when `!reducedMotion` (cancelling any prior `rafId` on rapid edits/unmount); highlight hovered/reordered markers and call `easeTo` when `!reducedMotion`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- route-animation.test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/route-animation.ts apps/web/src/components/planner/route-animation.test.ts apps/web/src/components/planner/tour-planner-map-inner.tsx
git commit -m "feat(tour-planner): add ghost line, progressive route draw, and timeline map sync"
```

---

### Task 5: Session Persistence, Starter Routes, Localized Formatters & `"Back to planner"` Links

**Files:**
- Create: `apps/web/src/components/planner/planner-session.ts`
- Create: `apps/web/src/components/planner/starter-routes.ts`
- Create: `apps/web/src/components/planner/planner-format.ts`
- Test: `apps/web/src/components/planner/planner-session.test.ts`
- Test: `apps/web/src/components/planner/starter-routes.test.ts`
- Modify: `apps/web/src/app/(visitor)/l/[listing]/page.tsx`
- Modify: `apps/web/src/app/(visitor)/l/[listing]/book/page.tsx`

**Interfaces:**
- Produces:
  - `planner-session.ts`: `PlannerSessionState`, `loadPlannerSession(storage?: Storage)`, `savePlannerSession(state, storage?: Storage)`, `withPlannerReturnQuery(href: string)`.
  - `starter-routes.ts`: `StarterDayRoute`, `buildStarterRoutes(destinationSlug: string, places: ListedPlannerPlaceDto[]): StarterDayRoute[]`.
  - `planner-format.ts`: `formatPlannerDistance(meters, lang)`, `formatPlannerDuration(seconds, lang)`, `formatPlannerPrice(minor, currency, lang)`, `dedupeSearchResults(results)`.

- [ ] **Step 1: Write failing tests in `planner-session.test.ts` and `starter-routes.test.ts`**

- `loadPlannerSession` returns `null` safely on corrupt JSON or invalid shapes; `savePlannerSession` + `loadPlannerSession` round-trips route state; `withPlannerReturnQuery` appends `?from=plan`.
- `buildStarterRoutes` returns 1–2 routes for `coxs-bazar` / `sylhet` when matching catalog places exist, and omits any route whose endpoints are missing from `places` (never inventing coordinates).
- `formatPlannerDistance` / `formatPlannerDuration` localize units to Bangla when `lang === 'bn'`; `dedupeSearchResults` collapses duplicate names within ~150m (`F18`).

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @coastline/web test -- planner-session.test starter-routes.test`
Expected: FAIL

- [ ] **Step 3: Implement `planner-session.ts`, `starter-routes.ts`, `planner-format.ts`, and `"Back to planner"` links**

- Implement the three pure modules cleanly.
- In `apps/web/src/app/(visitor)/l/[listing]/page.tsx` (add `searchParams?: Promise<Record<string, string | string[] | undefined>>`) and `apps/web/src/app/(visitor)/l/[listing]/book/page.tsx`, render a `"Back to planner"` (`প্ল্যানারে ফিরে যান`) `<Link href="/plan">` bar when `from === 'plan'`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- planner-session.test starter-routes.test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/planner-session.ts apps/web/src/components/planner/planner-session.test.ts apps/web/src/components/planner/starter-routes.ts apps/web/src/components/planner/starter-routes.test.ts apps/web/src/components/planner/planner-format.ts apps/web/src/app/\(visitor\)/l/\[listing\]/
git commit -m "feat(tour-planner): add session restore, catalog starter routes, localized formatters, and Back to planner links"
```

---

### Task 6: Modular Workspace Components (Search, Place Card, Timeline, Along-Route List)

**Files:**
- Create: `apps/web/src/components/planner/planner-search-combobox.tsx`
- Create: `apps/web/src/components/planner/planner-place-card.tsx`
- Create: `apps/web/src/components/planner/planner-route-timeline.tsx`
- Create: `apps/web/src/components/planner/planner-along-route-list.tsx`
- Test: `apps/web/src/components/planner/planner-workspace-components.test.tsx`

**Interfaces:**
- Consumes: `RealMapPlace` (Task 3), `withPlannerReturnQuery` (Task 5), `formatPlannerDistance`, `formatPlannerDuration`, `formatPlannerPrice` (Task 5), `TourCheckpointDto`, `TourStopCandidateDto`, `TourStopCategory`.
- Produces clean, focused components using solid `bg-surface` (no glass on content cards, `F15`), `13px+` (`text-xs` / `text-body-sm`) typography (`F27`), and `min-h-11 min-w-11` mobile touch targets (`F14`).

- [ ] **Step 1: Write failing tests in `planner-workspace-components.test.tsx`**

- `PlannerSearchCombobox`: supports `role="combobox"`, `ArrowDown`/`Enter`/`Esc` keyboard selection, and renders `"No matching places found"` when `query.trim().length >= 2 && !searching && results.length === 0` (`F13`, `F18`).
- `PlannerPlaceCard`: omits raw GPS lat/lng; shows photo, `"On Coastline"` badge, real price/rating when non-null (omitting when null), primary **Book** link (`?from=plan`), and highlights the honest next route action (`Set as Start (A)` when origin empty → `Set as End (B)` when origin set → `Add stop` when both exist; disabled with `"Already in route"` or `"Maximum 10 stops reached"`) (`F8`, `F9`, `F23`).
- `PlannerRouteTimeline`: renders A/Checkpoints/B with compact **Book** links (`F24`), localized units (`F11`), `Clear` + 5s Undo banner (`F20`), and docked `Share with Hired Ride` in footer (`F5`, `F21`).
- `PlannerAlongRouteList`: renders semantic `<button>` stop rows (no `<li onClick>`), separate **Book** link, deduplicated `"On Coastline"` chip, and `13px+` text (`F13`, `F16`, `F27`).

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test -- planner-workspace-components.test`
Expected: FAIL

- [ ] **Step 3: Implement the four modular components**

Ensure zero `text-[10px]` / `text-[11px]` classes, zero `nested-cards` dashed-box wrappers (`F29`), Mangrove Ink shadows only (`shadow-[var(--sh-2)]`), and full EN/BN parity (`F11`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- planner-workspace-components.test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/planner-search-combobox.tsx apps/web/src/components/planner/planner-place-card.tsx apps/web/src/components/planner/planner-route-timeline.tsx apps/web/src/components/planner/planner-along-route-list.tsx apps/web/src/components/planner/planner-workspace-components.test.tsx
git commit -m "feat(tour-planner): add accessible search, place card, timeline, and stop list components"
```

---

### Task 7: Unified Desktop Sidebar, Peekable Mobile Sheet, Viewport Lock & Guide Drawer Fixes

**Files:**
- Create: `apps/web/src/components/planner/planner-mobile-sheet.tsx`
- Modify: `apps/web/src/components/patterns/site-footer.tsx`
- Modify: `apps/web/src/components/planner/planner-guide-panel.tsx`
- Modify: `apps/web/src/components/planner/tour-planner-studio.tsx`
- Modify: `apps/web/src/components/planner/tour-planner-studio.test.tsx`

**Interfaces:**
- Consumes: Task 2 (`PlannerMapFilter`), Task 3 (`TourPlannerMap`), Task 5 (`loadPlannerSession`, `savePlannerSession`, `buildStarterRoutes`), Task 6 components.

- [ ] **Step 1: Update `tour-planner-studio.test.tsx` with failing tests**

- Renders all 7 floating map filter chips (`All`, `On Coastline`, `Spots`, `Food`, `Stays`, `Transport`, `Nature`).
- Restores route from `sessionStorage` on mount and persists updates.
- Renders curated starter day routes in the empty state and populates Start/Checkpoints/End in one tap.
- In `lite` / Save-Data mode (`data-scene-state="off"`), renders quick-pick Coastline spot chips instead of *"Click labels on the map"* (`F26`).
- Announces route/stop updates in an `aria-live="polite"` region (`F13`) and keeps destination `tablist` arrow-key navigable with `aria-controls`.
- Renders a single peekable `PlannerMobileSheet` on compact screens and does not render any floating top-right `Share with Hired Ride` button (`F4`, `F5`).

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test -- tour-planner-studio.test`
Expected: FAIL

- [ ] **Step 3: Implement `PlannerMobileSheet`, `SiteFooter` `/plan` suppression, `PlannerGuidePanel` fixes, and refactored `TourPlannerStudio`**

- In `site-footer.tsx`, return `null` when `usePathname() === '/plan'` so `/plan` has zero outer page scroll under `AppHeader` (`F12`).
- In `planner-mobile-sheet.tsx`, build a single solid `bg-surface` sheet (`peek` / `half` / `full`) anchored above `calc(var(--bottombar-h) + env(safe-area-inset-bottom))` with 44px+ drag/toggle controls (`F4`, `F6`, `F14`).
- In `planner-guide-panel.tsx`, hide pill scrollbar chrome, ensure comfortable textarea height, and avoid duplicate `role="banner"` (`F22`).
- In `tour-planner-studio.tsx`, compose the solid `bg-surface` `396px` desktop sidebar (`lg+`), compact floating mobile top search + chip strip (`<lg`, no native scrollbar chrome, `F17`), floating map filter chips, `PlannerPlaceCard`, `StarterDayRoutes`, `lite` quick-picks (`F26`), `aria-live="polite"`, and pass `leftInsetPx` / `rightInsetPx` / `bottomInsetPx` to `TourPlannerMap` (`F5`).

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- tour-planner-studio.test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/planner-mobile-sheet.tsx apps/web/src/components/patterns/site-footer.tsx apps/web/src/components/planner/planner-guide-panel.tsx apps/web/src/components/planner/tour-planner-studio.tsx apps/web/src/components/planner/tour-planner-studio.test.tsx
git commit -m "feat(tour-planner): unify desktop sidebar, mobile bottom sheet, viewport lock, and starter routes"
```

---

### Task 8: Share Route Sheet & Shared Route View Polish + Bangla Parity

**Files:**
- Modify: `apps/web/src/components/planner/share-route-sheet.tsx`
- Modify: `apps/web/src/components/planner/shared-route-view.tsx`
- Test: `apps/web/src/components/planner/share-route-views.test.tsx` (create)

**Interfaces:**
- Consumes: `savePlannerSession` (Task 5), `formatPlannerDistance`, `formatPlannerDuration` (Task 5).

- [ ] **Step 1: Write failing tests in `share-route-views.test.tsx`**

- `ShareRouteSheet`: does not show `"No active hired rides yet"` before `savedRoute` exists or while rides are loading (`F19`), surfaces visible clipboard copy error feedback (`F19`), and renders Bangla strings when `lang === 'bn'` (`F11`).
- `SharedRouteView`: uses `bg-primary` (never `bg-info`) for checkpoint badges, groups metadata cleanly inside the header card, renders Bangla strings when `lang === 'bn'`, and includes a `"Copy to my planner"` action that saves the route to `sessionStorage` and navigates to `/plan` (`F25`).

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test -- share-route-views.test`
Expected: FAIL

- [ ] **Step 3: Update `share-route-sheet.tsx` and `shared-route-view.tsx`**

Translate every string via `t(en, bn)`, fix ride fetch/loading state and copy error handling, align checkpoint badges to `bg-primary`, group header metadata, and add `"Copy to my planner"`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- share-route-views.test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/share-route-sheet.tsx apps/web/src/components/planner/shared-route-view.tsx apps/web/src/components/planner/share-route-views.test.tsx
git commit -m "feat(tour-planner): polish ShareRouteSheet and SharedRouteView with full Bangla parity"
```

---

### Task 9: Full Verification, Impeccable Detect & Playwright E2E / A11y

**Files:**
- Modify: `apps/web/e2e/journeys/` (update/add planner journey coverage for flat map, filter chips, starter route, mobile sheet, `Book` + `Back to planner`)

- [ ] **Step 1: Build shared contracts and run API + Web unit/integration tests**

Run:
```bash
pnpm --filter @coastline/api-contracts build
pnpm --filter @coastline/api test -- tour-planner
pnpm --filter @coastline/web test -- planner
```
Expected: All suites PASS.

- [ ] **Step 2: Run Impeccable detector on source and live viewports (`1440×900` and `390×844`)**

Run (from `apps/web`):
```powershell
& "C:\Users\BBB#12\.agents\skills\impeccable\scripts\impeccable.cmd" detect --json "src/app/(visitor)/plan" "src/components/planner"
& "C:\Users\BBB#12\.agents\skills\impeccable\scripts\impeccable.cmd" detect --json "http://localhost:3000/plan" --viewport 1440x900
& "C:\Users\BBB#12\.agents\skills\impeccable\scripts\impeccable.cmd" detect --json "http://localhost:3000/plan" --viewport 390x844
```
Expected: Zero `nested-cards`, zero `tiny-text` / `low-contrast` on Coastline elements, zero `design-system-font-size` warnings on prose/labels.

- [ ] **Step 3: Run Playwright planner + a11y checks**

Run: `pnpm --filter @coastline/web exec playwright test --grep "planner|plan"` (with `TOUR_PLANNER_MODE=fixture`).
Expected: PASS at desktop and mobile (`390×844`) with zero console/page errors and zero critical/serious axe violations.

- [ ] **Step 4: Commit E2E updates**

```bash
git add apps/web/e2e/
git commit -m "test(tour-planner): verify redesigned flat map, mobile sheet, starter routes, and booking flow"
```
