# Build checklist: WP-41 to WP-44 (layout and feature organisation)

**Audience:** web and API engineers building the v3 shell · **Status:** ready to build ·
**Date:** 2026-12-11

**Specs this checklist implements:**

- [design.md](design.md) v3 §3–§6
- `apps/web/DESIGN.md` (map) and `apps/web/.impeccable/design-full.md` (full token record)
- [ADR-004](ADR-004-light-modern-3d-direction.md)
- Reference build: `apps/web/public/design-preview/index.html`

**Before writing code:** read `apps/web/node_modules/next/dist/docs/`, as `apps/web/AGENTS.md`
requires (Next 16 has breaking changes). In particular, read:

- `01-app/03-api-reference/04-functions/use-link-status.md`
- `01-app/02-guides/view-transitions.md`
- the `loading.js` file conventions

File paths are relative to `apps/web/` unless stated otherwise. Do the work packages in order.
Each step lists what to change and how to check it. Run the quality gates in
[testing.md](testing.md) §4 and §4.1 at the end of each work package.

---

## WP-41 Light-only foundations

### 41.1 Tokens

**`src/app/globals.css`:**

1. Replace the `:root` values with the DESIGN.md colours. Keep the role names components already
   use (`--bg`, `--surface`, `--surface-alt` → map to `surface-sunk`, `--fg` → ink, `--muted`,
   `--line`, `--primary` / `--action-bg` → flag green, `--primary-soft`, `--danger`, `--warn`,
   `--success`, `--info`), so existing components keep working.
2. Add the new tokens:
   - `--sun`
   - `--glass`, `--glass-strong`, `--field-pill`, `--glass-edge`, `--glass-line`, `--blur`
   - `--sh-1` to `--sh-3`
   - `--r-sm` to `--r-xl`, `--r-float`
   - `--ease`, `--spring`, `--t-fast` / `--t` / `--t-slow`
3. Delete:
   - `:root[data-theme='dark']`
   - both `@media (prefers-color-scheme: dark)` blocks
   - the dark `.coastal-mesh` rules
   - the `--media-*` and `--sun-soft-bg-dark` dark leftovers
4. Map the tokens in `@theme inline` so Tailwind utilities (`bg-surface`, `shadow-…`,
   `rounded-…`) resolve to them.
5. Add the `html.lite` overrides and the reduced-motion block. Copy them from the preview's
   `<style>`: the `html.lite` rule and `@media (prefers-reduced-motion: reduce)`.

**Check:** `grep -rn "data-theme\|prefers-color-scheme" src` returns nothing.

### 41.2 Remove the theme feature

- Delete `src/lib/theme.ts` and `src/components/patterns/theme-choice.tsx`.
- Remove the `ThemeChoice` usage in `src/components/dev/component-gallery.tsx` and the theme
  cookie read in `src/app/dev/components/page.tsx`.
- `src/components/planner/tour-planner-map-inner.tsx`: remove the `data-theme` observer and always
  use the light map style.

**Check:** `pnpm --filter @coastline/web typecheck`.

### 41.3 Fonts

- Copy `public/design-preview/fonts/*.woff2` to `public/fonts/` (or `src/app/fonts/`).
- `src/app/layout.tsx`:
  - Replace `Inter`, `Hind_Siliguri`, `Instrument_Serif` and `JetBrains_Mono` with `next/font/local`
    declarations for Figtree (`--font-sans`), Baloo Da 2 (`--font-bn-display`) and Noto Sans
    Bengali (`--font-bn`). Include the Bengali subset files.
  - Set `viewport.themeColor` to `#F7F8F6`.
- `globals.css`: `:lang(bn) h1, :lang(bn) h2, :lang(bn) h3 { font-family: var(--font-bn-display) }`,
  and Bangla body line height 1.65.

**Check:** switch to বাং and confirm the headings render in Baloo Da 2.

