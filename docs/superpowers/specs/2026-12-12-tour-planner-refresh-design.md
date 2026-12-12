# Tour Planner Refresh — Design Spec

**Date:** 2026-12-12  
**Status:** Approved  
**Route:** `/plan` (and `/routes/[shareCode]`)

## 1. Intent & Why

Transform `/plan` from a generic map-app look into a calm, Coastline-themed flat route planner where Coastline's own places stand out, everyday POI clutter is gone, route interactions feel alive, and booking any Coastline listing takes one click without losing the route.

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Flat top-down Coastline-themed MapLibre vector style (no 3D terrain, no satellite toggle).
- Floating map filter chips: `All · On Coastline · Spots · Food · Stays · Transport · Nature` (EN/BN).
- Clustered, category-coloured Coastline badge pins with a rich place card (photo, `"On Coastline"` badge, real "from" price and rating when available, `Start (A)` / `Checkpoint` / `End (B)`, and primary **Book** action).
- One-click **Book** on every Coastline listing (map card, along-route stops list, and route timeline) with automatic `sessionStorage` route persistence and a `"Back to planner"` return path on listing and booking pages.
- Animated route interactions: progressive road-route draw with a faint dashed ghost line during recompute, stop marker pop-ins as the line reaches them, and timeline ↔ map hover/reorder highlight with smooth camera glide—all respecting `prefers-reduced-motion` and `lite` mode.

### Non-Goals
- Multi-day itineraries or auto-drafting schedules.
- Saving plans to Trips.
- Self-hosted OSRM setup.
- In-planner checkout forms (booking continues to use `/l/[listing]` and `/l/[listing]/book`).
- Changing the existing `Start (A)` → `Checkpoints (≤10)` → `Destination (B)` flow, `"Share with hired ride"`, or the Nautix Guide panel (`?panel=guide`).

### Anti-Goals
- Never use `"Verified"` in a way that implies government, police, or regulatory endorsement; always use `"On Coastline"` / `"Listed on Coastline"` (`কোস্টলাইনে তালিকাভুক্ত`).
- Never invent prices, ratings, opening hours, or travel times; omit missing fields cleanly.
- Never break WCAG 2.2 AA, keyboard navigation, accessible ordered stop-list alternatives, `prefers-reduced-motion`, `lite` mode, or fixture-mode / offline tests.
- Never add dark styles, theme switches, or a Saved feature.

## 3. Approaches Considered

- **Picked — Approach A: Checked-in Coastline MapLibre style on OpenFreeMap vector tiles.**  
  Build a dedicated MapLibre style (`buildCoastlinePlannerStyle`) using OpenFreeMap vector tiles (`https://tiles.openfreemap.org/planet`) with Coastline's light design tokens (`#F7F8F6` ground, soft water, muted road hierarchy, `#14201B` / `#56625C` labels, `#006A4E` route line), plus a flat themed offline fallback style (`buildOfflinePlannerStyle`). Gives full control over every layer's palette, typography, and POI filtering without runtime patching fragility or external raster mismatches.
- **Rejected — Approach B: Runtime restyling of OpenFreeMap Liberty.**  
  Brittle if upstream layer IDs or expressions change.
- **Rejected — Approach C: Third-party raster basemap.**  
  No interactive vector POI filtering or Coastline palette control.

## 4. Detailed Design

### 4.1 Themed Flat Map (No Terrain, No Satellite)
- Remove `PLANNER_PITCH = 50`, `addTerrainToStyle`, `SATELLITE_STYLE`, and the `Map | Satellite` toggle from `apps/web/src/components/planner/tour-planner-map-inner.tsx`.
- Set `pitch: 0` and `maxPitch: 0` for a clear top-down view.
- Style OpenFreeMap vector layers using Coastline's light palette (`#F7F8F6` land, desaturated teal-tinted water, subtle `#E2E7E4` / white road network, `#14201B` primary labels, `#56625C` secondary labels).
- Provide `buildOfflinePlannerStyle()` as a flat light Coastline fallback when tiles are unreachable (offline or fixture/CI mode).

