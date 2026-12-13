# Destination Spots Showcase Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the blank raster-DEM `TerrainSpots3D` section on `/d/[destination]` with a photo-first editorial `DestinationSpotsShowcase` (with an on-demand OpenStreetMap toggle) and delete the unused DEM terrain stack and bundled tiles.

**Architecture:** `DestinationSpotsShowcase` renders inside `DestinationDroneView` in place of `TerrainSpots3D`, defaulting to an asymmetric photo bento where every spot card (including the featured lead card) participates in the `spot` shared-element morph into `/d/[destination]/s/[spot]`. Switching to `Map` lazily mounts the existing `DiscoveryMap` with all destination spots, while `lite` mode hides the map toggle so zero map JS loads.

**Tech Stack:** Next.js App Router, React 19 (`ViewTransition`), TypeScript, Tailwind CSS (Coastline v3 role tokens), Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-13-destination-spots-showcase-design.md`

## Global Constraints

- Light theme only; role tokens and shared components only (`apps/web/DESIGN.md`, `docs/design.md` v3).
- Shade-Not-Overlay Rule: text on photographs sits on a bottom-weighted `#081410` Photo Shade gradient, never a colored overlay or glass behind body text; `.glass` is only for floating chips/pills.
- No Saved feature, no emoji icons (use `@/components/ui/icons`), minimum 44px touch targets.
- Respect `prefers-reduced-motion` and `lite` mode (`useLite()`, `useTilt()`).
- Keep `apps/web/src/components/scenes/use-scene-gate.ts` and `use-scene-gate.test.tsx` intact (shared by dining/sunbed 3D viewports and tour planner map).
- Run `.claude/skills/impeccable/scripts/impeccable detect` (if present) or project lint/typecheck/tests on changed UI files.

## Review Focus

1. **0, 1, 2, and >5 spot counts:** Destinations with 0 spots must show `EmptyState` with no view toggle; 1 spot must not leave empty bento columns; 2 spots must balance evenly; >5 spots must show 5 cards in the bento + an `"All N spots"` link to `/d/[destination]/spots` while passing all `N` spots to `DiscoveryMap`.
2. **Missing Bangla name or description/entryInfo:** When `spot.nameBn` is `null` or equals `spot.name`, do not render a duplicate secondary name line; when both `entryInfo` and `description` are `null`, omit the summary paragraph cleanly.
3. **Morph contract preservation:** Both the featured lead card and secondary cards must emit `data-place-card="spot"` and `href="/d/${destination.slug}/s/${spot.slug}"` with `morphName('spot', spot.slug)` so `hubs-morph.spec.ts` view transitions continue to work without clicking a toggle first.
4. **Lite mode zero-map guarantee:** Under `useLite() === true`, the `Map` button must not render and `DiscoveryMap` must never mount.
5. **No broken imports after terrain cleanup:** Deleting `apps/web/src/components/scenes/{terrain*,pin-scene*,scene-pin*,pin-sides*,create-scene-map*}` and `apps/web/public/terrain/` must leave zero TypeScript, Vitest, or Next.js build errors, and `use-scene-gate.ts` must continue passing its tests.

---

## File Structure

- **Create:** `apps/web/src/components/landing/destination-spots-showcase.tsx` — `DestinationSpotsShowcase` + internal `FeaturedSpotCard` (reusing `useTilt`, `MorphFlight`, `ViewTransition`, `NavLink`, `PlaceCard`, `DiscoveryMap`).
- **Create:** `apps/web/src/components/landing/destination-spots-showcase.test.tsx` — unit tests covering all layouts, bilingual copy, map toggle, lite mode, and edge cases.
- **Modify:** `apps/web/src/components/landing/destination-scenic-view.tsx` — replace `TerrainSpots3D` inside `PANEL` with `DestinationSpotsShowcase` inside `SECTION`.
- **Delete:** `apps/web/src/components/scenes/terrain-spots-3d.tsx`, `terrain-spots-3d.test.tsx`, `pin-scene.tsx`, `pin-scene-inner.tsx`, `scene-pin.tsx`, `pin-sides.ts`, `pin-sides.test.ts`, `create-scene-map.ts`, `terrain.ts`, `terrain.test.ts`, `terrain-tiles.generated.ts`, `apps/web/scripts/fetch-terrain-tiles.mjs`, `apps/web/public/terrain/`.
- **Modify:** `apps/web/e2e/hubs-morph.spec.ts`, `apps/web/e2e/scenes-3d.spec.ts` — align Playwright tests with `DestinationSpotsShowcase` and removed DEM terrain.
- **Modify:** `docs/design.md`, `docs/operations.md`, `apps/web/public/media/CREDITS.md` — update documentation and credits.

