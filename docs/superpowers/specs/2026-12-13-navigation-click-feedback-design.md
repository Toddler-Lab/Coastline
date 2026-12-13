# Online Navigation & Click Feedback — Design Spec

**Date:** 2026-12-13
**Target:** `apps/web` (Coastline Next.js 16 App Router web application)
**Status:** Approved (Option A selected)

## Intent & Why

When Coastline is deployed online, server-side rendering and route compilation introduce 0.5–4+ seconds of real network and server latency. Today, many links and action buttons give no immediate visual indication that a click registered or that the next page is loading—making the app appear frozen or unresponsive.

Coastline's design system (`apps/web/DESIGN.md`, `docs/design.md` §3.7) already requires:
> *Every press visibly responds; nothing is ever silent while loading. Every action that waits shows a pending state, every navigation shows the progress line, and every data region has a skeleton.*

This design closes the implementation gaps across `apps/web` so that guarantee holds everywhere under real online latency.

## Approaches Considered

1. **Option A — Control-level feedback + living top bar + instant skeletons (Selected):**
   - Every action button stays in its own `pending` spinner until both the API mutation *and* any subsequent navigation/refresh transition finish.
   - Every internal link uses `NavLink` (wired to Next.js `useLinkStatus()`), driving the global `ProgressLine` and showing control-appropriate pending feedback (`veil` on photo cards, spinner on button-styled links, subtle busy state on row/nav links).
   - `ProgressLine` runs on every navigation and keeps a subtle indeterminate shimmer past 1.2s instead of freezing at 90%.
   - All routes render synchronous `loading.tsx` skeletons with zero server-side `cookies()`/`await` delay.
   - *Trade-off:* Calm, matches "Glass Over Real Places", never blocks the whole viewport, and prevents double-clicks at the control level.
2. **Option B — Option A + delayed global "Loading…" pill/backdrop:**
   - Adds a floating glass pill after ~600ms of wait. Rejected as noisier than necessary once every button, link, skeleton, and top bar reliably responds.
3. **Option C — Full-page loading overlay:**
   - Locks and dims the viewport during route transitions. Rejected because it breaks Coastline's calm visual language and blocks users from reading or cancelling.

## Goals, Non-Goals & Anti-Goals

- **Goals:**
  - Zero silent clicks on any internal `<Link>` or programmatic `router.push`/`replace`/`refresh`.
  - Zero dead pause between API mutation completion and route transition completion.
  - Instant route skeletons on every `app/**/page.tsx` route without blocking on server `cookies()`.
  - Continuous, alive `ProgressLine` feedback for multi-second online loads, respecting `prefers-reduced-motion` and `.lite`.
  - Automated Vitest guard so new code cannot silently reintroduce raw `next/link` or `useRouter()` bypasses.
- **Non-Goals:**
  - Changing backend API latency, adding client-side caching/prefetches that alter auth semantics, or introducing a full-screen blocking modal.
  - Adding dark mode, changing brand tokens, or adding showpiece motion to Provider/Desk/Admin portals.
- **Anti-Goals:**
  - `ProgressLine` getting permanently stuck `loading` after an aborted or failed navigation.
  - Double-submission when a user impatiently clicks a slow button twice.

## Constraints

- Light theme only; Flag Green (`#006A4E`) for action/progress indicators; Red Sun (`#E8303F`) never used as a fill, button, or progress bar.
- Motion respects `prefers-reduced-motion` and `html.lite` (`docs/design.md` §3.7).
- No showpiece motion or WebGL in Provider, Desk, or Admin portals; portals keep crisp, fast feedback (`ProgressLine`, `Button pending`, `TableSkeleton`).
- Complete English and Bangla (`en` / `bn`) accessible status announcements (`role="status"`, `aria-live="polite"`).
- Next.js `16.4.6` + React `19.3.1` (`useLinkStatus` from `next/link`, `useTransition` from `react`).

## Architecture Summary

1. **Navigation primitives (`apps/web/src/components/ui/progress-line.tsx` + `globals.css`):**
   - `useNavigate()` wraps `push`, `replace`, and `refresh` in `useTransition()`, reports to `navigationProgress`, and returns `{ pending, push, replace, refresh }`.
   - `NavLink` accepts `pendingStyle?: 'none' | 'veil' | 'button' | 'subtle'` (preserving `veil?: boolean` as a shorthand for `pendingStyle="veil"`). Inside `NavLink`, `useLinkStatus()` drives `ProgressLine`, marks the link `data-pending="true"` / `aria-busy="true"`, and renders either the photo card veil, a centered button spinner (hiding label text cleanly just like `Button`), or a subtle busy dim.
   - `ProgressLine` runs an initial ease-out sweep to ~88% over `1.2s`, then transitions into a continuous subtle indeterminate sheen (`progress-sheen`) while still loading (under `prefers-reduced-motion` or `html.lite`, holds a steady 90% bar with no shimmer).
   - A `NavigationResetObserver` mounted alongside `ProgressLine` resets stale pending counts if `pathname` changes and a transition somehow leaked, while preserving active ref-counted sources.
2. **Instant synchronous route skeletons (`apps/web/src/components/ui/page-skeletons.tsx` + `loading.tsx`):**
   - `page-skeletons.tsx` reads the active language on the client via a small `LocalizedSrLabel` component (`useLanguage()`), eliminating `async` + `await getI18n()` from every `loading.tsx`.
   - Every `apps/web/src/app/**/page.tsx` segment has a synchronous `loading.tsx` matching its layout shape (`PageSkeleton`, `HubSkeleton`, `ListGridSkeleton`, `DetailSkeleton`, `TripsSkeleton`, `InboxSkeleton`, `TableSkeleton`).
3. **Complete call-site migration & regression guard:**
   - All 51 raw `useRouter()` call sites migrate to `useNavigate()`, binding `pending={busy || nav.pending}` on buttons that trigger navigation or refresh.
   - All 75 raw `next/link` call sites migrate to `NavLink` with the appropriate `pendingStyle`.
   - A Vitest architecture guard test asserts no non-test file under `apps/web/src` (except `progress-line.tsx`) imports `next/link` directly or calls `useRouter()` directly for navigation, and that no `loading.tsx` is `async`.
