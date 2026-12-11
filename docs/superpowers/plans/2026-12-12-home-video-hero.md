# Home video hero Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the home hero's 3D map with the `bd_cinematic` drone video, cropped so the burned-in watermark never shows, and use the same cropped player in the destination "Watch flyover" dialog.

**Architecture:** One shared client component, `CroppedVideo`, draws a poster and a muted looping video ~116% of its frame's height, anchored top, inside an `overflow-hidden` frame, so the bottom 14% of the clip is always outside the frame. It owns the Pause/Play button and the reduced-motion / lite fallback (poster only). The home hero and `PhotoHero`'s flyover dialog consume it; `MapHero3D` is deleted.

**Tech Stack:** Next.js App Router, React 19, TypeScript, Tailwind v4 tokens, Vitest + Testing Library, Playwright.

**Spec:** `docs/superpowers/specs/2026-12-12-home-video-hero-design.md`

## Global Constraints

- Crop ratio is one named constant: `WATERMARK_CROP = 0.14`; media height = `100 / (1 - WATERMARK_CROP)` % of the frame, `object-cover`, `object-position: top`.
- Home clip `/media/video/bd_cinematic.mp4`, poster `/media/places/bd_cinematic_poster.webp` (same crop).
- Reduced motion (`useReducedMotion()`) or lite (`useLite()`, Save-Data etc.): poster only, no `<video>` element.
- Pause/Play button: 44 px minimum, `glass` pill, EN `Pause video` / `Play video`, BN `ভিডিও থামান` / `ভিডিও চালান`.
- Role tokens only (design.md); no raw hex classes (`v3-foundations.test.ts` enforces).
- No file named `fixed-video-backdrop.tsx`; no `dl-*`/`glass-panel` classes (enforced by `v3-foundations.test.ts`).
- Photo Shade stays over the video.

## Review Focus

1. Very wide or very tall viewports (e.g. 2560×600, 360×800): watermark stays outside the frame — covered by the geometry assertion in Task 1 (top-anchored, height ≥ 116%, `object-top`).
2. Reduced motion toggled after load: the `<video>` unmounts — Task 1 test with `matchMedia` returning `matches: true`.
3. Autoplay blocked by the browser: `play()` rejects; no unhandled rejection and the button shows "Play video" — Task 1 test.
4. Bangla UI: button names switch to BN — Task 1 test.
5. Home page under Save-Data: no `<video>`, poster visible, no MapLibre — Task 2 e2e lite test.

---

### Task 1: `Pause` icon and `CroppedVideo`

**Files:**
- Create: `apps/web/src/components/ui/icon-set/pause.tsx`
- Modify: `apps/web/src/components/ui/icons.tsx` (export `Pause` next to `Play`, line ~86)
- Create: `apps/web/src/components/heroes/cropped-video.tsx`
- Test: `apps/web/src/components/heroes/cropped-video.test.tsx`

**Interfaces:**
- Produces:
  - `export const WATERMARK_CROP = 0.14`
  - `export function CroppedVideo(props: { src: string; poster: string; lang: 'en' | 'bn'; className?: string; controlClassName?: string; posterPriority?: boolean }): JSX.Element`
  - Frame carries `data-cropped-video`; poster `<img alt="">`, video `muted autoPlay loop playsInline`, both with `style.height === '116.27907%'`-ish (computed from the constant) and classes `absolute inset-x-0 top-0 w-full object-cover object-top`.
  - Button is `absolute` with `controlClassName` (default `right-3 top-3`).
  - `Pause` icon from `@/components/ui/icons`.

- [ ] **Step 1: Write the failing tests** in `cropped-video.test.tsx` (mock `window.matchMedia` per test; stub `HTMLMediaElement.prototype.play` to resolve and `pause` to a spy):
  - `renders poster and video cropped from the top` — both media have `style.height` equal to `${100 / (1 - WATERMARK_CROP)}%`, class contains `object-top` and `top-0`; frame class contains `overflow-hidden`; video `muted === true`, has `loop`, `src` as given.
  - `pauses and resumes` — click `Pause video` → `pause` called, button now `Play video`; click → `play` called, button `Pause video`.
  - `shows the poster only under reduced motion` — `matches: true` → no `video`, `img` present, no button.
  - `shows the poster only in lite mode` — `document.documentElement.classList.add('lite')` → no `video` (clean up after).
  - `survives blocked autoplay` — `play` rejects → no unhandled rejection; button reads `Play video` after the rejection settles.
  - `names the button in Bangla` — `lang="bn"` → button `ভিডিও থামান`.

- [ ] **Step 2: Run to see them fail**
  Run: `pnpm --filter @coastline/web exec vitest run src/components/heroes/cropped-video.test.tsx`
  Expected: FAIL (module not found).

- [ ] **Step 3: Implement** `pause.tsx` (Solar `pause-circle-bold-duotone`-style: 50%-opacity circle + two rounded bars, via `createSolarIcon('Pause', …)`) and `CroppedVideo`. Video starts at `opacity-0`, fades to `opacity-100` on `canPlay`/`loadedData` (`transition-opacity duration-700`). Playing state starts `true`; on mount call `ref.play()?.catch(() => setPlaying(false))`. Poster gets `fetchPriority="high"` and `loading="eager"` when `posterPriority`.

- [ ] **Step 4: Run tests** — same command, expected PASS.

- [ ] **Step 5: Commit** — `feat(web): CroppedVideo player that keeps the watermark out of frame`

### Task 2: Home hero plays the cropped video instead of the 3D map

