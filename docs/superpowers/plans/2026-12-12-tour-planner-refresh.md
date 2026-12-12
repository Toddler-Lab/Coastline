# Tour Planner Refresh Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Transform `/plan` into a flat, Coastline-themed vector route planner with category filter chips, clustered Coastline badge pins, rich place cards with one-click booking and `sessionStorage` route restore, and reduced-motion-safe route/timeline animations.

**Architecture:** Enrich `GET /tour-planner/catalog` with approved bookable Coastline hotels, dining venues, and activity listings; build a checked-in flat MapLibre style (`OpenFreeMap` vector tiles + offline flat fallback) with clustered Coastline GeoJSON pins and style-level POI filtering; add pure animation/session helpers and wire them into `TourPlannerMapInner`, `TourPlannerStudio`, and `/l/[listing]` return links.

**Tech Stack:** TypeScript, NestJS + Prisma (`apps/api`), shared contracts (`packages/api-contracts`), Next.js 16 App Router + React 19 + Tailwind CSS v4 + MapLibre GL (`apps/web`), Vitest + Testing Library, Playwright.

**Spec:** [`docs/superpowers/specs/2026-12-12-tour-planner-refresh-design.md`](../specs/2026-12-12-tour-planner-refresh-design.md)

## Global Constraints

- **Light theme only:** Use `#F7F8F6` ground, `#FFFFFF` surface, `#F0F3F1` surface-alt, `#14201B` ink, `#56625C` muted, `#E2E7E4` line, `#006A4E` primary/route; never add dark styles or a theme switch.
- **Copy & authority:** Label Coastline places `"On Coastline"` / `"Listed on Coastline"` (`কোস্টলাইনে তালিকাভুক্ত`). Never use `"Verified"` or imply government/official endorsement.
- **Data honesty:** Store/pass money as integer minor units + ISO currency; never invent prices, ratings, opening hours, or travel times. Omit missing fields cleanly.
- **Motion & accessibility:** Respect `prefers-reduced-motion` and `useLite()`; keep full keyboard navigation and the accessible ordered stop-list alternative; meet WCAG 2.2 AA.
- **Offline & fixture safety:** All planner tests and fixture mode must work with zero external network (flat offline fallback style when OpenFreeMap tiles are unreachable).
- **No Saved feature:** Do not add any Saved/bookmarking functionality.

## Review Focus

1. **Offline / unreachable OpenFreeMap tiles** (fixture mode or CI) — falls back cleanly to `buildOfflinePlannerStyle()` with zero console errors or crashes (pinned in Task 2 & Task 3).
2. **Corrupt or stale `sessionStorage` route payload** — `loadPlannerSession` catches parse/schema errors and returns `null` safely without crashing `/plan` (pinned in Task 5).
3. **Coastline listings with missing `fromPriceMinor`, `ratingAvg`, or `imageUrl`** — place card and catalog mapper omit missing fields cleanly, never rendering `৳0`, `0.0 ★`, or broken `<img>` tags (pinned in Task 1 & Task 5).
4. **Rapid route edits while a previous route animation is running** — cancels the prior `requestAnimationFrame` cleanly, keeps the ghost line visible while fetching, and never leaves orphaned markers or half-drawn lines (pinned in Task 4).
5. **`prefers-reduced-motion: reduce` or `lite` mode** — skips progressive line draw and `easeTo` camera glide immediately while keeping full route, list, and booking functionality (pinned in Task 3 & Task 4).

---

### Task 1: Contracts & Catalog API Enrichment

**Files:**
- Modify: `packages/api-contracts/src/tour-planner.ts`
- Modify: `apps/api/src/modules/tour-planner/tour-planner.service.ts:86-143`
- Modify: `apps/api/src/modules/tour-planner/adapters/overpass-place-discovery.provider.ts:201-231`
- Test: `apps/api/src/modules/tour-planner/tour-planner.service.spec.ts`

**Interfaces:**
- Produces (`packages/api-contracts/src/tour-planner.ts`):
  - `PlannerListingType = 'SPOT' | 'STAY' | 'DINING' | 'ACTIVITY'`
  - `ListedPlannerPlaceDto` extended with optional `listingType?: PlannerListingType`, `fromPriceMinor?: number | null`, `currency?: string | null`, `ratingAvg?: number | null`, `ratingCount?: number | null`, `bookHref?: string | null`

