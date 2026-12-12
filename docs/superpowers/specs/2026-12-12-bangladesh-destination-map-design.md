# Interactive Bangladesh Destination Map — Design Spec (v3 UI)

**Date:** 2026-12-12  
**Status:** Approved

## 1. Intent & Why
As Coastline grows beyond its initial 5 seeded destinations, picking a destination from a plain `<select>` dropdown or scanning a long card list becomes cumbersome. Restoring an interactive Bangladesh map — upgraded for the v3 light-only design and independent of admin portal seeding — lets visitors explore Bangladesh geographically, preview tourist spot details on hover/tap, and jump straight into any live destination hub.

## 2. Goals, Non-Goals & Anti-Goals
- **Goals:**
  - Make the interactive Bangladesh destination map available on **both Home (`/`) and `/destinations`** inside `DestinationsSection` with a segmented **`Map | List`** toggle (**Map** as default on both).
  - Include an **independent, built-in bilingual catalog of 22 iconic Bangladesh tourist destinations** across all 8 divisions so the map is immediately rich without requiring admin portal seeding.
  - Automatically **merge live backend `DestinationSummaryDto[]`** into the map: matching slugs upgrade seamlessly to live/bookable district areas (showing real `spotCount`, `services`, `topAlert`, `heroMediaId`, and navigating to `/d/[slug]`), and any new admin-created destination not in the static catalog still appears automatically in a district inferred from its coordinates.
  - Provide **compact hover tooltips** + a **rich side preview card** (stacked below the map on mobile) and **scaling controls** (`All | Bookable now`, division pills, and quick search).
  - Add a subtle **"Pick on map"** shortcut in the hero launcher (`DroneStage`) that smoothly scrolls to `#destinations` and activates Map view.
- **Non-Goals:**
  - No backend database migrations, new API endpoints, or admin CRUD changes.
  - No WebGL / MapLibre tile map on this section (keeps Home fast, offline-safe, and compliant with v3 WebGL/lite rules).
- **Anti-Goals:**
  - Never navigate to a 404 `/d/[slug]` for curated-only destinations not yet in the backend.
  - Never use dark-theme styles or `.glass` behind body text (glass is strictly for the floating hover tooltip).
  - Never imply government endorsement or official authority.

## 3. Constraints
- **v3 Design System (`docs/design.md` v3 & `apps/web/DESIGN.md`):** Light theme only; role tokens (`bg-surface`, `bg-surface-alt`, `text-ink`, `text-muted`, `text-primary`, `bg-primary`, `bg-primary-soft`, `ring-line`); `.glass` only on floating tooltip layers; every navigation uses `NavLink` / `useNavigate` (progress line); respects `prefers-reduced-motion` and `lite` mode.
- **Bilingual (`en` / `bn`):** All UI labels, division names, destination names, taglines, highlights, and accessibility labels support English and Bangla.
- **Accessibility:** Keyboard-focusable district areas (`aria-label`, `focus-visible` ring, Enter/Space support), `aria-pressed` on filter/view toggles, `min-h-11` (44px) touch targets, and `List` view always one click away.

## 4. Approach
- Fill the existing district polygons. Use flag green for districts with a matching live destination and soft green for districts with only coming-soon matches. Filters control which districts are highlighted.
- Map curated destinations to a primary district. For other live destinations, use a matching district slug or the nearest district center to the projected coordinates.
- When multiple results share a district, selecting the district opens a preview with destination choices.