### 4.2 Map Filter Chips & Layer Hygiene
- Floating filter bar: `All · On Coastline · Spots · Food · Stays · Transport · Nature` (EN/BN).
- **Default (`All`)**: Orientation layer (towns, areas, roads/names, water, beaches, landmarks) + tourist-relevant OSM places (quiet, muted text/dots) + Coastline listings (prominent). Everyday POIs (shops, ATMs, banks, offices, clinics) are excluded at the style level.
- **Category chip (`Spots`, `Food`, `Stays`, `Transport`, `Nature`)**: Filters both OSM POI layers and Coastline pins to that category.
- **`On Coastline`**: Hides all OSM POI layers, leaving only the orientation layer and Coastline pins.

### 4.3 Coastline Listings & Easy Booking
- **API & Contracts (`ListedPlannerPlaceDto`)**: Extend with optional `listingType?: 'SPOT' | 'STAY' | 'DINING' | 'ACTIVITY'`, `fromPriceMinor?: number | null`, `currency?: string | null`, `ratingAvg?: number | null`, `ratingCount?: number | null`, and `bookHref?: string | null`.
- **Catalog (`TourPlannerService.getCatalog`)**: Include active approved `Hotel` (`/l/hotel-${slug}`, `bookHref: /l/hotel-${slug}/book`), `DiningVenue` (`/l/dining-${code.toLowerCase()}`, `bookHref: /l/dining-${code.toLowerCase()}/book`), and active approved `Listing` offerings (`/l/activity-${slug}`, `bookHref: /l/activity-${slug}`) with valid coordinates (listing coords or spot fallback), along with real minimum price and published review rating aggregates where available.
- **Clustered Badge Pins**: Render Coastline places via a clustered MapLibre GeoJSON source (`cluster: true`). Zoomed-out clusters show counts and zoom in on click; unclustered pins render as category-coloured rounded badge pins with category icon, small Coastline mark, and name chip.
- **Rich Place Card & Booking**: Clicking a Coastline pin opens the floating card with photo (if present), `"On Coastline"` / `"কোস্টলাইনে তালিকাভুক্ত"` badge, real "from" price and rating (omitted when null), `Start (A)` / `Checkpoint` / `End (B)`, and primary **Book** link (`bookHref + ?from=plan`). Add a compact **Book** link to Coastline items in the route timeline and along-route stops list.
- **Session Route Persistence**: Persist `{ activeRegion, origin, checkpoints, destination }` in `sessionStorage` on `/plan` (ignoring corrupt/stale payloads safely), and render a `"Back to planner"` (`/plan`) link on `/l/[listing]` and `/l/[listing]/book` when `?from=plan` is present.

### 4.4 Animated Interactions
- **Progressive Route Draw & Ghost Line**: While a route edit recomputes, keep the previous route visible as a faint dashed ghost line (`coastline-planner-route-ghost`). When the new route arrives, animate `#006A4E` along its cumulative distance via `requestAnimationFrame`, popping stop markers in as the line reaches their progress along the route. Cancel any in-flight animation frame cleanly on rapid edits.
- **Timeline ↔ Map Sync**: Hovering or reordering a stop in the route timeline highlights its marker on the map and smoothly glides the camera (`easeTo`) to frame it.
- **Motion Safety**: Both progressive route draw and camera glide disable immediately when `prefers-reduced-motion` is active or `useLite()` is true.

## 5. What's Left to the Builder

- Exact MapLibre expression tuning for OpenMapTiles layer classes in `coastline-map-style.ts` (verified against unit tests).
- Exact visual spacing and Tailwind utility classes in `tour-planner-studio.tsx` following `apps/web/DESIGN.md` and passing `.claude/skills/impeccable/scripts/impeccable detect`.