- [ ] **Step 1: Write the failing tests in `apps/api/src/modules/tour-planner/tour-planner.service.spec.ts`**

```ts
it('getCatalog includes active spots plus approved hotels, dining venues, and listings with canonical links and omits missing price/rating', async () => {
  // Mock prisma.destination, spot, hotel (with min room rate + reviews), diningVenue, and listing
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
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/api test -- tour-planner.service.spec`
Expected: FAIL because `getCatalog` currently queries only `spot` and does not populate `listingType`, `bookHref`, `fromPriceMinor`, `currency`, `ratingAvg`, or `ratingCount`.

- [ ] **Step 3: Update `packages/api-contracts/src/tour-planner.ts` and build contracts**

Add `PlannerListingType` and the optional fields on `ListedPlannerPlaceDto`, then run `pnpm --filter @coastline/api-contracts build`.

- [ ] **Step 4: Implement enriched `getCatalog` and canonical listing URLs**

In `apps/api/src/modules/tour-planner/tour-planner.service.ts`:
- Query active `spot`, active `APPROVED` `hotel` (with coordinates from hotel or its `spot`, min active room `nightlyPriceMinor`), active `APPROVED` `diningVenue` (with coordinates from venue or its `spot`), and active `APPROVED` `listing` (non-STAY/non-DINING with valid coordinates).
- Aggregate published review ratings (`ratingAvg`, `ratingCount`) only when `count > 0`; otherwise `null`. Never emit `0` for missing price or rating.
- Map canonical `href` and `bookHref`:
  - `STAY` → `href: /l/hotel-${slug}`, `bookHref: /l/hotel-${slug}/book`
  - `DINING` → `href: /l/dining-${code.toLowerCase()}`, `bookHref: /l/dining-${code.toLowerCase()}/book`
  - `ACTIVITY` → `href: /l/activity-${slug}`, `bookHref: /l/activity-${slug}`
- In `apps/api/src/modules/tour-planner/adapters/overpass-place-discovery.provider.ts`, map `listing.type === 'STAY'` / `'DINING'` / other to canonical `/l/...` URLs instead of hardcoding `/l/activity-${listing.slug}`.

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @coastline/api test -- tour-planner`
Expected: PASS

- [ ] **Step 6: Commit**

```bash
git add packages/api-contracts/src/tour-planner.ts apps/api/src/modules/tour-planner/
git commit -m "feat(tour-planner): enrich catalog with bookable Coastline listings"
```

---

### Task 2: Coastline Flat MapLibre Style & Filter Predicate Builder

**Files:**
- Create: `apps/web/src/components/planner/coastline-map-style.ts`
- Test: `apps/web/src/components/planner/coastline-map-style.test.ts`

**Interfaces:**
- Consumes: `ListedPlannerPlaceDto` (`@coastline/api-contracts`)
- Produces (`apps/web/src/components/planner/coastline-map-style.ts`):
  - `PlannerMapFilter = 'ALL' | 'COASTLINE' | 'SPOTS' | 'FOOD' | 'STAYS' | 'TRANSPORT' | 'NATURE'`
  - `buildCoastlinePlannerStyle(): StyleSpecification`
  - `buildOfflinePlannerStyle(): StyleSpecification`
  - `applyPlannerMapFilter(map: MapLibreMap, filter: PlannerMapFilter): void`
  - `matchesPlannerFilter(place: Pick<ListedPlannerPlaceDto, 'category' | 'kind' | 'listingType'>, filter: PlannerMapFilter): boolean`

- [ ] **Step 1: Write the failing tests in `apps/web/src/components/planner/coastline-map-style.test.ts`**

```ts
it('buildCoastlinePlannerStyle uses Coastline light ground and excludes everyday POI clutter', () => {
  const style = buildCoastlinePlannerStyle();
  expect(style.sources).toHaveProperty('openmaptiles');
  const bg = style.layers.find((l) => l.id === 'background');
  expect(bg && 'paint' in bg ? bg.paint : null).toMatchObject({ 'background-color': '#F7F8F6' });
  const poiLayer = style.layers.find((l) => l.id === 'coastline-osm-poi');
  expect(JSON.stringify(poiLayer?.filter ?? '')).not.toContain('atm');
});

