# UX Overhaul Plan: navigation, feature structure, light 3D redesign

**Audience:** the Coastline team (design and web engineering) · **Status:** approved 2026-12-11
([ADR-004](ADR-004-light-modern-3d-direction.md)) · **Audit date:** 2026-12-10 · **Scope:** visitor
site first, then provider, desk and admin portals.

Related documents:

- Product facts and owner decisions: `apps/web/PRODUCT.md`.
- Tokens: `apps/web/DESIGN.md` (summary) and `apps/web/.impeccable/design-full.md` (full record).
- File-by-file build steps for phases 1–4: [build-checklist-wp41-44.md](build-checklist-wp41-44.md).
- Screens, navigation, routes and motion rules: [design.md](design.md) v3.
- Approved reference build: `apps/web/public/design-preview/index.html` (serve the web app and
  open `/design-preview/index.html`).
- Work packages: [implementation-plan.md](implementation-plan.md) §8.

Evidence for the audit (§2) came from reading `apps/web/src` and from screenshots at 1440×900 and
390×844, taken with the web app running and the API offline.

---

## 1. Summary

Coastline has many features, but they were hard to find and every area looked different. The
audit found three root causes:

1. **No single shell.** One navbar changed shape in three ways, and feature pages added their own
   headers, tab systems and canvases.
2. **Features were arranged by build history, not by what the tourist is doing.** One service had
   up to four URLs and three names. Help lived in four places.
3. **Three conflicting theme definitions,** dressed in a generic dark-glass look. Pressing a button
   gave no sign that anything was loading or navigating.

The approved answer:

- **One light, modern 3D design system.** Real photos lead, with frosted glass on floating layers,
  rounded cards that lift and press, spring motion, and WebGL in three places.
- **Feedback on every press:** pending buttons, a navigation progress line and skeletons.
- **One visitor shell** with four areas: **Explore · Plan · Trips · Inbox** (plus Account), and
  Help on every screen.
- **One service vocabulary, fewer URLs,** and no Saved feature.

It is delivered in seven phases (§4) that each ship on their own.

---

## 2. Issues found

Severity: **P0** breaks a task or a layout · **P1** confuses or slows users · **P2** consistency
and craft.

### 2.1 Navigation and shell

| # | Sev | Issue | Where |
|---|---|---|---|
| N1 | P0 | **Mobile top bar overflows at 390 px.** It holds Planner, Search, Guide, Help, language and Sign-in. Sign-in is clipped off screen and the brand name is hidden. | `landing/landing-nav.tsx` (right cluster) |
| N2 | P0 | **Destination and spot sections are hidden in a dropdown below 1536 px** (`2xl`). On common laptops (1366, 1440) and on every phone, the 10 destination sections sit behind one small pill. | `patterns/section-tabs.tsx` (`2xl:hidden` trigger) |
| N3 | P0 | **Error and empty states on hub routes render under the fixed navbar.** Hub routes drop top padding because they expect a hero. With no hero, the error card collides with the nav. | `patterns/visitor-main-shell.tsx` (`hasHero ? 'pt-0'`), seen on `/d/coxs-bazar` and `/d/.../s/...` |
| N4 | P0 | **Home renders a blank page when the API fails.** Nothing is shown below the nav: no error and no retry. `/photographers` is also blank. | `/(visitor)/page.tsx`, `photographers/marketplace.tsx` |
| N5 | P1 | **The navbar has three behaviours.** Home shows no links. `/d/*` replaces the global links with section tabs portalled in, so Saved, Inbox and Profile disappear and an extra Trips button appears. Other pages show 7 links. | `landing-nav.tsx`, `hub-navigation.tsx` |
| N6 | P1 | **On desktop, home gives no route to Saved, Trips or Inbox** except the account menu. | `landing-nav.tsx` (`!isHome`) |
| N7 | P1 | **Controls move.** The bottom bar hides on detail, sunbed and checkout pages, a Trips pill appears in the top bar instead, and Planner and Search show as icons on mobile only. | `visitor-nav.tsx` `hidesBottomBar`, `landing-nav.tsx` |
| N8 | P1 | **Spot tabs leave the spot.** The Photographers and Sunbeds tabs on a spot link to the destination level, so the spot context is lost. | `landing/place-route-navigation.tsx` |
| N9 | P1 | **Tab labels differ between levels.** The destination says *Know* and *Help*; the spot says *Before You Go* and *Help & Safety*. The spot "Book" tab is named *Explore & Book*. | `place-route-navigation.tsx` |
| N10 | P1 | **Destination tab row has 10 tabs**; the spec says 7 (Overview · Spots · Stay · Food · Move · Do · Help). | same |
| N11 | P2 | **Hero CTAs use `<a>`**, which forces full page reloads, and hard-coded colours (`bg-[#071316]/62`, `hover:bg-[#148f85]`). | `landing/destination-hero.tsx` |
| N12 | P2 | Dead code: `HelpButton()` returns `null` but is still mounted in the layout. | `patterns/help-drawer.tsx`, `(visitor)/layout.tsx` |