### 41.4 Retire the old visual layer

- Remove `@import './scenic-landing.css'` and delete `src/app/scenic-landing.css` (3,342 lines).
  Its 15 users are listed below. Until WP-47 rebuilds the hubs, each needs either its `dl-*` classes
  replaced with Tailwind token utilities or the component deleted:
  - `(visitor)/layout.tsx` (drop `drone-landing-scope`)
  - `landing/landing-nav.tsx` (replaced in WP-43)
  - `landing/ambient-audio-control.tsx`, `landing/fly-transition.tsx`,
    `landing/coastal-spot-marquee.tsx` (**delete**)
  - `landing/scenic-hero.tsx`, `landing/explore-landing-view.tsx`,
    `landing/destinations-section.tsx` (home, rebuilt in WP-44 §44.6)
  - `landing/destination-hero.tsx`, `landing/destination-scenic-view.tsx`,
    `landing/destination-spot-hub.tsx`, `landing/destination-support.tsx` (destination hub)
  - `landing/spot-hero.tsx`, `landing/spot-page-content.tsx` (spot hub)
  - `patterns/workspace-switcher.tsx`
- Delete `landing/fixed-video-backdrop.tsx`, `landing/landing-trust-strip.tsx` and
  `landing/landing-account-section.tsx`. The home sections are removed by ADR-004.
- Replace `glass-panel`, `glass-card`, `glass-tile`, `coastal-mesh` and `var(--glass…)` in the 43
  components that use them:
  - content panels → `bg-surface rounded-[28px] shadow-[var(--sh-1)] ring-1 ring-line`
  - floating layers only → a new `.glass` utility
- Replace the 33 raw hex utility classes (`bg-[#…]`, `text-[#…]`) and the `text-white` /
  `white/NN` classes used outside media with role tokens.

**Checks:**

- `grep -rn "dl-\|drone-landing-scope\|coastal-mesh\|glass-card\|glass-panel" src` returns nothing.
- `impeccable detect` on `src/app/globals.css` is clean.

### 41.5 Logo and container

- `src/components/patterns/logo.tsx`: replace with the new mark (red sun over two waves on
  `#006A4E`). Copy the SVG from the preview's top bar.
- Add `src/components/ui/container.tsx` (`max-w-[1200px]`, 16/24/32 px side padding) and use it
  wherever `max-w-[1280px]`, `max-w-3xl…5xl` or `max-w-[1200px]` are used as page widths today.

**WP-41 done when:**

- No dark rule remains.
- Every page renders light, even with the OS in dark mode.
- Every page passes contrast.

---

## WP-42 Motion and feedback kit

| # | File | Change |
|---|---|---|
| 42.1 | `src/lib/motion.ts` (new) | `isLite()` (Save-Data, `effectiveType` 2G/3G, `deviceMemory` ≤ 2) and `useReducedMotion()`. A small inline script in `layout.tsx` sets `html.lite` before first paint |
| 42.2 | `src/components/ui/button.tsx` | Add `pending` and `size="lg"`. Pending keeps the width (absolute spinner, label fades), sets `aria-busy` and inert. Add a ripple on primary buttons, press scale 0.97 and hover lift. Also accept the `useFormStatus` pending state for Server Action forms |
| 42.3 | `src/components/ui/progress-line.tsx` (new) | A 3 px brand bar along the bottom of `AppHeader`, driven by a navigation-pending store. Every `Link` in the shell and cards uses a wrapper (`NavLink`) that reports `useLinkStatus().pending` to the store and shows a pending veil on cards. Router pushes use `useTransition`. Announce "Loading …" in a polite live region |
| 42.4 | `src/components/ui/skeleton.tsx` (new or extend `feedback-states.tsx`) | `Skeleton.Block`, `.Text`, `.Card`, `.Row`, `.Ticket` with a 1.4 s shimmer and a static fill under reduced motion |
| 42.5 | `loading.tsx` files (none exist today) | Add one per page shape: `(visitor)/loading.tsx` (generic), `(visitor)/d/[destination]/loading.tsx` (hub), `(visitor)/d/[destination]/[service]/loading.tsx` (list grid), `(visitor)/l/[listing]/loading.tsx` (detail), `(visitor)/trips/loading.tsx`, `(visitor)/inbox/loading.tsx`, `provider/loading.tsx`, `desk/loading.tsx`, `admin/loading.tsx` (table rows) |
| 42.6 | `src/components/ui/toast.tsx` | Spring in from under the top bar, check icon, 3 s, `role="status"` |
| 42.7 | `src/components/ui/sheet.tsx` | Spring up on phones, scale-fade on desktop, scrim fade, exit motion (visibility delayed by `--t-slow`) |
| 42.8 | `src/components/ui/tabs.tsx` (new) | One `Tabs` with a sliding pill (`motion` layoutId or measured left/width) |
| 42.9 | `src/components/dev/component-gallery.tsx` | Show every component in rest, hover, focus, press, pending, disabled, error, empty and skeleton states, in English and Bangla |