---

### Task 1: Build `DestinationSpotsShowcase` component with unit tests

**Files:**
- Create: `apps/web/src/components/landing/destination-spots-showcase.tsx`
- Test: `apps/web/src/components/landing/destination-spots-showcase.test.tsx`

**Interfaces:**
- Consumes: `DestinationDetailDto`, `SpotSummaryDto` from `@coastline/api-contracts`; `PlaceCard` from `@/components/cards/place-card`; `DiscoveryMap` from `@/components/map/discovery-map`; `MorphFlight` from `@/components/heroes/morph-flight`; `morphName`, `installMorphReset`, `setPendingMorph`, `PENDING_MORPH_TTL_MS` from `@/lib/morph`; `useTilt` from `@/lib/use-tilt`; `useLite` from `@/lib/use-motion`; `placeHero` from `@/lib/place-media`; `spotKindLabel` from `@/lib/places`; `localizeDigits` from `@/lib/format`; `buttonClass` from `@/components/ui/button`; `EmptyState` from `@/components/ui/feedback-states`; `NavLink`, `useNavigate` from `@/components/ui/progress-line`; `ArrowRight` from `@/components/ui/icons`.
- Produces: `export function DestinationSpotsShowcase({ destination, lang }: { destination: DestinationDetailDto; lang: 'en' | 'bn' }): JSX.Element`

- [ ] **Step 1: Write the failing unit tests in `apps/web/src/components/landing/destination-spots-showcase.test.tsx`**

Mock `@/components/map/discovery-map` (capturing `items` count and `label` in a test double with `data-testid="discovery-map"`), `@/lib/use-motion` (`useLite` configurable per test), and `@/components/ui/progress-line` (`NavLink` as `<a>`, `useNavigate` mock). Write tests asserting:
1. `renders photo cards by default without mounting the map`: renders heading `Spots in Cox's Bazar`, `list` named `Spots`, `data-place-card="spot"` links with `/d/coxs-bazar/s/<slug>`, featured first spot shows kind pill + `entryInfo` + `"Spot guide"`, and `discovery-map` is absent.
2. `renders Bangla heading, secondary names, and controls`: with `lang="bn"`, heading is `কক্সবাজার-এ স্পটসমূহ`, buttons are `কার্ড` and `ম্যাপ`, and duplicate secondary name is omitted when `nameBn` is null.
3. `switches between Cards and Map views on demand`: clicking `Map` mounts `discovery-map` with all destination spots (even when >5) and hides the card list; clicking `Cards` restores the card list and unmounts `discovery-map`.
4. `caps overview cards at 5 and links to /d/[slug]/spots when more than 5 spots exist`: with 6 spots, renders 5 spot cards + link `All 6 spots` with `href="/d/coxs-bazar/spots"`, and clicking `Map` passes all 6 spots to `DiscoveryMap`.
5. `handles 0, 1, and 2 spots cleanly`: 0 spots renders `No spots listed yet` and no `View` toggle; 1 spot renders 1 card; 2 spots renders 2 cards without an `"All"` overflow link.
6. `hides the Map toggle in lite mode`: when `useLite()` returns `true`, `Map` button is absent and cards remain visible.

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm --filter @coastline/web test -- src/components/landing/destination-spots-showcase.test.tsx`
Expected: FAIL with module not found for `./destination-spots-showcase`.

- [ ] **Step 3: Implement `DestinationSpotsShowcase` in `apps/web/src/components/landing/destination-spots-showcase.tsx`**

Implement:
- `DestinationSpotsShowcase({ destination, lang })`:
  - Uses `useState<'cards' | 'map'>('cards')` and `useLite()`.
  - Effective view is `lite ? 'cards' : view`.
  - Section `<section className="space-y-5 py-4 sm:space-y-6 sm:py-8" aria-labelledby="destination-spots-title" data-accent={destination.accent}>`.
  - Header row: `h2#destination-spots-title` (`text-[clamp(26px,3vw,36px)] font-extrabold leading-[1.1] tracking-[-0.025em]`) + right controls: optional `"All N spots"` `NavLink` to `/d/${destination.slug}/spots` when `spots.length > 5`, and when `!lite && spots.length > 0`, a `role="group"` with `Cards` and `Map` buttons (`buttonClass('secondary')`, `aria-pressed`).
  - When `spots.length === 0`: `<EmptyState title={lang === 'bn' ? 'এখনও কোনো স্পট নেই' : 'No spots listed yet'} />`.
  - When `effectiveView === 'map'`: `<DiscoveryMap items={allPins} label={destName} />`.
  - When `effectiveView === 'cards'`: `<ul aria-label={lang === 'bn' ? 'স্পটসমূহ' : 'Spots'}>`:
    - `spots.length === 1`: single-column container (`max-w-3xl`) with `FeaturedSpotCard`.
    - `spots.length === 2`: `grid gap-4 sm:grid-cols-2` with `PlaceCard` (`kind="spot"`, `size="compact"`).
    - `spots.length >= 3`: `grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3` where `spots[0]` renders `FeaturedSpotCard` inside `<li className="sm:col-span-2 lg:col-span-2 lg:row-span-2">` and `spots.slice(1, 5)` render `PlaceCard` (`kind="spot"`, `size="compact"`, `altTitle` only when distinct from primary name, `detail={spotKindLabel(s.kind, lang)}`).
