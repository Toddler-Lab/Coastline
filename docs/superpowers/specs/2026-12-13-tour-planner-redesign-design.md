# Tour Planner Redesign — Design Spec

**Date:** 2026-12-13  
**Status:** Approved (Approach 1 selected)  
**Route:** `/plan` (and `/routes/[shareCode]`)  
**Supersedes:** `docs/superpowers/specs/2026-12-12-tour-planner-refresh-design.md` (unbuilt WP-50 spec; folded into this unified redesign alongside the 2026-12-13 Impeccable critique findings `F1`–`F29`)

## 1. Intent & Why

Transform `/plan` (and `/routes/[shareCode]`) from a generic OpenFreeMap GIS prototype with mobile/desktop layout collisions into a calm, Coastline-themed flat route planner grounded in `apps/web/DESIGN.md` (*"Glass Over Real Places"*) and `apps/web/PRODUCT.md` (English/Bangla parity, outdoor mobile usability, 44px+ touch targets, zero invented data). Coastline's real places stand out immediately on load, starter day routes give first-timers one-tap momentum, route interactions feel alive, and booking any Coastline listing takes one click without losing the route.

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- **Flat Coastline-themed MapLibre style** (`pitch: 0`, `maxPitch: 0`, no 3D terrain, no satellite toggle) on OpenFreeMap vector tiles using Coastline tokens (`#F7F8F6` ground, desaturated coastal water, `#E2E7E4`/white roads, `#14201B`/`#56625C` labels, `#006A4E` route line) + a matching flat offline fallback (`F1`, `F2`).
- **Floating map filter chips** (`All · On Coastline · Spots · Food · Stays · Transport · Nature`, EN/BN) + clustered, category-colored Coastline badge pins visible immediately on load (`F3`, `F10`).
- **Unified, calm Coastline workspace** replacing the 3-card frosted-glass stack: one solid `bg-surface` `396px` side panel on desktop (`lg+`) and one compact floating glass search/filter bar + single peekable solid `bg-surface` bottom sheet (`peek` / `half` / `full`) on mobile (`<lg`) (`F4`, `F15`, `F29`).
- **Viewport-locked `/plan` canvas** (`SiteFooter` suppressed on `/plan`) so cards never scroll under `AppHeader`, `BottomBar` never occludes attribution or overlays, and `Nautix Guide` (`?panel=guide`) never collides with `Share` or MapLibre's `+` zoom button (`F5`, `F6`, `F12`).
- **Catalog-derived starter day routes** (1–2 per destination, derived strictly from present `initialCatalog.places`) + `lite`/Save-Data quick-pick Coastline spot chips (`F3`, `F26`).
- **Rich place card, honest route CTAs & one-click Book**: photo, `"On Coastline"` badge, real "from" price & rating when non-null (omitting raw GPS lat/lng), dynamic primary CTA (`Set as Start (A)` → `Set as End (B)` → `Add stop`), primary **Book** CTA + compact **Book** links in timeline and along-route rows, `sessionStorage` route persistence with `?from=plan` `"Back to planner"` return link, inline 10-stop/duplicate notice, and 5-second Undo on `Clear` (`F7`, `F8`, `F9`, `F20`, `F23`, `F24`).
- **Animated route interactions**: progressive road-route draw with faint dashed ghost line during recompute, stop marker pop-ins, and timeline ↔ map hover/reorder highlight with smooth camera glide—disabled cleanly under `prefers-reduced-motion` and `useLite()`.
- **Accessibility, typography & full EN/BN parity**: `13px` (`text-xs` / caption) minimum for multi-word labels/helper copy, ≥ 4.5:1 WCAG AA contrast, 44px (`min-h-11 min-w-11`) mobile touch targets, semantic `<button>` stop rows, ARIA combobox + `Esc` search, arrow-key tablist, `aria-live="polite"` status, complete Bangla localization across planner, `ShareRouteSheet`, and `SharedRouteView`, plus `"Copy to my planner"` on shared routes (`F11`, `F13`, `F14`, `F16`–`F19`, `F21`, `F22`, `F25`, `F27`, `F28`).

### Non-Goals
- Multi-day itineraries or auto-drafting schedules.
- Saving plans to Trips or adding a Saved/bookmarking feature.
- Database-backed starter-route admin CRUD or migrations (starter routes derive from `initialCatalog.places`).
- Self-hosted OSRM setup or in-planner checkout forms (booking continues to use `/l/[listing]` and `/l/[listing]/book`).
- Removing `Start (A)` → `Checkpoints (≤10)` → `Destination (B)`, `"Share with hired ride"`, or `Nautix Guide` (`?panel=guide`).