it('buildOfflinePlannerStyle has zero external tile sources and uses #F7F8F6 ground', () => {
  const style = buildOfflinePlannerStyle();
  expect(Object.keys(style.sources)).toHaveLength(0);
  expect(style.layers.some((l) => l.id === 'background')).toBe(true);
});

it('matchesPlannerFilter filters Coastline places by chip accurately', () => {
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

- Build `buildCoastlinePlannerStyle()` targeting OpenFreeMap vector tiles (`https://tiles.openfreemap.org/planet`), styled with Coastline tokens (`#F7F8F6` background, soft desaturated water, `#E2E7E4` / `#FFFFFF` roads, `#14201B` / `#56625C` labels).
- Keep orientation layers (`place` towns/areas, `transportation_name`, `water_name`, beaches/landmarks) always visible.
- Restrict `coastline-osm-poi` to tourist-relevant classes (`restaurant`, `cafe`, `hotel`, `lodging`, `park`, `beach`, `museum`, `monument`, `viewpoint`, `bus_station`, `ferry_terminal`, `aerodrome`, `railway_station`), excluding shops, ATMs, banks, offices, and clinics.
- Implement `buildOfflinePlannerStyle()` with zero external sources and `#F7F8F6` background.
- Implement `applyPlannerMapFilter(map, filter)` to set visibility/filter on `coastline-osm-poi` (`none` when `filter === 'COASTLINE'`, category-filtered otherwise) and `matchesPlannerFilter` for Coastline GeoJSON features.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- coastline-map-style.test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/coastline-map-style.ts apps/web/src/components/planner/coastline-map-style.test.ts
git commit -m "feat(tour-planner): add Coastline flat MapLibre style and filter predicates"
```

---

### Task 3: Clustered Coastline Badge Pins & Flat Map Component

**Files:**
- Modify: `apps/web/src/components/planner/tour-planner-map-inner.tsx`
- Modify: `apps/web/src/components/planner/tour-planner-map.tsx`

**Interfaces:**
- Consumes: `buildCoastlinePlannerStyle`, `buildOfflinePlannerStyle`, `applyPlannerMapFilter`, `matchesPlannerFilter`, `PlannerMapFilter` (Task 2); `ListedPlannerPlaceDto` (Task 1)
- Produces (`RealMapPlace` & `TourPlannerMapProps` in `tour-planner-map-inner.tsx`):
  - `RealMapPlace` extended with optional `imageUrl?: string | null`, `fromPriceMinor?: number | null`, `currency?: string | null`, `ratingAvg?: number | null`, `ratingCount?: number | null`, `bookHref?: string | null`, `listingType?: PlannerListingType`
  - `TourPlannerMapProps` extended with `catalogPlaces?: ListedPlannerPlaceDto[]`, `mapFilter?: PlannerMapFilter`, `hoveredStopId?: string | null`, `reducedMotion?: boolean`, `loadingRoute?: boolean`

- [ ] **Step 1: Write/update unit test for `TourPlannerMap` lite-mode fallback and flat props**

Add a test verifying `TourPlannerMap` renders its accessible list fallback copy without referencing "3D map" when `useSceneGate` returns `'off'`, and passes `mapFilter` / `catalogPlaces` cleanly.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test -- tour-planner-studio.test`
Expected: FAIL on updated copy / prop expectations.

- [ ] **Step 3: Update `tour-planner-map.tsx` and `tour-planner-map-inner.tsx`**

- Remove `PLANNER_PITCH = 50`, `addTerrainToStyle`, `SATELLITE_STYLE`, and the `Map | Satellite` toggle; initialize `MapLibreMap` with `pitch: 0`, `maxPitch: 0`, and `style: buildOfflinePlannerStyle()`, then swap to `buildCoastlinePlannerStyle()` (catching tile/style errors cleanly back to `buildOfflinePlannerStyle()`).
- Add a clustered GeoJSON source (`coastline-places`, `cluster: true`, `clusterMaxZoom: 13`, `clusterRadius: 44`) filtered by `matchesPlannerFilter(place, mapFilter)`:
  - Cluster circles (`#006A4E` fill, `#FFFFFF` count) that zoom in (`getClusterExpansionZoom`) on click.
  - Unclustered category-coloured badge pins + name chip that call `onClickMapPlace` with full `RealMapPlace` metadata (`imageUrl`, `fromPriceMinor`, `currency`, `ratingAvg`, `ratingCount`, `bookHref`, `href`, `listingType`).
- Call `applyPlannerMapFilter(map, mapFilter)` whenever `styleLoaded` or `mapFilter` changes.
- Update `TourPlannerMap` lite-mode message in `tour-planner-map.tsx` to omit "3D map".

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- tour-planner`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/tour-planner-map.tsx apps/web/src/components/planner/tour-planner-map-inner.tsx
git commit -m "feat(tour-planner): switch to flat Coastline map with clustered badge pins"
```

---

### Task 4: Route Draw Animation, Ghost Line & Timeline ↔ Map Sync

**Files:**
- Create: `apps/web/src/components/planner/route-animation.ts`
- Test: `apps/web/src/components/planner/route-animation.test.ts`
- Modify: `apps/web/src/components/planner/tour-planner-map-inner.tsx`

**Interfaces:**
- Produces (`apps/web/src/components/planner/route-animation.ts`):
  - `sliceLineStringByProgress(coords: [number, number][], progress: number): [number, number][]`
  - `computeCheckpointProgresses(routeCoords: [number, number][], checkpoints: Array<{ id: string; latitude: number; longitude: number }>): Record<string, number>`

- [ ] **Step 1: Write the failing tests in `apps/web/src/components/planner/route-animation.test.ts`**

```ts
it('sliceLineStringByProgress returns empty/partial/full coordinates smoothly by distance', () => {
  const coords: [number, number][] = [[91.97, 21.42], [91.98, 21.42], [91.99, 21.42]];
  expect(sliceLineStringByProgress(coords, 0)).toEqual([]);
  expect(sliceLineStringByProgress(coords, 1)).toEqual(coords);
  const mid = sliceLineStringByProgress(coords, 0.5);
  expect(mid.length).toBeGreaterThanOrEqual(2);
  expect(mid[mid.length - 1]![0]).toBeCloseTo(91.98, 2);
});

it('computeCheckpointProgresses orders checkpoints along route from 0 to 1', () => {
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

- Implement `sliceLineStringByProgress` and `computeCheckpointProgresses` using cumulative segment lengths.
- In `tour-planner-map-inner.tsx`:
  - Add `coastline-planner-route-ghost` layer showing the previous geometry faintly dashed (`line-dasharray: [2, 2]`, opacity `0.32`) while `loadingRoute` is true.
  - When new `geometry` arrives: if `!reducedMotion`, animate `sliceLineStringByProgress` over ~550 ms via `requestAnimationFrame`, cancelling any previous `rafId` on cleanup/rapid edits, and reveal checkpoint markers as progress passes each checkpoint's progress. When `reducedMotion` is true, draw full geometry and all markers immediately.
  - When `hoveredStopId` changes, highlight the matching route marker (`scale(1.12)`) and, when `!reducedMotion`, call `map.easeTo({ center: [lon, lat], duration: 350 })`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- route-animation.test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/route-animation.ts apps/web/src/components/planner/route-animation.test.ts apps/web/src/components/planner/tour-planner-map-inner.tsx
git commit -m "feat(tour-planner): add animated route draw, ghost line, and timeline sync"
```

---

### Task 5: Studio UI — Filter Chips, Rich Place Card, Easy Booking & Session Restore

**Files:**
- Create: `apps/web/src/components/planner/planner-session.ts`
- Test: `apps/web/src/components/planner/planner-session.test.ts`
- Modify: `apps/web/src/components/planner/tour-planner-studio.tsx`
- Modify: `apps/web/src/components/planner/tour-planner-studio.test.tsx`
- Modify: `apps/web/src/app/(visitor)/l/[listing]/page.tsx`
- Modify: `apps/web/src/app/(visitor)/l/[listing]/book/page.tsx`

**Interfaces:**
- Consumes: `PlannerMapFilter` (Task 2), `TourPlannerMap` props (Task 3), `ListedPlannerPlaceDto` (Task 1)
- Produces (`apps/web/src/components/planner/planner-session.ts`):
  - `PlannerSessionState = { activeRegion: string; origin: RealMapPlace | null; checkpoints: RealMapPlace[]; destination: RealMapPlace | null }`
  - `loadPlannerSession(storage?: Storage): PlannerSessionState | null`
  - `savePlannerSession(state: PlannerSessionState, storage?: Storage): void`
  - `withPlannerReturnQuery(href: string): string`

- [ ] **Step 1: Write the failing tests**

In `apps/web/src/components/planner/planner-session.test.ts`:
- `loadPlannerSession` returns `null` cleanly on corrupt JSON or invalid shapes without throwing.
- `savePlannerSession` + `loadPlannerSession` round-trips `{ activeRegion, origin, checkpoints, destination }`.
- `withPlannerReturnQuery('/l/hotel-sea-pearl/book')` returns `'/l/hotel-sea-pearl/book?from=plan'`.

In `apps/web/src/components/planner/tour-planner-studio.test.tsx`:
- Renders all 7 map filter chips (`All`, `On Coastline`, `Spots`, `Food`, `Stays`, `Transport`, `Nature`).
- Clicking a Coastline place with price & rating renders `"On Coastline"` badge, formatted price, rating, and `"Book"` link with `?from=plan`; clicking one without price/rating omits them cleanly.

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm --filter @coastline/web test -- planner-session.test tour-planner-studio.test`
Expected: FAIL

- [ ] **Step 3: Implement `planner-session.ts`, `TourPlannerStudio` updates, and `"Back to planner"` links**

- Implement `planner-session.ts` with safe `try/catch` and structural validation.
- In `tour-planner-studio.tsx`:
  - Restore initial route state from `loadPlannerSession()` on mount and persist changes via `savePlannerSession()`.
  - Render the floating filter chip bar (`All · On Coastline · Spots · Food · Stays · Transport · Nature`, EN/BN).
  - Pass `catalogPlaces={initialCatalog.places}`, `mapFilter`, `hoveredStopId`, `reducedMotion`, and `loadingRoute` to `TourPlannerMap`.
  - Upgrade the floating Place Action Card for Coastline places: optional photo thumbnail, `"On Coastline"` / `"কোস্টলাইনে তালিকাভুক্ত"` badge, optional formatted `fromPriceMinor` + `currency`, optional `ratingAvg` (`ratingCount`), `Start (A)` / `Checkpoint` / `End (B)`, and primary **Book** link (`withPlannerReturnQuery(bookHref ?? href)`).
  - Add a compact **Book** link on Coastline items in the route timeline and along-route stops list, plus `onMouseEnter`/`onMouseLeave`/`onFocus`/`onBlur` setting `hoveredStopId` (and setting it briefly on checkpoint reorder).
- In `apps/web/src/app/(visitor)/l/[listing]/page.tsx` and `apps/web/src/app/(visitor)/l/[listing]/book/page.tsx`:
  - When `searchParams.from === 'plan'`, render a `"Back to planner"` (`প্ল্যানারে ফিরে যান`) link to `/plan`.

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- planner-session.test tour-planner-studio.test`
Expected: PASS

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/planner/ apps/web/src/app/\(visitor\)/l/\[listing\]/
git commit -m "feat(tour-planner): add filter chips, rich booking cards, and session restore"
```

---

### Task 6: Verification, E2E & Impeccable Check

**Files:**
- Modify: `apps/web/e2e/journeys/` (planner journey spec if present, or add coverage for filter chips + Book + Back to planner)

- [ ] **Step 1: Build shared contracts and run API + Web unit/integration tests**

Run:
```bash
pnpm --filter @coastline/api-contracts build
pnpm --filter @coastline/api test -- tour-planner
pnpm --filter @coastline/web test -- planner
```
Expected: All suites PASS.

- [ ] **Step 2: Run Impeccable check on changed UI files**

Run: `.claude/skills/impeccable/scripts/impeccable detect` on `apps/web/src/components/planner/tour-planner-studio.tsx` and `tour-planner-map-inner.tsx`.
Expected: Zero violations (light theme only, no dark styles, no unapproved glass behind body text).

- [ ] **Step 3: Run Playwright planner + a11y checks**

Run: `pnpm --filter @coastline/web exec playwright test --grep "planner|plan"` (with `TOUR_PLANNER_MODE=fixture`).
Expected: PASS at 1280px and 360px with zero console/page errors and zero critical/serious axe violations.

- [ ] **Step 4: Commit**

```bash
git add apps/web/e2e/
git commit -m "test(tour-planner): verify flat themed map, filters, and booking return flow"
```