**WP-42 done when:**

- Vitest covers the `Button` pending and disabled states and `Tabs` keyboard navigation.
- In Playwright with Slow 3G throttling, clicking a destination card shows the progress line and
  the hub skeleton before content.

---

## WP-43 One visitor shell

### 43.1 AppHeader

- New file `src/components/shell/app-header.tsx`. It replaces `landing/landing-nav.tsx`.
- **One layout on every visitor page:**
  - logo
  - `VISITOR_AREAS` links (Explore · Plan · Trips · Inbox with unread badge) with a sliding pill
  - search button (opens `SearchSheet`)
  - `HelpTopButton` (red dot, `aria-label`)
  - language switch
  - `AccountMenuButton`
  - `ProgressLine`
- **Phones:** logo, search, Help and language only.
- **Delete:**
  - the `isHub`, `isHome` and `hidesBottomBar` branches
  - the duplicate Planner, Search and Trips pills
  - `VirtualGuideTopButton` (the guide moves into Plan in WP-48)
  - `ScrollProgressBar`

### 43.2 BottomBar

In `src/components/patterns/visitor-nav.tsx`:

- Rename `VISITOR_NAV` to `VISITOR_AREAS`: Explore `/`, Plan `/plan`, Trips `/trips`, Inbox
  `/inbox`, Account `/account`.
  - Plan matches `/plan` and `/routes`.
  - Explore matches `/`, `/d/`, `/destinations`, `/search` and `/l/`.
- Remove Saved.
- Keep the sliding pill.
- Replace `hidesBottomBar()` with an action-bar slot: flow pages (`/l/[l]/book`, `/checkout`, the
  sunbed picker) render `<ShellActionBar>` and the shell hides the bottom bar only while that slot
  is filled.

### 43.3 PlaceBar

- Replace `landing/place-route-navigation.tsx` and `patterns/section-tabs.tsx` (portal mode) with
  `src/components/shell/place-bar.tsx`, rendered by `(visitor)/d/[destination]/layout.tsx` directly
  under the header.
- Glass, sticky, scrollable on phones; never a dropdown.
- Back link to Bangladesh (or to the destination on a spot).
- Tabs:
  - destination: Overview · Spots · Book · Know · Help
  - spot: Overview · Book · Nearby · Know · Help
  - **every href stays at its own scope** (fixes N8)
- Delete `patterns/hub-navigation.tsx` and the `HubNavigationProvider` in `(visitor)/layout.tsx`.

### 43.4 Page frame

- `patterns/visitor-main-shell.tsx`: always pad the top by `--top-h` plus 32 px, and by the
  PlaceBar height inside `/d/*`. Hubs opt into running under the translucent header with
  `<PhotoHero underHeader>`, which supplies its own spacing. Error and empty states therefore never
  render under the bar (fixes N3).
