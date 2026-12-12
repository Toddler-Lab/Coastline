# ADR-004: Light, modern 3D visual direction and one visitor shell

- **Status:** Accepted (product owner approved the design preview on 2026-12-11)
- **Date:** 2026-12-11
- **Supersedes:** ADR-003 (immersive "from above" dark-glass direction), and the parts of PRD FR-18
  (Saved) and FR-21 (theme choice) noted below
- **Affects:** `docs/design.md` (rewritten as v3), `apps/web/DESIGN.md` (new design system record, compacted to a summary on 2026-12-11; the full record is `apps/web/.impeccable/design-full.md`), `docs/build-checklist-wp41-44.md` (build steps),
  `apps/web/PRODUCT.md`, `docs/ux-overhaul-plan.md`, PRD, implementation and delivery plans
- **Reference build:** `apps/web/public/design-preview/index.html`. Serve the web app and open
  `http://localhost:3000/design-preview/index.html`. Note the full file name: Next.js does not
  serve folder index pages from `public/`.

## Context

A UX audit on 2026-12-10 (`docs/ux-overhaul-plan.md` §2) found 30 issues, including:

- **The visitor navbar has three different behaviours.** On top of that, feature pages add their
  own headers, and five separate tab components do the same job.
- **Features are scattered.** One service is reachable at up to four URLs under three names. Help
  exists in four places.
- **The theme definitions contradict each other.** The CSS is light by default and dark through
  the OS setting. `design.md` declared one dark palette. The browser theme colour was hard-coded
  dark.
- **The look is generic.** Smoked glass, aurora gradients, a drone HUD and ambient audio give the
  site a template dark-glass feel.
- **Presses give no feedback.** Pressing a button or link shows no sign that anything is loading
  or navigating.

The product owner was interviewed on 2026-12-10 and 2026-12-11. Their answers are recorded in
`apps/web/PRODUCT.md`.

Two hands of themed visual directions were reviewed and rejected as "too artsy / themed":
survey-sheet cartography, nakshi kantha, Dhaka wall posters, tea terraces, monsoon light, a
folding map packet and an isometric diorama. The owner then pinned the look in words: *"Airbnb,
animation, transition, glassmorphism, rounded corners"*, real photos leading, Bangladesh present
only as subtle touches.

## Decision

1. **Light theme only.** Remove the dark tokens, the `prefers-color-scheme` handling, the theme
   choice and the theme cookie. The browser theme colour becomes the light background.
2. **Modern product UI in the spirit of Airbnb.**
   - Real place photos lead.
   - Rounded white content cards.
   - Frosted light glass **only on floating layers**: the top bar, place bar, bottom bar, sheets,
     the hero search pill and map controls. Content cards stay solid so text is readable in
     sunlight.
3. **Subtle Bangladesh.**
   - Brand colour is Bangladesh flag green `#006A4E`.
   - The flag's red sun (`#E8303F`) appears only as a small dot: the logo, Help, emergency, the
     "you are here" marker.
   - Bangla headings use their own display face.
   - No themed motifs.
4. **Type.**
   - Figtree for English.
   - Baloo Da 2 for Bangla headings, Noto Sans Bengali for Bangla body text.
   - Fonts are self-hosted.
   - English is the primary language; Bangla is a complete second language.
   - Inter, Hind Siliguri, Instrument Serif and JetBrains Mono are retired.
5. **3D at three depths.**
   - **Components:** surfaces sit at three shadow levels lit from one direction. Cards lift and
     tilt toward a fine pointer and sink when pressed.
   - **Space:** the shared element morphs from card photo into the next page's hero via the View
     Transitions API. Sheets spring up; tabs slide.
   - **WebGL in exactly three places:** the home 3D Bangladesh map, the destination spot terrain
     and the route planner's 3D map (MapLibre terrain and extrusions).
6. **Motion and feedback are required on every component.**
   - Every press responds within 100 ms.
   - Every action that waits shows a pending state, with the button keeping its width.
   - Every navigation runs a progress line in the top bar and marks the pressed element.
   - Every content load shows skeletons in the shape of the content.