### 2.2 Feature organisation (information architecture)

| # | Sev | Issue |
|---|---|---|
| F1 | P0 | **Home describes services but you cannot act on them.** The services showcase is informational only by spec ("without links or booking actions"). A tourist reads "Sunbeds", "Rides" and so on and has nowhere to tap. (`explore-services-section.tsx` has 2 links, both unrelated.) |
| F2 | P1 | **The same service lives at up to four URLs.** Example: stays at `/stays`, `/d/[d]/stay` and `/d/[d]/s/[s]/stay`. Sunbeds at `/sunbeds`, `/sunbeds/[point]`, `/d/[d]/sunbeds` and `/d/[d]/s/[s]/sunbeds`. Rides, activities and photographers each have a global and a scoped version. |
| F3 | P1 | **One service, three names.** Stays / Stay / Hotels & Resorts / থাকা. Dining / Food / Dining & Sunbed Delivery. Rides / Move. Activities / Do. The URL slugs differ too (`/dining` versus `/food`, `/stays` versus `/stay`). |
| F4 | P1 | **Help exists in four places with different content:** the Help sheet, `/help`, `/d/[d]/help` and `/d/[d]/s/[s]/help`, plus the footer's help column and the destination hero's "Help & 999" button. |
| F5 | P1 | **Planning tools overlap.** `/planner` (route builder), `/guide` plus a Guide button in the nav (Nautix chat), and `/nearby`, which repeats the spot "Nearby" section. Three entry points answer one question: what should I do and in what order? |
| F6 | P1 | **Provider tooling inside a visitor page.** `/photographers` has a fourth view, *Photographer studio · UI preview* (`view === 'studio'`), for photographer setup. Visitors see it, but it belongs in `/become-a-provider` and `/provider`. |
| F7 | P1 | **Saved is a top-level tab** even though it is planning material. Requests (photographer and ride bids) are split between `/photographers` views and Trips. |
| F8 | P2 | **The footer is hard-coded**, with 3 destinations and a fixed services list. This breaks the "data shapes the screen" principle: a fourth destination never appears there. |
| F9 | P2 | **Home has marketing sections with no task:** trust strip, account section, spot marquee, "Bangladesh 2026" badge, "Next-generation tourism platform" copy. |
| F10 | P2 | **Admin sidebar has 14 flat items in no clear order.** For example, Payments and Payouts come after Audit Log. The provider sidebar has 11 items. |

### 2.3 Visual system and layout ("looks generic")