- `src/components/shell/page-header.tsx` (new): breadcrumb, title, subtitle, actions. Use it on
  every non-hub page in place of the current headers:
  - `glass-panel` headers in `rides/rides-directory.tsx` and `flows/sunbed-picker.tsx`
  - the custom header in `patterns/destination-service-shell.tsx`
  - the back-arrow header on `/help`
  - the planner's own title panel
- Replace the in-page tab systems with `Tabs`:
  - `trips/page.tsx` nav
  - `inbox-view.tsx` tablist
  - photographers views
  - the rides fixed/custom toggle

### 43.5 Error and empty states

- `(visitor)/page.tsx`: render an `ErrorState` with retry when the destinations fetch fails
  (today the page is blank).
- Add `error.tsx` under `(visitor)/` and `(visitor)/d/[destination]/`.
- Photographers: show `EmptyState` / `ErrorState` instead of a blank page.

### 43.6 Clean-up

- Remove `HelpButton()` (returns `null`) and its mount in `(visitor)/layout.tsx`.
- Convert hero `<a>` links to `Link`.

**WP-43 done when:**

- The Playwright shell test passes on `/`, `/d/coxs-bazar`, `/d/coxs-bazar/s/laboni-beach`,
  `/l/<any>`, `/trips` and `/help`.
- No horizontal overflow at 320 or 390 px.
- `e2e/responsive.spec.ts` is updated.

---

## WP-44 Information architecture and routes

### 44.1 Service vocabulary

In `src/lib/services.ts`:

- `SERVICE_KEYS` becomes `stay`, `food`, `sunbeds`, `rides`, `things-to-do`, `photographers`.
- Labels and Bangla labels: Stay/থাকা, Food/খাবার, Sunbeds/সানবেড, Get around/যাতায়াত,
  Things to do/করণীয়, Photographers/ফটোগ্রাফার.
- `boats`, `tours`, `tickets` and `activities` map to `things-to-do`. Transfer boats map to `rides`.
  `shopping` and `facilities` become the Nearby info layer, not services.
- Remove `globalHref`. `serviceHref(key, d?, spot?)` returns `/d/[d]/[key]?spot=` when a
  destination is known, and `/search?type=key` otherwise.
- Drive the service chips, filters, ticket icons and the footer from this list.

### 44.2 Place routes

| Route | Today | Change |
|---|---|---|
| `/d/[d]/[service]/page.tsx` | Handles services plus `spots`, `know`, `help` | Accept the new keys and `book`. Read the `spot` search param to preselect the spot chip. Redirect `activities` → `things-to-do` |
| `/d/[d]/s/[s]/[service]/page.tsx` | Spot-level services | Keep only `book`, `nearby`, `know`, `help`. Service keys redirect to `/d/[d]/[key]?spot=[s]` |
| Sunbeds | `/sunbeds`, `/sunbeds/[beachPoint]`, scoped variants | Single picker at `/d/[d]/sunbeds?spot=&date=`. `/sunbeds/[point]` resolves the destination and spot server-side, then redirects |

### 44.3 Redirects

Add these to `next.config.ts` `redirects()`, all permanent, keeping query strings. They implement
design.md §6.2.

- `/planner` → `/plan`
- `/guide` → `/plan?panel=guide`
- `/saved` → `/trips`
- `/nearby` → `/search?type=nearby`
- `/profile` → `/account`
- `/stays` → `/search?type=stay`
- `/dining` → `/search?type=food`
- `/activities` → `/search?type=things-to-do`
- `/photographers` → `/search?type=photographers`
- `/sunbeds` → `/search?type=sunbeds`
- `/d/:d/activities` → `/d/:d/things-to-do`
- `/d/:d/s/:s/:service(stay|food|sunbeds|rides|things-to-do|photographers)` →
  `/d/:d/:service?spot=:s`