7. **Adaptive performance.**
   - A `lite` mode (Save-Data, 2G/3G, device memory of 2 GB or less) drops the blur, tilt and
     WebGL, and shortens transitions.
   - `prefers-reduced-motion` removes movement and keeps fades.
8. **Hero media.**
   - Home: the 3D map, with a real photo as its placeholder.
   - Destination and spot: real photo heroes. The destination's 3D terrain lazy-loads below its
     hero.
   - Drone video is removed from heroes and kept only as an optional desktop "Watch flyover".
   - The drone HUD, ambient audio, the Lite/HD toggle and parallax bands are removed.
9. **One visitor shell.**
   - Desktop top bar: Explore · Plan · Trips · Inbox, then search, Help, language and account.
   - Phone bottom bar: Explore · Plan · Trips · Inbox · Account.
   - Inside a destination or spot, a glass place bar holds Overview · Spots/Book · Nearby · Know ·
     Help. It is always visible and is never a dropdown.
10. **Feature structure.**
    - **Saved is removed** from the product: UI, API and table.
    - **Plan** holds the route planner with the guide as a panel.
    - Services use one vocabulary (Stay · Food · Sunbeds · Get around · Things to do ·
      Photographers).
    - Routes are consolidated and renamed, with permanent redirects (`docs/design.md` §6).
11. **Portals** (provider, desk, admin) use the same tokens and components with calmer motion and
    no WebGL.

## Consequences

- **Removed code:**
  - `scenic-landing.css` (3,342 lines) and `ThemeChoice` / `lib/theme.ts`.
  - The drone HUD, the ambient audio control, `FixedVideoBackdrop` on hubs and the dark tokens.
  - The Saved feature end to end.
  - Media: drone videos stay only for the optional flyover. The other clips can move to object
    storage.
- **New dependencies:**
  - Three self-hosted font families.
  - MapLibre 3D terrain (MapLibre is already a dependency).
  - A raster DEM tile source for terrain, which must be free-tier, attributed and work in fixture
    mode.
  - No Three.js unless the terrain proves insufficient. That would be a separate, reviewed
    decision.
- **Performance budget kept from design.md §12:**
  - WebGL loads only on the three pages, after the first paint, and never in `lite` mode.
  - The photo poster is the LCP element.
- **Accessibility:**
  - Glass is never behind body text.
  - Every WebGL scene has a list alternative.
  - Every motion respects `prefers-reduced-motion`.
- **Migration:** see `docs/ux-overhaul-plan.md` §4 (phases 0–7) and `docs/implementation-plan.md`
  §8 (WP-40 to WP-49).

## Alternatives considered

1. **Keep ADR-003's dark glass:** rejected. It is wrong for sunlight use and reads as a template.
2. **A themed Bangladeshi world** (cartography, kantha, terraces, posters): reviewed twice and
   rejected by the owner as too artsy.
3. **Plain category standard without glass or 3D:** rejected because it fails the "modern, 3D,
   animated" brief.

## Amendment 2026-12-12: home video hero

- **Change:** the product owner preferred the drone-video scene of the old landing to the home 3D
  map. The home hero now plays the `bd_cinematic` drone clip, muted and looping, inside the v3
  hero card. Everything else in this ADR stands: light only, no glass behind body text, no
  full-page video backdrop, no drone HUD, ambient audio or Lite/HD toggle.
- **Watermark:** the clips carry the source channel's burned-in watermark near the bottom. The
  video and its poster are cropped by `WATERMARK_CROP` (14% of the clip's height) at every
  aspect ratio, in the home hero and in the destination "Watch flyover" dialog (design.md §7.1,
  §7.2).
- **Accessibility and performance:** a Pause/Play button on every playing clip (WCAG 2.2.2). The
  cropped poster is the LCP element; under reduced motion or in `lite` mode only the poster
  renders and the clip is not fetched. WebGL drops to two places (destination terrain and the
  planner map); `MapHero3D` is removed and `/` loads no MapLibre. *(WP-50 amendment: `/plan` switches from a 3D tilted terrain map to a flat top-down Coastline-themed vector map with no terrain or satellite toggle, while Destination hubs keep 3D terrain.)*
- **Rights:** cropping hides the watermark; it does not license the footage. Confirming Coastline's
  right to use the clips is the product owner's responsibility.