- Internal `FeaturedSpotCard`:
  - Uses the exact same `ViewTransition` + `MorphFlight` + `setPendingMorph` + `useTilt` + `NavLink` + `data-place-card="spot"` behavior as `PlaceCard` (`kind="spot"`).
  - Full-bleed `<img>` (`placeHero(spot)`, `loading="lazy"`, `decoding="async"`, `object-cover`), bottom-weighted Photo Shade gradient (`bg-gradient-to-t from-[#081410]/85 via-[#081410]/30 to-transparent`), top-left `.glass` pill for `spotKindLabel(spot.kind, lang)`, bottom-left white title, optional secondary language name, optional `spot.entryInfo || spot.description` (`line-clamp-2`), and `"Spot guide"` + `<ArrowRight />`.

- [ ] **Step 4: Run unit tests to verify they pass**

Run: `pnpm --filter @coastline/web test -- src/components/landing/destination-spots-showcase.test.tsx`
Expected: PASS (all 6 tests green).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components/landing/destination-spots-showcase.tsx apps/web/src/components/landing/destination-spots-showcase.test.tsx
git commit -m "feat(web): add photo-first DestinationSpotsShowcase component"
```

---

### Task 2: Wire `DestinationSpotsShowcase` into `DestinationDroneView` and remove the unused 3D DEM terrain stack

**Files:**
- Modify: `apps/web/src/components/landing/destination-scenic-view.tsx:15-60`
- Delete:
  - `apps/web/src/components/scenes/terrain-spots-3d.tsx`
  - `apps/web/src/components/scenes/terrain-spots-3d.test.tsx`
  - `apps/web/src/components/scenes/pin-scene.tsx`
  - `apps/web/src/components/scenes/pin-scene-inner.tsx`
  - `apps/web/src/components/scenes/scene-pin.tsx`
  - `apps/web/src/components/scenes/pin-sides.ts`
  - `apps/web/src/components/scenes/pin-sides.test.ts`
  - `apps/web/src/components/scenes/create-scene-map.ts`
  - `apps/web/src/components/scenes/terrain.ts`
  - `apps/web/src/components/scenes/terrain.test.ts`
  - `apps/web/src/components/scenes/terrain-tiles.generated.ts`
  - `apps/web/scripts/fetch-terrain-tiles.mjs`
  - `apps/web/public/terrain/` (directory of 56 PNG tiles)

**Interfaces:**
- Consumes: `DestinationSpotsShowcase` from `./destination-spots-showcase`.
- Produces: Updated `DestinationDroneView` rendering `DestinationSpotsShowcase` inside `SECTION` on overview (`!section`).

- [ ] **Step 1: Update `apps/web/src/components/landing/destination-scenic-view.tsx`**

Replace `TerrainSpots3D` import with `DestinationSpotsShowcase` from `./destination-spots-showcase`, remove the unused `PANEL` constant (if nothing else in the file uses it), and render:
```tsx
<div className={SECTION}>
  <DestinationSpotsShowcase destination={destination} lang={lang} />