| # | Sev | Issue |
|---|---|---|
| V1 | P0 | **Theme conflict.** `globals.css` has light defaults plus `[data-theme=dark]` and `prefers-color-scheme: dark` blocks. `layout.tsx` sets `themeColor: '#071316'`. `design.md` 3.1–3.2 says one dark palette. `ThemeChoice` still exists. Tourists with a dark-mode phone get a dark-glass site in sunlight. |
| V2 | P1 | **Generic dark-glass look:** smoked glass, aurora mesh gradient, backdrop blur on every bar, drone HUD (REC, timecode, ALT x M, coordinates), ambient audio and Lite/HD video toggles. These are decorative layers that do not help a task and read as a template. |
| V3 | P1 | **Two parallel style systems.** `scenic-landing.css` (3,342 lines of `dl-*` classes) sits alongside Tailwind tokens in `globals.css`. There are 33 raw hex utility classes and 46 `text-white` or `white/NN` usages outside media. Many will break on a light surface (for example `bg-white/10` on the section-tab trigger). |
| V4 | P1 | **No common page header.** Rides and sunbeds use a glass header card. Destination service pages use breadcrumb plus glass card. Help uses back arrow plus title. Planner uses its own "Coastline Tour Planner" panel. |
| V5 | P1 | **Five tab implementations** for the same pattern: Trips `nav`, Saved `tablist`, Inbox `tablist`, Photographers view tabs, Rides fixed/custom toggle, plus `SectionTabs`. |
| V6 | P2 | **Container widths vary:** `max-w-[1280px]` ×12, `3xl` ×15, `2xl` ×13, `4xl`, `5xl`, `[1200px]`, `[640px]`. The spec says 1200. |
| V7 | P2 | **Planner height is tied to the nav height** with a magic number (`h-[calc(100dvh-7rem)]`). It is an app-like canvas with the site footer below it. |
| V8 | P2 | **Bangla and English labels do not match.** "Stays & Dining" is shown as বুকিং ও সেবা ("Booking & services"). |

---


## 3. Target structure (decided)

### 3.1 Owner decisions (2026-12-10 and 2026-12-11)

| Topic | Decision |
|---|---|
| Theme | Light only. No dark mode, no theme setting |
| Language | English primary; Bangla a complete secondary language with its own display face |
| Look | Modern product UI in the spirit of Airbnb: real photos, frosted glass on floating layers, rounded corners, rich animation and transitions. Subtle Bangladesh: flag green, red-sun dot. Themed worlds were reviewed and rejected |
| 3D | Depth in components, spatial page transitions, and WebGL in three places: home 3D map, destination spot terrain, planner 3D map |
| Performance | Adaptive: full experience on capable devices, `lite` on Save-Data, 2G/3G or low memory; reduced motion respected |
| Hero media | Home: 3D map with a photo poster. Destination and spot: photo heroes, with terrain below on the destination. Drone video only as an optional desktop "Watch flyover" |
| Saved | **Removed everywhere** (UI, API, table) |
| Routes | Renamed and consolidated, with permanent redirects |
| Logo | New mark: a red sun over two waves on a green rounded square |
| Portals | Same world, calmer: functional motion and loading feedback, no WebGL |
| Craft bar | Airbnb (booking clarity, transitions), Google Earth / Maps 3D (terrain, camera) |

### 3.2 Visitor areas

| Area | Answers | Contains |
|---|---|---|
| **Explore** | Where can I go, and what is there? | `/`, `/destinations`, `/d/*`, `/search`, `/l/*` |
| **Plan** | What should I do, and in what order? | `/plan`: route builder with the Nautix guide as a panel; `/routes/[code]` |
| **Trips** | What have I booked, and what is pending? | Upcoming · Past · Requests · Reports; tickets; the linked inbox thread per trip |
| **Inbox** | Who is talking to me? | Conversations, bids, updates, alerts |
| **Account** | Me and settings | Profile, language, workspaces, legal |
| **Help** (on every screen) | Something is wrong | One `HelpHub`: Emergency · Lost & found · Report a problem · FAQs, scoped to the current place |

- **Desktop top bar:** logo · Explore · Plan · Trips · Inbox · search · Help (red dot) · EN/বাং ·
  avatar.
- **Phone:** a glass bottom bar with **Explore · Plan · Trips · Inbox · Account**, and a top bar
  holding the logo, search, Help and language.
- **Place bar (destination):** Overview · Spots · Book · Know · Help.
- **Place bar (spot):** Overview · Book · Nearby · Know · Help.

The place bar is always visible and never a dropdown. Full spec: [design.md](design.md) §5.

### 3.3 Service vocabulary

`stay` Stay · `food` Food · `sunbeds` Sunbeds · `rides` Get around · `things-to-do` Things to do ·
`photographers` Photographers. Each has one name in each language and one icon, everywhere.
Details: [design.md](design.md) §5.3.

### 3.4 Routes and redirects

The canonical routes and every v2 → v3 redirect are in [design.md](design.md) §6.

- **Removed:** `/planner`, `/guide`, `/saved`, `/nearby`, `/profile`, the top-level service
  directories, `/sunbeds/[point]` and spot-level service paths.
