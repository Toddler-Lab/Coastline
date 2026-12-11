# WP-49 Portals on the new system: design

Sources: [implementation-plan.md](../../implementation-plan.md) §8 WP-49,
[design.md](../../design.md) §3.7, §5.4, §6.3, §7.14–7.16 and §9,
[ux-overhaul-plan.md](../../ux-overhaul-plan.md) §3.6 and finding F10.

## Starting point

`components/workspace/workspace-shell.tsx` already uses the v3 tokens. What it lacks:

- **Flat sidebars.** Admin has 14 items in no order (Payments after Audit Log); provider has 11.
- **Compact bars that differ from §5.4.** Provider shows Calendar instead of Inbox; admin shows
  Destinations, Providers and Listings instead of Approvals and Help desk.
- **No "View site" link and no progress line.** Sidebar links are plain `Link`s, so a portal
  navigation gives no feedback until the route skeleton appears.
- **English-only navigation.** Labels have no Bangla.
- **Title-case labels** ("Photo Studio", "Users & Roles") against the sentence-case rule (§10).

## Decisions

1. **Navigation data in its own module**, `components/workspace/workspace-nav.ts`: pure data and
   helpers, so grouping, compact bars and service-type filtering are unit-tested without React.
   - `NavItem { href, label: { en, bn }, icon, serviceTypes? }`.
   - `NavGroup { id, label: { en, bn } | null, items }`. A `null` label is an unheaded group
     (Today, Overview, Lost & found).
   - `WORKSPACE_NAV: Record<StaffWorkspace, NavGroup[]>` and
     `WORKSPACE_COMPACT: Record<StaffWorkspace, string[]>` (hrefs for the bottom bar).
   - `visibleGroups(workspace, user)` applies the provider service-type filter (unchanged rule: an
     ADMIN or a provider with no approved types sees everything) and drops empty groups.
2. **Groups per design.md §5.4:**
   - Provider: Today · **Sell:** Listings, Calendar, Kitchen, Photo studio, Ride bids ·
     **Customers:** Bookings, Inbox, Reviews · **Money:** Earnings · Lost & found.
   - Desk (unchanged): Scan, Arrivals, Alerts, Lost & found, Complaints.
   - Admin: Overview · **Catalogue:** Destinations, Providers, Listings, Reviews ·
     **Operations:** Bookings, Alerts, Lost & found, Complaints · **Finance:** Payments, Payouts ·
     **System:** Users & roles, Settings, Audit log.
3. **Compact bars per §5.4**, then More:
   - Provider: Today · Bookings · Listings · Inbox.
   - Desk: Scan · Arrivals · Alerts · Lost & found.
   - Admin: Overview · Approvals (`/admin/providers`, the "Providers & Approvals" page) ·
     Help desk (`/admin/complaints`). The compact label may differ from the sidebar label.
   - The More sheet lists every group with its heading.
4. **Header.** One sticky header on every size: on phones it carries the logo and role badge; on
   desktop the logo stays in the sidebar. Both show a persistent **View site** link (to `/`) and
   the account button. The `ProgressLine` sits along the header's bottom edge.
5. **Pending states.** Every sidebar, bottom-bar and More link is a `NavLink`, so the progress line
   runs on each navigation. The route skeletons (`loading.tsx`, `TableSkeleton`) already exist
   for all three portals and keep the line running via the skeleton's loading signal.
6. **Calmer motion.** The shell root gets `data-workspace` and the class `portal`. In `.portal`,
   `--t-slow` is capped at `--t` (sheets settle in 260 ms), and the active sidebar item changes
   colour only (no sliding pill, no tilt, no morph, no WebGL). Reduced motion and `lite` rules
   still apply on top.
7. **Bangla.** Every label, group heading, "View site" and "More" comes in English and Bangla.

## Out of scope

- Portal page bodies (they already use `StaffPage`, `MetricCard` and the shared components).
- The workspace switcher behaviour (unchanged; still in the account menu).
- New routes: §6.3 says portal routes are unchanged.

## Tests

- **Vitest** `workspace-nav.test.ts`: admin and provider group order and headings, every portal
  route in §6.3 reachable from the sidebar, compact bar hrefs, service-type filtering, Bangla
  labels present for every item.
- **Vitest** `workspace-shell.test.tsx`: grouped sidebar landmarks, `aria-current`, View site link,
  compact bar of four or three plus More, Bangla rendering.
- **Playwright** `portals.spec.ts` (desktop project, the viewport set per test): for provider
  (`rafi`), desk (`rana`) and admin, at 1366 and 390 px, every page in that persona's navigation
  loads, never scrolls sideways, and shows the View site link; at 1366 the sidebar headings appear
  in order; at 390 the bottom bar shows the §5.4 items.
