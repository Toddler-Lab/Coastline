# Destination Spots Showcase Design (Replacing 3D Terrain)

**Date:** 2026-12-13  
**Status:** Proposed (Option A selected)  
**Scope:** `/d/[destination]` overview (`DestinationDroneView`), removal of unused raster-DEM 3D terrain stack

## Problem & Intent

`TerrainSpots3D` on `/d/[destination]` renders a MapLibre GL raster-DEM elevation mesh (AWS Terrarium tiles, zoom ≤ 10) with no basemap, roads, imagery, or labels—just pastel elevation shading and floating pins. For coastal and delta destinations like Cox's Bazar, elevation is nearly flat, producing an empty tinted canvas that contradicts Coastline's North Star (*"Glass Over Real Places"*) and loads WebGL on the first fold below the hero.

Because the home page already moved to the cropped drone video hero (`2026-12-12-home-video-hero-design.md`) and the tour planner uses its own flat OpenFreeMap style (`coastline-map-style.ts`), `TerrainSpots3D` is the sole remaining consumer of `PinScene`, `terrain.ts`, `create-scene-map.ts`, and the 56 bundled DEM tiles under `apps/web/public/terrain/`.

## Chosen Approach (Option A)

Replace `TerrainSpots3D` with **`DestinationSpotsShowcase`**—a photo-first editorial bento showcase of the destination's spots with an on-demand **Cards | Map** toggle backed by the existing OpenStreetMap `DiscoveryMap`.

### Alternatives Considered
- **Option B (Promote `DestinationSpotHub` to overview):** Reuses the pill + split card pattern from `/d/[destination]/spots`, but hides other spots behind pill clicks and duplicates the `Spots` tab.
- **Option C (Remove spots from overview):** Fastest path to `DestinationBook`, but first-time visitors on `/d/coxs-bazar` would not see iconic spots (Laboni, Inani, Himchari) without clicking the `Spots` tab.

## Design Requirements

1. **Section placement & framing:** Renders first below `PlaceBar` on `/d/[destination]` overview inside `SECTION` (`mx-auto max-w-[1440px]`), matching `DestinationBook` and `DestinationSupport` (no redundant outer `PANEL` wrapper).
2. **Header:**
   - `h2` (`id="destination-spots-title"`): `Spots in ${name}` (EN) / `${name}-এ স্পটসমূহ` (BN).
   - View toggle (`role="group"`, `aria-label="View"` / `"দেখার ধরন"`): **Cards** (`কার্ড`, default) and **Map** (`ম্যাপ`). Hidden when `spots.length === 0` or in `lite` mode (`useLite() === true`).
   - When `spots.length > 5`, show a ghost/secondary link `All ${spots.length} spots` (`সব ${localizeDigits(spots.length, lang)}টি স্পট`) to `/d/${destination.slug}/spots`.
3. **Cards view (default, zero WebGL / zero map JS on initial load):**
   - **0 spots:** `EmptyState` (`No spots listed yet` / `এখনও কোনো স্পট নেই`).
   - **1 spot:** Single featured spot card spanning full width (`max-w-3xl`).
   - **2 spots:** 2-column equal grid (`sm:grid-cols-2`) of `PlaceCard` (`kind="spot"`, `size="compact"`).
   - **3+ spots (up to 5 shown on overview):** Asymmetric editorial bento (`grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3`):
     - `spots[0]` renders as a **featured full-bleed photo card** (`sm:col-span-2 lg:col-span-2 lg:row-span-2`, `min-h-[300px] sm:min-h-[360px] lg:min-h-[420px]`) using `placeHero(spot)`, `rounded-lg` (`28px`), `shadow-1 ring-1 ring-line`, bottom-weighted **Photo Shade** gradient (`#081410`, up to 78% opacity at bottom—never a colored overlay or glass behind body text), a floating top-left `.glass` pill for `spotKindLabel(spot.kind, lang)`, English + Bangla names, `entryInfo` or `description` (2-line clamp), and `"Spot guide"` cue.
     - `spots.slice(1, 5)` render as `PlaceCard` (`kind="spot"`, `size="compact"`, with `altTitle` for secondary language name and `detail={spotKindLabel(s.kind, lang)}`).
   - **Shared-element morph:** Both the featured lead card and secondary `PlaceCard`s carry `data-place-card="spot"`, `ViewTransition` (`morphName('spot', spot.slug)`), `MorphFlight`, `useTilt`, and `NavLink` so clicking any spot photo smoothly morphs into `/d/[destination]/s/[spot]`'s hero.
   - **Semantic list:** Cards live inside `<ul aria-label={lang === 'bn' ? 'স্পটসমূহ' : 'Spots'}>` so screen readers and E2E tests can traverse spots directly.
4. **Map view (on-demand):**
   - Clicking **Map** mounts the existing lazy `DiscoveryMap` with all `destination.spots` (not capped at 5) as `DiscoveryPin[]`. Clicking **Cards** unmounts it and restores the photo grid.
5. **Cleanup:**
   - Delete `TerrainSpots3D`, `PinScene`, `pin-scene-inner`, `scene-pin`, `pin-sides`, `create-scene-map`, `terrain`, `terrain-tiles.generated`, their unit tests, `apps/web/scripts/fetch-terrain-tiles.mjs`, and `apps/web/public/terrain/`.
   - Retain `apps/web/src/components/scenes/use-scene-gate.ts` and `use-scene-gate.test.tsx` (used by dining/sunbed 3D viewports and tour planner map).
   - Update E2E specs (`hubs-morph.spec.ts`, `scenes-3d.spec.ts`) and docs (`docs/design.md`, `docs/operations.md`, `apps/web/public/media/CREDITS.md`).

## Constraints & Non-Goals

- Light theme only; role tokens only; no dark styles, no Saved feature, no emoji icons.
- Respect `prefers-reduced-motion` and `lite` mode (`useLite()`, `useTilt()`).
- Do not change `/d/[destination]/spots` (`DestinationSpotHub`) or `/d/[destination]/s/[spot]` (`SpotPageContent`).
- Do not modify `use-scene-gate.ts`, `dining-3d-viewport`, `sunbed-3d-viewport`, or `tour-planner-map`.