- **Where they go:** `/plan`, `/account`, `/search?type=` and `/d/[d]/[service]?spot=`.

### 3.5 Home

1. 3D map hero (photo poster first), headline and glass search pill (Where · Spot · When), and a
   row of destination photo chips.
2. Continue: next ticket, open request.
3. Destination photo cards (tilt, press, morph).
4. Service chips that always link.
5. Plan band.
6. A footer generated from data.

### 3.6 Portals

- **Admin sidebar groups:** Catalogue, Operations, Finance, System.
- **Provider sidebar groups:** Today, Sell, Customers, Money, Lost & found.
- **Desk:** unchanged.
- **Shared:** the same tokens, skeletons and pending states, plus a "View site" link.

---

## 4. Delivery plan

Each phase ships on its own, and the site works after every phase. Work-package numbers refer to
[implementation-plan.md](implementation-plan.md) §8.

| Phase | WP | Content | Fixes |
|---|---|---|---|
| 0. Decisions and docs | WP-40 | ADR-004, PRODUCT.md, DESIGN.md, design.md v3, this plan, every doc updated (done 2026-12-11) | – |
| 1. Light-only foundations | WP-41 | New tokens from DESIGN.md in `globals.css`. Remove dark blocks, `ThemeChoice`, `lib/theme.ts`, `scenic-landing.css`, raw hex and `white/NN`. Self-host Figtree, Baloo Da 2, Noto Sans Bengali. New logo. `Container` max 1200 | V1–V3, V6 |
| 2. Motion and feedback kit | WP-42 | `Button` pending state, ripple and press. `ProgressLine` wired to navigation (`useLinkStatus` / `useTransition`). `Skeleton` set and a `loading.tsx` per page shape. `Toast`, `Sheet` springs, `Tabs` sliding pill, `lite` detection, reduced-motion rules, `/dev/components` updated | "no feedback" |
| 3. One visitor shell | WP-43 | `AppHeader`, `BottomBar`, `PlaceBar`, `PageHeader`. Remove the `HubNavigation` portal. Fixed-bar padding so nothing hides behind a bar. Error and empty states for home and hubs | N1–N7, N11, N12, V4, V5 |
| 4. IA and routes | WP-44, WP-45 | Service vocabulary in `lib/services.ts`. Five place tabs. Spot services through `?spot=`. Redirects in `next.config.ts`. `HelpHub`. Home made actionable. Data-driven footer. **Remove Saved** (UI, API, table migration) | F1–F4, F7, F8, N8–N10, V8 |
| 5. 3D and hubs | WP-46, WP-47 | `PhotoHero`, `DestinationCard` with tilt and view-transition morph. `MapHero3D` on home, `TerrainSpots3D` on destinations, 3D planner map. All with `lite` and list fallbacks | F5, F9, V7 |
| 6. Features regrouped | WP-48 | `/plan` with the guide panel; Trips Requests; photographer studio moved to the provider portal; rides and photographers tabs | F5, F6 |
| 7. Portals | WP-49 | Workspace shell on the new tokens, grouped sidebars, calmer motion | F10 |

**Verification (every phase):**

- **Screenshots** at 320, 390, 768, 1366 and 1440, in English and Bangla, in `lite` mode and with
  reduced motion.
- **Playwright:**
  - The shell is identical across `/`, `/d/*`, `/d/*/s/*`, `/l/*`, `/trips` and `/help`.
  - Every redirect works.
  - Every pending button and the progress line appear.
  - Skeletons render before data.
- **axe** on every page shape.
- **Performance:** Lighthouse checks of the budget in design.md §12.
- **Design check:** `impeccable detect` over the changed UI.

---

## 5. Open items

1. **Terrain tiles.** Resolved in WP-46: AWS Open Data Terrain Tiles (Terrarium), with
   low-resolution tiles for Bangladesh and the seeded destinations bundled for fixture and offline
   mode (operations.md §5.1).
2. **Real QR rendering** in the ticket component (the preview uses a placeholder; the app already
   has `react-qr-code`).
3. **Photo licensing before public launch.** The Wikimedia photos are placeholders; see
   `apps/web/public/media/CREDITS.md`.
4. **Drone video storage.** Keep one flyover clip per destination in object storage and drop the
   rest from the repository.