### Anti-Goals
- Never use `"Verified"` in a way that implies government, police, or regulatory endorsement; always use `"On Coastline"` / `"Listed on Coastline"` (`কোস্টলাইনে তালিকাভুক্ত`).
- Never invent prices, ratings, opening hours, coordinates, or travel times; omit missing fields cleanly.
- Never put frosted glass (`backdrop-blur`) on dense content cards, stack glass on glass, use dark styles/theme switches, or use Red Sun (`#E8303F`) as a fill/button/badge/text.
- Never break WCAG 2.2 AA, keyboard navigation, accessible ordered stop-list alternatives, `prefers-reduced-motion`, `lite` mode, or fixture-mode/offline tests.

## 3. Approaches Considered

- **Picked — Approach 1: Modular Coastline Workspace + Checked-In Vector Style + Catalog-Derived Starter Routes.**  
  Splits the monolithic `tour-planner-studio.tsx` into focused UI components (`PlannerSearchCombobox`, `PlannerPlaceCard`, `PlannerRouteTimeline`, `PlannerAlongRouteList`, `PlannerMobileSheet`), adds `buildCoastlinePlannerStyle` + `buildOfflinePlannerStyle`, locks `/plan` to the viewport below `AppHeader`, and derives 1–2 starter day routes per destination from real `initialCatalog.places`. Solves all 29 critique findings and all WP-50 goals cleanly with zero DB migrations.
- **Rejected — Approach 2: Database-Backed Starter Routes + Separate `(planner)` Layout Group.**  
  Adds unnecessary Prisma schema/migration/seed complexity for 5 destinations and duplicates the visitor shell boilerplate.
- **Rejected — Approach 3: In-Place Refactor Inside Monolithic `tour-planner-studio.tsx`.**  
  Pushes one file past 1,300 lines, leaves mobile sheet / ARIA combobox testing fragile, and fails to resolve outer-page scroll under `AppHeader`.

## 4. Detailed Design

### 4.1 Flat Coastline MapLibre Style & Pin Layer (`F1`, `F2`, `F3`, `F5`, `F6`, `F10`)
- Remove `PLANNER_PITCH = 50`, `addTerrainToStyle`, `SATELLITE_STYLE`, and the `Map | Satellite` toggle from `apps/web/src/components/planner/tour-planner-map-inner.tsx`. Initialize with `pitch: 0`, `maxPitch: 0`, `buildOfflinePlannerStyle()`, and upgrade to `buildCoastlinePlannerStyle()` (falling back to offline style on tile/style error).
- Style OpenFreeMap vector layers (`https://tiles.openfreemap.org/planet`) with Coastline tokens: `#F7F8F6` background, soft desaturated coastal water, `#E2E7E4` / `#FFFFFF` roads, `#14201B` primary labels, `#56625C` secondary labels, and `#006A4E` route line (`coastline-planner-route`).
- Exclude everyday OSM POIs (shops, ATMs, banks, offices, clinics) at the style level (`coastline-osm-poi`). Support `applyPlannerMapFilter(map, filter)` for `ALL | COASTLINE | SPOTS | FOOD | STAYS | TRANSPORT | NATURE`.
- Render Coastline places from `initialCatalog.places` via a clustered GeoJSON source (`coastline-places`, `cluster: true`, `clusterMaxZoom: 13`, `clusterRadius: 44`), filtered by `matchesPlannerFilter(place, mapFilter)`.
- Pass active `leftPadding` (desktop sidebar `396px`) and `rightPadding` (desktop Guide drawer `396px` when open) into `fitBounds` so route endpoints are never clipped behind panels.
- Offset MapLibre attribution and bottom-positioned map overlays above `calc(var(--bottombar-h) + 16px)` on `<1024px`.

### 4.2 Unified Desktop Sidebar, Peekable Mobile Bottom Sheet & Viewport Lock (`F4`, `F5`, `F6`, `F12`, `F15`, `F21`, `F22`, `F29`)
- Suppress `SiteFooter` when `usePathname() === '/plan'` so `/plan` locks cleanly to `h-[calc(100dvh-var(--topbar-h)-12px)]` with zero outer page scroll under `AppHeader`.
- **Desktop (`lg+`):** Single solid `bg-surface` `396px` left workspace panel containing destination tabs, `Nautix Guide` toggle, ARIA search combobox, starter day routes (when empty), `Your Route` timeline + footer (`Share with Hired Ride` docked here, never floating over top-right zoom controls), and `Along this route` stop list. Floating map filter chips and active Place Action Card sit over the open map canvas.
- **Mobile (`<lg`):** Compact floating glass top bar (search combobox + Guide button + horizontally scrollable destination & filter chips with hidden scrollbar chrome), leaving ≥ 70% of the map visible, paired with a single solid `bg-surface` `PlannerMobileSheet` (`peek` / `half` / `full` states) positioned safely above `BottomBar`.
- Fix `PlannerGuidePanel` / `VirtualGuideChat`: hide pill scrollbar, increase textarea `min-h-[56px]`, and ensure the Guide header does not emit a duplicate `role="banner"` landmark.