- Change the existing `/rides` → `/d/coxs-bazar/rides` to `/search?type=rides`.

Then:

- Move the pages: `(visitor)/planner` → `(visitor)/plan`, `(visitor)/profile` → `(visitor)/account`.
- Delete `(visitor)/stays`, `dining`, `activities`, `photographers`, `sunbeds`, `nearby` and
  `guide` once their content lives in `/search` or `/d/[d]/…`.
- Update the hard-coded links found in `src` (7× `/planner`, 2× `/profile`, and one each of
  `/guide`, `/stays`, `/dining`, `/sunbeds`, `/photographers`, `/rides?route=`), and the virtual
  guide's server-side link allowlist (security.md §11).

**Check:** a new `e2e/redirects.spec.ts` with one case per rule.

### 44.4 Search as the cross-destination directory

`(visitor)/search/page.tsx`:

- Support `type=` for every service key plus `nearby`, with destination and spot filters.
- Use the List shape: `PageHeader`, filter chips, grid, map toggle.

### 44.5 HelpHub

- Extract `src/components/help/help-hub.tsx` from `/help/page.tsx` and `patterns/help-sections.tsx`.
- Use it in `/help` and in `/d/[d]/help` and `/d/[d]/s/[s]/help` (the `[service]` pages' `help`
  branch), scoped by props.
- Remove the help column from `patterns/site-footer.tsx` and keep one "Help & emergency" link.

### 44.6 Home made actionable

- Rebuild `(visitor)/page.tsx` per design.md §7.1:
  - `PhotoHero` (the 3D map comes in WP-46)
  - search pill and destination photo chips
  - Continue row (next ticket, open request), from `trips-server.ts`
  - destination cards
  - service chips that link through `serviceHref`, opening a destination picker sheet when no
    destination is chosen
  - plan band
- `patterns/site-footer.tsx`: generate destinations from data. Remove "Bangladesh 2026" and the
  "Next-generation …" copy.

### 44.7 Remove Saved (WP-45, run together with WP-44)

| Layer | Files |
|---|---|
| Web | Delete `components/patterns/save-button.tsx` and `(visitor)/saved/page.tsx`. Remove SaveButton usage in `(visitor)/l/[listing]/page.tsx` and `landing/spot-page-content.tsx`, Saved links in `patterns/site-footer.tsx` and `patterns/visitor-nav.tsx`, and saved strings in `lib/i18n.ts` |
| API | Delete `apps/api/src/modules/saved/` (controller, module, service) and its import in `app.module.ts`. Split `checkout/checkout-and-saved.spec.ts` to keep the checkout cases. Remove saved setup from `common/testing/integration-fixture.ts` |
| Contracts | `packages/api-contracts/src/index.ts`: remove saved types and the listing-card `saved` field |
| Database | `packages/db/prisma/schema.prisma`: remove `SavedItem`. A **new** migration `drop_saved_items` drops the table. Never edit `20261117130000_workspaces_and_saved` |

**Check:** `grep -rni "saveditem\|/saved\|SaveButton" apps packages` returns only migration
history.

**WP-44 and WP-45 done when:**

- Every redirect test passes.
- Each service has one name in each language everywhere.
- Spot tabs never leave the spot.
- Home service chips always lead to a list.
- The journeys in `e2e/journeys` pass on the new routes.

---

## Order and estimates

| Step | Size | Depends on |
|---|---|---|
| WP-41 | M (2–3 days) | – |
| WP-42 | M (2–3 days) | WP-41 tokens |
| WP-43 | M (2–3 days) | WP-42 Tabs, ProgressLine |
| WP-44 + WP-45 | M + S (3–4 days) | WP-43 PlaceBar |

Each work package is one branch off `dev` with its own PR, and the site works after each merge.
After WP-44, continue with WP-46 to WP-49 in [implementation-plan.md](implementation-plan.md) §8.