**Files:**
- Modify: `apps/web/src/components/landing/scenic-hero.tsx` (drop `MapHero3D`, `picked`/`pickedDest` preview card, `X` import; poster `<img>` → `CroppedVideo`)
- Delete: `apps/web/src/components/scenes/map-hero-3d.tsx` (no other importer; confirm with grep)
- Modify: `apps/web/src/components/landing/scenic-hero.test.tsx` (first test)
- Modify: `apps/web/e2e/scenes-3d.spec.ts` (replace `home 3D map` describe)
- Modify: `apps/web/e2e/performance.spec.ts` (move `'/'` from `SCENE_PAGES` to `NON_MAP_PAGES`)

**Interfaces:**
- Consumes: `CroppedVideo`, `WATERMARK_CROP` (Task 1).
- Hero: `<CroppedVideo src="/media/video/bd_cinematic.mp4" poster="/media/places/bd_cinematic_poster.webp" lang={lang} posterPriority className="absolute inset-0 -z-20" controlClassName="right-4 top-[calc(var(--topbar-h)+28px)] sm:right-6" />`. `choose(slug)` keeps setting `where` only.

- [ ] **Step 1: Rewrite the first test** in `scenic-hero.test.tsx` as `renders the cropped drone video hero without the 3D map, ambient audio or a Lite/HD toggle`: `#hero [data-cropped-video]` exists, `#hero video` has `src` `/media/video/bd_cinematic.mp4`, no `.maplibregl-canvas`, no `[data-hero-preview]`, `Pause video` button present; keep the existing ambient / Lite / search / Explore assertions. Add `it('falls back to the poster under reduced motion')` with `matches: true` → no `video`, `#hero img[src="/media/places/bd_cinematic_poster.webp"]` present.
- [ ] **Step 2: Run** `pnpm --filter @coastline/web exec vitest run src/components/landing/scenic-hero.test.tsx` — expected FAIL.
- [ ] **Step 3: Implement** the hero change; delete `map-hero-3d.tsx`; update the docblock to say the cropped drone video is the backdrop and the poster is the LCP element.
- [ ] **Step 4: Run** the same tests — PASS; then `pnpm --filter @coastline/web exec vitest run src/app/v3-foundations.test.ts` — PASS.
- [ ] **Step 5: E2E edits.** In `scenes-3d.spec.ts` replace `home 3D map` with `home video hero`: (a) `plays the cropped drone video and the chips fill the search` — `#hero video` attribute `src` = `/media/video/bd_cinematic.mp4`, `Pause video` visible, no `.maplibregl-canvas` after 1500 ms, `expectAccessible(page)`; (b) `keeps the poster and no video in lite mode` — `emulateLite`, `#hero img` visible, `#hero video` count 0, Destinations chip links non-zero. Update the file docblock (two scenes now). In `performance.spec.ts` move `'/'`.
- [ ] **Step 6: Commit** — `feat(web): home hero plays the cropped drone video instead of the 3D map`

### Task 3: Flyover dialog uses the cropped player

**Files:**
- Modify: `apps/web/src/components/heroes/photo-hero.tsx` (lines ~87–115 and the docblock)
- Modify: `apps/web/src/components/heroes/heroes.test.tsx` (`offers "Watch flyover"…` test)

**Interfaces:**
- Consumes: `CroppedVideo` (Task 1). Inside the `Sheet`, when `watching`: `<CroppedVideo src={flyover.src} poster={photo} lang={lang} className="aspect-video w-full rounded-md bg-ink" />`.

- [ ] **Step 1: Update the test**: after clicking `Watch flyover`, `[data-cropped-video] video` has the `src`, `muted === true`, no `controls` attribute, and a `Pause video` button exists.
- [ ] **Step 2: Run** `pnpm --filter @coastline/web exec vitest run src/components/heroes/heroes.test.tsx` — FAIL.
- [ ] **Step 3: Implement**; docblock: "video plays only in the hero home card and this dialog, always cropped".
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** — `feat(web): crop the watermark in the Watch flyover dialog`

### Task 4: Docs

**Files:**
- Modify: `docs/design.md` §3.1 Avoid list (replace `autoplaying video heroes` with `video with a visible third-party watermark; video without a pause control`), add under §3.1 or §3.7 a line: home hero video is muted, looping, cropped by `WATERMARK_CROP`, poster-only under reduced motion and lite; §7.1 hero bullet: cropped drone video replaces the 3D map, pin bullets removed, chips + Destination select remain the pickers.
- Modify: `docs/ADR-004-light-modern-3d-direction.md` — append `## Amendment 2026-12-12` (home hero is the cropped drone video; 3D map hero retired; terrain on hubs and planner map stay; footage rights are the product owner's responsibility).
- Modify: `docs/implementation-plan.md` WP-46 entry — note `MapHero3D` retired 2026-12-12 in favour of the home video hero.
- Modify: `apps/web/DESIGN.md` only if it mentions the 3D map hero or bans video heroes (grep first).

- [ ] **Step 1:** Make the edits.
- [ ] **Step 2:** `pnpm exec prettier --check docs apps/web/DESIGN.md` — no errors on touched files.
- [ ] **Step 3: Commit** — `docs: home hero is the cropped drone video (ADR-004 amendment)`

### Task 5: Verify

- [ ] `pnpm --filter @coastline/web typecheck` (or `exec tsc --noEmit`) — 0 errors.
- [ ] `pnpm --filter @coastline/web lint` — 0 errors.
- [ ] `pnpm --filter @coastline/web test` — all pass.
- [ ] Playwright: `scenes-3d.spec.ts`, `performance.spec.ts`, `a11y.spec.ts` (needs API + DB per local env notes) — pass, or record what could not run.
- [ ] Browser check at 1280 and 360 px: video plays, no watermark at the bottom edge, pause works, text readable.