### 4.3 Catalog-Derived Starter Day Routes & `lite` Mode (`F3`, `F26`)
- `buildStarterRoutes(destinationSlug, places)` builds 1–2 curated day routes per destination (e.g., Cox's Bazar *Marine Drive* / *Inani Sunset*, Sylhet *Ratargul & Jaflong*, Rangamati *Kaptai Lake*, Bandarban *Nilgiri Ridge*, Sundarbans *Mangrove Gateways*) by matching real `initialCatalog.places` slugs/names—omitting any route whose endpoints are absent.
- When `useSceneGate` reports `'off'` (`lite` / Save-Data mode), `TourPlannerMap` omits "3D map" and `TourPlannerStudio` switches empty-state guidance from *"Click labels on the map"* to quick-pick Coastline spot chips + starter routes so `/plan` remains 100% functional without WebGL.

### 4.4 Catalog Enrichment, Rich Place Card, Booking & Session Restore (`F7`, `F8`, `F9`, `F10`, `F18`, `F20`, `F23`, `F24`)
- Extend `ListedPlannerPlaceDto` (`packages/api-contracts/src/tour-planner.ts`) with optional `listingType?: 'SPOT' | 'STAY' | 'DINING' | 'ACTIVITY'`, `fromPriceMinor?: number | null`, `currency?: string | null`, `ratingAvg?: number | null`, `ratingCount?: number | null`, `bookHref?: string | null`.
- Enrich `TourPlannerService.getCatalog` with active `APPROVED` `Hotel`, `DiningVenue`, and `Listing` offerings (excluding vehicle-hire/car-rental listings from along-route stop suggestions in `OverpassPlaceDiscoveryProvider`), plus canonical `/l/...` URLs and real `null`-safe price/rating aggregates.
- **Rich Place Action Card**: remove raw GPS lat/lng; show optional photo, `"On Coastline"` (`কোস্টলাইনে তালিকাভুক্ত`) badge, real "from" price & rating when non-null, primary **Book** link (`?from=plan`), and honest dynamic route CTA (`Set as Start (A)` when origin is empty → `Set as End (B)` when origin exists & destination is empty → `Add stop` when both exist, disabled with `"Already in route"` or `"Maximum 10 stops reached"` when applicable).
- Add compact **Book** links (`?from=plan`) to Coastline items in `PlannerRouteTimeline` and `PlannerAlongRouteList`.
- Persist `{ activeRegion, origin, checkpoints, destination }` in `sessionStorage` (`planner-session.ts`), ignoring corrupt/stale JSON safely, and render a `"Back to planner"` (`প্ল্যানারে ফিরে যান`) link on `/l/[listing]` and `/l/[listing]/book` when `from=plan`.
- Add a 5-second inline Undo toast when `Clear` wipes a route, and an inline `"No matching places found"` empty state + deduplication in search.

### 4.5 Animated Interactions (`route-animation.ts`)
- While `loadingRoute` is true, keep previous route visible as a faint dashed ghost line (`coastline-planner-route-ghost`).
- When new geometry arrives, animate `#006A4E` along cumulative distance via `requestAnimationFrame` (~550 ms), cancelling any in-flight frame on rapid edits, and pop checkpoint markers in as progress reaches them.
- Hovering/focusing or reordering a stop in the timeline highlights its map marker and glides the camera (`easeTo`) when `!reducedMotion`. Disable animations immediately under `prefers-reduced-motion` or `useLite()`.

### 4.6 Accessibility, Typography, Contrast & Full Bangla Parity (`F11`, `F13`, `F14`, `F16`, `F17`, `F19`, `F25`, `F27`, `F28`)
- Enforce `13px` (`text-xs` / caption) minimum for all multi-word labels, chips, and helper copy (`F27`), solid `bg-surface` on content panels (`F15`) for ≥ 4.5:1 contrast (`F28`), and `min-h-11 min-w-11` (44px) touch targets on mobile interactive controls (`F14`).
- Convert along-route stop `<li>` rows to semantic `<button>`s (with separate **Book** `<Link>`), implement ARIA `combobox`/`listbox` + arrow/`Esc` keys in search, add `aria-controls` + arrow-key nav to destination tabs, and announce route/stop updates via `aria-live="polite"` (`F13`).
- Route all visible strings, distance/duration units (`formatDistance` / `formatDuration`), `ShareRouteSheet` (fixing premature `"No active hired rides yet"` and silent copy failure), and `SharedRouteView` (fixing `bg-info` → `bg-primary`, grouping metadata, adding `"Copy to my planner"`) through `t(en, bn)` (`F11`, `F19`, `F25`).
