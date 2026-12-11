# Home video hero (replaces the 3D map), design

Date: 2026-12-12. Size: small change. Base: `claude/v3-ui-must-fixes` (v3, WP-40 to WP-49 done).

## Intent

The product owner preferred the old dev landing's drone-video scene to the v3 home's 3D map. Bring
the video back as the home hero inside the v3 layout, and hide the source channel's burned-in
watermark ("Scenic Relaxation", bottom-left, starting about 92% down every clip) by cropping the
bottom of the frame.

## Goals

- The home hero (`#hero`, the rounded card in `scenic-hero.tsx`) plays `bd_cinematic.mp4` muted, looping,
  inline, in place of `MapHero3D`.
- The watermark is never visible at any viewport size, in the video or in its poster.
- Everything else on the home page stays v3: light panels, search pill, destination photo chips,
  service chips, plan band.

## Non-goals

- No full-page fixed backdrop, no glass content panels, no ambient audio, no Lite/HD toggle, no
  drone HUD (all still retired by ADR-004).
- Destination and spot hubs keep their photo heroes.
- No re-encoding of the video files (ffmpeg is not installed); the crop is done in the page.

## Anti-goals

- Any frame where the watermark shows.
- Hero text that becomes hard to read over bright footage.
- A video that cannot be paused (WCAG 2.2.2), or that downloads for people who asked for reduced
  motion or Save-Data.

## Approaches

1. **Replace the 3D map in the hero card (picked by the product owner).** Keeps the v3 layout and
   gets the cinematic feel back.
2. Full-page fixed backdrop with content scrolling over it, as on old dev. Closest to the old page
   but breaks v3's light, no-glass content rules.
3. Video behind a semi-transparent 3D map. Two heavy layers on the GPU, muddy pins; dropped.

## Design

- **`CroppedVideo`** (new, `components/heroes/cropped-video.tsx`, shared): an `overflow-hidden`
  frame holding the poster `<img>` and the `<video>`. Both media elements are
  `100% / (1 - 0.14)` ≈ 116.3% of the frame's height, anchored to the top, `object-cover` with
  `object-position: top`. Whichever way `object-cover` crops, at least the bottom 14% of the clip
  falls outside the frame, which clears the watermark with margin. The crop ratio is one named
  constant.
- **Poster:** `bd_cinematic_poster.webp`, in the same crop, is the LCP image. The video fades in
  once it can play.
- **Reduced motion or Save-Data:** poster only; the `<video>` is not rendered, so nothing downloads.
- **Pause / Play:** a 44 px glass button in the hero's bottom-right, with an accessible name in EN
  and BN.
- **Readability:** the existing Photo Shade stays over the video.
- **Removed from the home:** `MapHero3D` and the pin preview card. The Destination select and the
  destination chips stay as the ways to pick a place. `map-hero-3d.tsx` has no other user, so it is
  deleted; the shared scene code used by `TerrainSpots3D` stays.
- **Flyover dialog** (`PhotoHero`, destination hubs): the same clips carry the same watermark, so the
  dialog uses `CroppedVideo` too, with the Pause / Play button instead of native controls (the
  native control bar would sit in the cropped strip).
- **Docs:** `docs/design.md` §3.1 (drop "autoplaying video heroes" from Avoid, add the crop rule)
  and §7.1 (the hero is the cropped video), an amendment note in ADR-004, and the WP-46 entry in
  `docs/implementation-plan.md`.
- **Tests:** `scenic-hero.test.tsx` (video present, cropped, poster-only under reduced motion,
  pause toggles), `heroes.test.tsx` (flyover uses the cropped player), the home part of
  `e2e/scenes-3d.spec.ts` (the map hero assertions go; the terrain ones stay).

## Left to the builder

- Fade timing and the button's exact placement within design.md tokens.
- Whether the poster or the video element carries `fetchPriority="high"` (the poster should).

## Open with the product owner

- The clips belong to another channel. Hiding the watermark does not license the footage; whether
  Coastline has the rights is the product owner's call.
