# Online Navigation & Click Feedback Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Eliminate silent clicks and frozen-feeling page transitions under online latency across `apps/web` by wiring every link, programmatic navigation, action button, and route skeleton into unified immediate pending feedback.

**Architecture:** Upgrade the shared navigation primitives (`ProgressLine`, `NavLink`, `useNavigate`) so every link and router transition drives a continuous top progress bar and control-level pending state; make all `loading.tsx` skeletons synchronous client-localized components so Next.js streams them immediately; migrate all raw `useRouter()` and `next/link` call sites; and lock the invariant with a Vitest architecture guard and a throttled Playwright test.

**Tech Stack:** Next.js 16.4.6 (App Router, `useLinkStatus`), React 19.3.1 (`useTransition`, `useSyncExternalStore`), TypeScript 5.9, Tailwind CSS v4, Vitest 3.2, Playwright 1.65.

**Spec:** [2026-12-13-navigation-click-feedback-design.md](file:///d:/Workplace/Coastline/docs/superpowers/specs/2026-12-13-navigation-click-feedback-design.md)

## Global Constraints

- Light theme only; Flag Green (`#006A4E` / `var(--primary)`) for progress and action spinners; never use Red Sun (`#E8303F`) as a fill, button, or progress bar.
- Respect `prefers-reduced-motion: reduce` and `html.lite` (no shimmer/pulse animations when reduced motion or lite mode is active).
- No showpiece motion or WebGL in Provider, Desk, or Admin portals (`apps/web/src/app/{provider,desk,admin}`).
- Bilingual `en` / `bn` accessible status text (`role="status"`, `aria-live="polite"`).
- Run `C:\Users\BBB#12\.agents\skills\impeccable\scripts\impeccable.cmd detect --json --changed` from `apps/web` after UI edits.

## Review Focus

- **Rapid double-click on slow button-link or `useNavigate` button:** Second click while pending must be a no-op (inert/prevented) and must not double-increment `navigationProgress` or fire duplicate mutations.
- **Same-URL click (clicking the link for the current page):** `useLinkStatus().pending` stays `false` in Next.js, so the button/link must not get stuck in a pending spinner.
- **Mutation error before redirect:** If an API call fails in a flow that uses `pending={busy || nav.pending}`, `busy` resets to `false` in `finally`, `nav.push` is never called, and the user can immediately retry.
- **Reduced motion and `html.lite`:** `.progress-line[data-state='loading']` must still render visibly at 90% static fill without running the indeterminate sheen animation.
- **Synchronous `loading.tsx` with Bangla cookie:** Even without `await getI18n()` on the server, `LocalizedSrLabel` must read `useLanguage()` from the root `LanguageProvider` so screen readers still announce Bangla (`লোড হচ্ছে`) when `lang === 'bn'`.

---

### Task 1: Upgrade `ProgressLine`, `NavLink`, and `useNavigate`

**Files:**
- Modify: `apps/web/src/components/ui/progress-line.tsx`
- Modify: `apps/web/src/app/globals.css:527-580`
- Test: `apps/web/src/components/ui/progress-line.test.tsx`

**Interfaces:**
- Consumes: `useLanguage()` from `@/components/patterns/language`, `LoaderCircle` from `@/components/ui/icons`, `useLinkStatus` from `next/link`, `useRouter` from `next/navigation`.
- Produces:
  - `export type NavLinkPendingStyle = 'none' | 'veil' | 'button' | 'subtle'`
  - `export function NavLink({ veil, pendingStyle, className, children, ...props }: NavLinkProps)`
  - `export function useNavigate(): { pending: boolean; push: (href: string) => void; replace: (href: string) => void; refresh: () => void }`
  - `export function ProgressLine({ className }: { className?: string })`
  - `export function RouteLoadingSignal()`

- [ ] **Step 1: Write failing tests in `apps/web/src/components/ui/progress-line.test.tsx`**

Add tests covering:
1. `useNavigate()` exposes `pending`, `push`, `replace`, and `refresh`, and calling `refresh()` runs `router.refresh()` inside a transition while reporting to `navigationProgress`.
2. `NavLink` with `pendingStyle="button"` renders `data-pending="true"`, `aria-busy="true"`, hides its label wrapper with `opacity-0`, and renders a spinner (`[data-spinner="true"]`) when `useLinkStatus()` returns `{ pending: true }`.
3. `NavLink` with `pendingStyle="subtle"` sets `data-pending="true"` and `aria-busy="true"` without rendering a veil or spinner overlay.
4. `NavLink` with `veil` (legacy prop) continues to render `[data-pending-veil="true"]` identically to `pendingStyle="veil"`.
5. Clicking a `NavLink` while `pending` is `true` calls `event.preventDefault()` so rapid double-clicks do not re-trigger navigation.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test src/components/ui/progress-line.test.tsx`
Expected: FAIL because `pendingStyle` and `useNavigate().refresh` do not exist yet.

- [ ] **Step 3: Implement `NavLinkPendingStyle`, enhanced `NavLink`, and `useNavigate().refresh` in `apps/web/src/components/ui/progress-line.tsx`**

- Add `NavLinkPendingStyle = 'none' | 'veil' | 'button' | 'subtle'`.
- Resolve `const mode: NavLinkPendingStyle = pendingStyle ?? (veil ? 'veil' : 'subtle');`.
- Split an inner client child (`NavLinkInner`) that reads `useLinkStatus()`, reports via `useReportPending(pending)`, and wraps `children`:
  - For `'button'`: wrap `children` in a `span` that fades/shifts (`-translate-y-1 opacity-0`) when `pending` and render a centered `LoaderCircle` (`data-spinner="true"`) matching `Button` in `button-client.tsx`.
  - For `'veil'`: render the existing frosted veil overlay + spinner (`data-pending-veil`).
  - For `'subtle'`: apply `opacity-70 transition-opacity` to a wrapper or set `data-pending="true"` and `aria-busy="true"` on the content.
- Make `NavLink` apply `relative` automatically when `mode === 'button'` or `mode === 'veil'`, and guard `onClick` so clicking while pending does not fire duplicate handlers.
- Add `refresh: () => startTransition(() => router.refresh())` to `useNavigate()`.

- [ ] **Step 4: Add continuous indeterminate sheen to `.progress-line` in `apps/web/src/app/globals.css:527-580`**

- Update `.progress-line[data-state='loading']::after` so after the initial `1.2s` fill to `scaleX(0.9)`, a subtle background highlight (`linear-gradient(90deg, var(--primary) 0%, color-mix(in srgb, var(--primary) 65%, white) 50%, var(--primary) 100%)` with `background-size: 200% 100%`) animates (`progress-sheen 1.4s linear infinite`) so multi-second online loads never look frozen.
- Under `@media (prefers-reduced-motion: reduce)` and `html.lite`, disable `progress-sheen` and keep the static `transform: scaleX(0.9)` bar.

- [ ] **Step 5: Run tests and typecheck**

Run: `pnpm --filter @coastline/web test src/components/ui/progress-line.test.tsx`
Expected: PASS (all existing + 5 new tests).

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/ui/progress-line.tsx apps/web/src/components/ui/progress-line.test.tsx apps/web/src/app/globals.css
git commit -m "feat(web): enhance NavLink pending styles, useNavigate.refresh, and living ProgressLine"
```

---

### Task 2: Synchronous Client-Localized Skeletons & Complete `loading.tsx` Coverage

**Files:**
- Modify: `apps/web/src/components/ui/page-skeletons.tsx`
- Modify: all existing `apps/web/src/app/**/loading.tsx` (44 files — remove `async` and `await getI18n()`)
- Create: 35 missing `loading.tsx` files across `apps/web/src/app/**`:
  - `apps/web/src/app/(visitor)/about/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/account/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/become-a-provider/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/checkout/[draft]/loading.tsx` (`DetailSkeleton`)
  - `apps/web/src/app/(visitor)/d/[destination]/s/[spot]/loading.tsx` (`HubSkeleton`)
  - `apps/web/src/app/(visitor)/d/[destination]/s/[spot]/[service]/loading.tsx` (`ListGridSkeleton`)
  - `apps/web/src/app/(visitor)/destinations/loading.tsx` (`ListGridSkeleton`)
  - `apps/web/src/app/(visitor)/help/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/help/complaints/loading.tsx` (`ListGridSkeleton`)
  - `apps/web/src/app/(visitor)/help/complaints/[ref]/loading.tsx` (`DetailSkeleton`)
  - `apps/web/src/app/(visitor)/help/complaints/new/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/help/emergency/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/help/lost-found/loading.tsx` (`ListGridSkeleton`)
  - `apps/web/src/app/(visitor)/help/lost-found/[ref]/loading.tsx` (`DetailSkeleton`)
  - `apps/web/src/app/(visitor)/help/lost-found/report/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/l/[listing]/book/loading.tsx` (`DetailSkeleton`)
  - `apps/web/src/app/(visitor)/plan/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/privacy/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/routes/[shareCode]/loading.tsx` (`DetailSkeleton`)
  - `apps/web/src/app/(visitor)/search/loading.tsx` (`ListGridSkeleton`)
  - `apps/web/src/app/(visitor)/sign-in/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/sign-up/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/terms/loading.tsx` (`PageSkeleton`)
  - `apps/web/src/app/(visitor)/trips/[ref]/loading.tsx` (`DetailSkeleton`)
  - `apps/web/src/app/dev/components/loading.tsx` (`PageSkeleton`)
  *(Note: verify the exact directory list — `[ref]`/`[slug]`/`[id]` segments that already have `loading.tsx` are converted in-place; only genuinely missing route directories get new files.)*
- Create: `apps/web/src/components/ui/page-skeletons.test.tsx`

**Interfaces:**
- Consumes: `useLanguage()` from `@/components/patterns/language`, `RouteLoadingSignal` from `./progress-line`.
- Produces:
  - `PageSkeleton`, `HubSkeleton`, `ListGridSkeleton`, `DetailSkeleton`, `TripsSkeleton`, `InboxSkeleton`, `TableSkeleton` accepting `{ label?: string; labelEn?: string; labelBn?: string }` with sensible bilingual defaults (`'Loading the page'` / `'পেজ লোড হচ্ছে'`).

- [ ] **Step 1: Write failing tests in `apps/web/src/components/ui/page-skeletons.test.tsx`**

Test:
1. `<PageSkeleton />` renders `role="status"` and announces Bangla (`পেজ লোড হচ্ছে`) when wrapped in `<LanguageProvider initial="bn">` and English (`Loading the page`) when `initial="en"`.
2. Filesystem check: every directory containing a `page.tsx` under `apps/web/src/app` also contains a `loading.tsx`, and zero `loading.tsx` files contain `async function` or `getI18n`.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test src/components/ui/page-skeletons.test.tsx`
Expected: FAIL (missing `loading.tsx` files and existing `async` `loading.tsx` files).

- [ ] **Step 3: Add `LocalizedSrLabel` to `apps/web/src/components/ui/page-skeletons.tsx`**

Create a tiny `'use client'` helper component (or extract `localized-sr-label.tsx`) that reads `useLanguage()` and renders `<span className="sr-only">{label ?? (lang === 'bn' ? labelBn : labelEn)}</span>`, used inside `Region`. Make `label` optional on all skeleton components with accurate default `labelEn`/`labelBn` pairs per shape.

- [ ] **Step 4: Convert all existing `loading.tsx` files to synchronous exports and create missing `loading.tsx` files**

Each `loading.tsx` becomes a 3-line synchronous Server Component:
```tsx
import { PageSkeleton } from '@/components/ui/page-skeletons';

export default function Loading() {
  return <PageSkeleton />;
}
```
(Using the appropriate shape: `HubSkeleton`, `ListGridSkeleton`, `DetailSkeleton`, `TripsSkeleton`, `InboxSkeleton`, or `TableSkeleton`.)

- [ ] **Step 5: Run tests and typecheck**

Run: `pnpm --filter @coastline/web test src/components/ui/page-skeletons.test.tsx`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add apps/web/src/components/ui/page-skeletons.tsx apps/web/src/components/ui/page-skeletons.test.tsx apps/web/src/app
git commit -m "feat(web): make all route loading.tsx skeletons synchronous and complete coverage"
```

---

### Task 3: Migrate Visitor Flows, Auth, Search & Language Refresh from `useRouter()` to `useNavigate()`

**Files:**
- Modify:
  - `apps/web/src/components/flows/job-checkout-button.tsx`
  - `apps/web/src/components/flows/stay-flow.tsx`
  - `apps/web/src/components/flows/food-order-flow.tsx`
  - `apps/web/src/components/flows/sunbed-picker.tsx`
  - `apps/web/src/components/flows/table-flow.tsx`
  - `apps/web/src/components/activities/activity-booking-sheet.tsx`
  - `apps/web/src/components/rides/ride-booking-sheet.tsx`
  - `apps/web/src/components/rides/ride-offers.tsx`
  - `apps/web/src/components/rides/ride-custom-bids.tsx`
  - `apps/web/src/components/rides/rides-directory.tsx`
  - `apps/web/src/components/auth/auth-form.tsx`
  - `apps/web/src/components/auth/account-settings-client.tsx`
  - `apps/web/src/components/patterns/search-field.tsx`
  - `apps/web/src/components/patterns/language.tsx`
  - `apps/web/src/components/patterns/session.tsx`
  - `apps/web/src/components/planner/confirm-plan-sheet.tsx`
  - `apps/web/src/components/planner/delete-shared-route-button.tsx`
  - `apps/web/src/components/planner/shared-route-view.tsx`
  - `apps/web/src/components/planner/tour-planner-studio.tsx`
  - `apps/web/src/components/photographers/marketplace.tsx`
  - `apps/web/src/components/trips/trip-sections.tsx`
  - `apps/web/src/components/trips/photo-job-panel.tsx`
  - `apps/web/src/components/reviews/trip-review.tsx`
  - `apps/web/src/components/complaints/complaint-form.tsx`
  - `apps/web/src/components/complaints/reopen-form.tsx`
  - `apps/web/src/components/complaints/staff-actions.tsx`
  - `apps/web/src/components/lost-found/claim-form.tsx`
  - `apps/web/src/components/lost-found/log-found-form.tsx`
  - `apps/web/src/components/lost-found/owner-actions.tsx`
  - `apps/web/src/components/lost-found/report-form.tsx`
  - `apps/web/src/components/lost-found/staff-actions.tsx`
- Create: `apps/web/src/components/flows/job-checkout-button.test.tsx`

**Interfaces:**
- Consumes: `useNavigate()` from `@/components/ui/progress-line`, `Button` (`pending` prop) from `@/components/ui/button`.
- Produces: Every visitor action button keeps `pending={busy || nav.pending}` (or `pending={nav.pending}`) until the server transition settles; `LanguageRefresh` and `SearchField` trigger `ProgressLine`.

- [ ] **Step 1: Write failing test in `apps/web/src/components/flows/job-checkout-button.test.tsx`**

Test that clicking `JobCheckoutButton` calls `useNavigate().push(...)`, drives `navigationProgress`, and renders the `Button` with `data-pending="true"` while the transition is in flight.

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @coastline/web test src/components/flows/job-checkout-button.test.tsx`
Expected: FAIL (`JobCheckoutButton` currently uses raw `useRouter()` and never passes `pending`).

- [ ] **Step 3: Migrate all 31 visitor/shared `useRouter()` files to `useNavigate()`**

For each file:
- Replace `useRouter()` with `useNavigate()`.
- On any `Button` that triggers `nav.push`, `nav.replace`, or `nav.refresh`: pass `pending={busy || nav.pending}` (or `pending={nav.pending}` when there is no preceding `fetch`).
- On `SearchField`: show a `LoaderCircle` in place of the leading `Search` icon while `nav.pending` is `true` and disable duplicate submits.
- On `LanguageRefresh`: call `nav.refresh()` so switching EN/BN runs `ProgressLine` until server-rendered copy updates.
- Verify mutation error paths still clear `busy` in `finally` so failed submissions never lock the button.

- [ ] **Step 4: Run web unit tests and typecheck**

Run: `pnpm --filter @coastline/web test` and `pnpm --filter @coastline/web typecheck`
Expected: PASS across all tests and zero TypeScript errors.

- [ ] **Step 5: Commit**

```bash
git add apps/web/src/components
git commit -m "feat(web): wire visitor flows, auth, search, and language refresh through useNavigate"
```

---

### Task 4: Migrate Portal & Workspace (`admin`, `desk`, `provider`) `useRouter()` Calls to `useNavigate()`

**Files:**
- Modify:
  - `apps/web/src/components/workspace/admin-listings-client.tsx`
  - `apps/web/src/components/workspace/admin-payments-client.tsx`
  - `apps/web/src/components/workspace/admin-payouts-client.tsx`
  - `apps/web/src/components/workspace/admin-places-editor.tsx`
  - `apps/web/src/components/workspace/admin-platform-clients.tsx`
  - `apps/web/src/components/workspace/admin-providers-client.tsx`
  - `apps/web/src/components/workspace/alerts-manager.tsx`
  - `apps/web/src/components/workspace/order-list.tsx`
  - `apps/web/src/components/workspace/provider-listing-editor.tsx`
  - `apps/web/src/components/workspace/provider-listings-client.tsx`
  - `apps/web/src/components/workspace/provider-onboarding-form.tsx`
  - `apps/web/src/components/workspace/unified-bookings-board.tsx`
  - `apps/web/src/components/workspace/venue-editor.tsx`

**Interfaces:**
- Consumes: `useNavigate()` from `@/components/ui/progress-line`.
- Produces: All workspace/portal mutations and navigations report to the portal `ProgressLine` and keep their triggering `Button` in `pending` until `nav.pending` clears.

- [ ] **Step 1: Audit each of the 13 workspace files for `router.push` / `router.replace` / `router.refresh` and action button `pending` bindings**

Confirm which buttons trigger navigation/refresh (especially row-scoped actions where only the clicked row's button should spin, e.g. `pending={busyId === row.id || (pendingRowId === row.id && nav.pending)}`).

- [ ] **Step 2: Replace `useRouter()` with `useNavigate()` across all 13 workspace files**

Ensure row-level action buttons track the active row ID so clicking one row in a table spins only that row's button while still driving the top `ProgressLine`.

- [ ] **Step 3: Run tests and typecheck**

Run: `pnpm --filter @coastline/web test` and `pnpm --filter @coastline/web typecheck`
Expected: PASS.

- [ ] **Step 4: Commit**

```bash
git add apps/web/src/components/workspace
git commit -m "feat(web): wire provider, desk, and admin workspace actions through useNavigate"
```

---

### Task 5: Migrate Raw `next/link` Imports to `NavLink` + Add Architecture Guard Test

**Files:**
- Modify: all 75 non-test files under `apps/web/src` importing `next/link` (excluding `apps/web/src/components/ui/progress-line.tsx`), grouped by:
  - Visitor & portal pages (`apps/web/src/app/**/*.tsx`)
  - Shared patterns, landing, flows, complaints, lost-found, planner, rides, auth, activities, guide, scenes (`apps/web/src/components/**/*.tsx`)
- Create: `apps/web/src/components/ui/navigation-feedback.guard.test.ts`

**Interfaces:**
- Consumes: `NavLink` (`pendingStyle?: 'none' | 'veil' | 'button' | 'subtle'`) from `@/components/ui/progress-line`.
- Produces: Zero raw `next/link` imports and zero raw `useRouter()` calls outside `progress-line.tsx`, enforced permanently by Vitest.

- [ ] **Step 1: Write the failing architecture guard test in `apps/web/src/components/ui/navigation-feedback.guard.test.ts`**

Scan all `*.ts` / `*.tsx` files under `apps/web/src` (excluding `*.test.*` and `components/ui/progress-line.tsx`) and assert:
1. Zero files match `/from ['"]next\/link['"]/`.
2. Zero files match `/\buseRouter\s*\(/`.

- [ ] **Step 2: Run guard test to verify it fails**

Run: `pnpm --filter @coastline/web test src/components/ui/navigation-feedback.guard.test.ts`
Expected: FAIL listing the remaining `next/link` files.

- [ ] **Step 3: Replace raw `Link` with `NavLink` across all 75 files**

Apply consistent `pendingStyle` rules:
- Links styled with `buttonClass(...)` -> `<NavLink pendingStyle="button" ...>`
- Photo/media cards -> `<NavLink pendingStyle="veil" ...>` (or existing `veil`)
- Text, breadcrumb, footer, nav, workspace switcher, and table row links -> `<NavLink ...>` (defaults to `pendingStyle="subtle"`)
- Brand logo link (`LogoMark` in `logo.tsx`) -> `<NavLink pendingStyle="none" ...>` (drives `ProgressLine` without dimming the brand mark)

- [ ] **Step 4: Run guard test, full web test suite, and typecheck**

Run: `pnpm --filter @coastline/web test` and `pnpm --filter @coastline/web typecheck`
Expected: PASS (0 guard violations, all unit tests green, 0 TS errors).

- [ ] **Step 5: Commit**

```bash
git add apps/web/src
git commit -m "feat(web): migrate all internal links to NavLink and add navigation feedback guard"
```

---

### Task 6: Throttled Online-Latency Playwright Test & Impeccable Verification

**Files:**
- Create: `apps/web/e2e/navigation-feedback.spec.ts` (or place alongside existing Playwright specs in `apps/web/tests/` — check `apps/web/playwright.config.ts` for `testDir`)

**Interfaces:**
- Consumes: Running web app (`pnpm --filter @coastline/web dev` or build), `[data-testid="progress-line"]`, `[data-pending="true"]`, `[data-skeleton]`.

- [ ] **Step 1: Check `apps/web/playwright.config.ts` for `testDir` and existing journey conventions**

- [ ] **Step 2: Write Playwright journey test simulating 1200ms online RSC latency**

Using `page.route` to delay RSC navigation responses (`?_rsc=` or `RSC: 1` header) by `1200ms`:
1. Click a destination card or button-styled `NavLink` -> assert `[data-testid="progress-line"]` reaches `data-state="loading"` within 200ms, the clicked control shows `data-pending="true"` (or `[data-pending-veil="true"]`), and a `[data-skeleton]` renders before the final page resolves.
2. Once the delayed response completes -> assert `[data-testid="progress-line"]` returns to `data-state="idle"` (or `"done"` -> `"idle"`).
3. Repeat with `prefers-reduced-motion: reduce` emulated -> assert `[data-testid="progress-line"]` still transitions to `data-state="loading"`.

- [ ] **Step 3: Run full verification suite**

Run:
1. `pnpm --filter @coastline/web typecheck`
2. `pnpm --filter @coastline/web test`
3. `pnpm --filter @coastline/web build`
4. From `apps/web`: `& 'C:\Users\BBB#12\.agents\skills\impeccable\scripts\impeccable.cmd' detect --json --changed`

Expected: All commands pass with zero errors and no new Impeccable detector regressions.

- [ ] **Step 4: Commit**

```bash
git add apps/web
git commit -m "test(web): add throttled navigation feedback e2e verification"
```