</div>
```

- [ ] **Step 2: Delete the unused DEM terrain files and bundled tiles**

Remove the 12 files and `apps/web/public/terrain/` directory listed above. Verify `apps/web/src/components/scenes/use-scene-gate.ts` and `use-scene-gate.test.tsx` remain untouched.

- [ ] **Step 3: Run typecheck and full web unit test suite**

Run:
- `pnpm --filter @coastline/web typecheck`
- `pnpm --filter @coastline/web test`
Expected: Zero TypeScript errors, all unit tests pass (including `use-scene-gate.test.tsx` and `destination-spots-showcase.test.tsx`).

- [ ] **Step 4: Commit**

```bash
git add -A apps/web/src/components/landing/destination-scenic-view.tsx apps/web/src/components/scenes apps/web/scripts apps/web/public/terrain
git commit -m "refactor(web): replace TerrainSpots3D with DestinationSpotsShowcase and remove DEM terrain stack"
```

---

### Task 3: Update Playwright E2E tests and documentation

**Files:**
- Modify: `apps/web/e2e/hubs-morph.spec.ts:108-178`
- Modify: `apps/web/e2e/scenes-3d.spec.ts:1-182`
- Modify: `docs/design.md:458-472,765-775`
- Modify: `docs/operations.md:75-90`
- Modify: `apps/web/public/media/CREDITS.md:58-70`

**Interfaces:**
- Consumes: `DestinationSpotsShowcase` rendered on `/d/[destination]` (`region` labelled `Spots in <Name>`, `list` labelled `Spots`, `button` `Cards` / `Map`, `[data-place-card="spot"]`).
- Produces: Accurate E2E coverage and up-to-date design/operations/credits docs.

- [ ] **Step 1: Update `apps/web/e2e/hubs-morph.spec.ts`**

- In `'spot cards morph into the spot hero'`: locate `const section = page.getByRole('region', { name: 'Spots in Bandarban' });`, remove the now-unnecessary `await section.getByRole('button', { name: 'List' }).click();` line, and click `nilgiri` directly to verify the `::view-transition-group(spot-photo-nilgiri)` morph.
- In `'destination overview follows design.md 7.2'`: assert `page.getByRole('heading', { name: 'Spots in Sylhet' })` is visible.

- [ ] **Step 2: Update `apps/web/e2e/scenes-3d.spec.ts`**

- Replace `test.describe('destination spots in 3D', ...)` with `test.describe('destination spots showcase', ...)`:
  - Test 1 (`shows photo cards by default with no WebGL canvas, and toggles to the real map on demand`): visits `/d/bandarban`, asserts `region` `Spots in Bandarban` has `list` `Spots` with links, `page.locator(SCENE)` count is `0`, `expectAccessible(page)` passes; clicking `Map` renders the map region (`Bandarban`), clicking `Cards` returns to the photo list.
  - Test 2 (`shows only photo cards and hides the Map toggle in lite mode`): emulates lite, visits `/d/bandarban`, asserts `list` `Spots` has links, `button` `Map` count is `0`, `page.locator(SCENE)` count is `0`.
- Remove the dead `watchBundledTerrain` helper (and update `'planner 3D map'` if it referenced `watchBundledTerrain`—verify `/plan` still renders its MapLibre map without asserting `/terrain/` tile requests).

- [ ] **Step 3: Update documentation and media credits**

- `docs/design.md`: Update §7.2 (`**Spots showcase:** editorial photo bento of the destination's spots with an on-demand Map toggle`) and §8 component inventory (`DestinationSpotsShowcase` instead of `TerrainSpots3D`).
- `docs/operations.md`: Remove the `3D terrain` / `public/terrain` / `fetch-terrain-tiles.mjs` bullet.
- `apps/web/public/media/CREDITS.md`: Remove the `apps/web/public/terrain/` AWS Terrain Tiles credit paragraph.

- [ ] **Step 4: Run verification checks**

Run:
- `pnpm --filter @coastline/web typecheck`
- `pnpm --filter @coastline/web lint`
- `pnpm --filter @coastline/web test`
- `pnpm --filter @coastline/web build`
Expected: All pass cleanly with zero errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/e2e/hubs-morph.spec.ts apps/web/e2e/scenes-3d.spec.ts docs/design.md docs/operations.md apps/web/public/media/CREDITS.md
git commit -m "test,docs: update E2E specs and docs for DestinationSpotsShowcase"
```
