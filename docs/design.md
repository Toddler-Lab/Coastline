# Design Specification (v3)

**Audience:** product, design and web engineering · **Status:** implemented v3 design on `dev`
([ADR-004](ADR-004-light-modern-3d-direction.md)), including Three.js 3D booking scenes and WP-50
tour planner refresh · **Last revised:** 2026-12-13

> v3 replaces the v2 dark-glass and drone direction (ADR-003, superseded). Responsibilities are
> split three ways:
> - **This file:** what each screen does, how people move through the product, and the rules for
>   motion and feedback.
> - **[`apps/web/DESIGN.md`](../apps/web/DESIGN.md):** a summary of the token values (colour, type, radius,
>   shadow and easing). The full record is `apps/web/.impeccable/design-full.md`.
> - **[build-checklist-wp41-44.md](build-checklist-wp41-44.md):** the file-by-file build steps
>   for the shell and feature reorganisation.
> - **[`apps/web/PRODUCT.md`](../apps/web/PRODUCT.md):** the product facts and owner decisions.
>
> The approved reference build is `apps/web/public/design-preview/index.html`.
> Migration work: [ux-overhaul-plan.md](ux-overhaul-plan.md) and
> [implementation-plan.md](implementation-plan.md) §8.

Coastline is a tourism service platform for Bangladesh. A visitor picks a destination (Cox's Bazar,
Sylhet, Rangamati and any destination an operator adds), opens a spot inside it (Laboni Beach,
Ratargul, Kaptai Lake), and finds everything that spot offers:

- places to stay and eat, sunbeds, rides, boats, tours, entry tickets and photographers
- nearby facilities and safety information
- help such as lost and found

Service providers run their business in their own portal, spot staff run a desk, and the operator
runs the platform from the admin console.

Data: [data-model.md](data-model.md). Endpoints: [api.md](api.md).

## 1. Who we design for

| Person | Situation | What that demands |
|---|---|---|
| Visitor on the spot | Outdoors, phone in one hand, sun glare, mobile data | Light theme, solid readable surfaces, large targets, short flows, tickets that open offline, help one tap away, instant feedback on every press |
| Visitor planning ahead | Laptop or phone, days before the trip | Big real photos, clear prices, comparison, 3D terrain to understand the place |
| Service provider | Hotel desk, restaurant counter, boatman or photographer on the sand | A portal that fits their service type; works on a phone |
| Spot desk staff | Standing at a counter or walking a beach | Scan tickets, log found items, take complaints; fast and dense |
| Operator (admin) | Desktop | Destinations, approvals, finance, disputes, audit |

Domestic and foreign tourists are weighted equally. **English is the primary interface language.**
Bangla is a complete secondary language: every string is translated, and every layout holds
Bangla without truncation.

## 2. Principles

1. **Place first, then service.** The visitor chooses where, then what. The spot hub answers "what
   can I book, what is near, what should I know, where do I get help".
2. **One shell, one way to move.** The same top bar, bottom bar and place bar sit in the same place
   on every visitor page. No page brings its own navigation.
3. **Every surface leads to an action.** Anything that describes a service also lets you reach it.
4. **Nothing is ever silent.** Every press answers within 100 ms. Every wait shows progress. Every
   load shows the shape of what is coming (§3.7).
5. **Data shapes the screen.** A new destination, spot or service type never needs a layout change
   or a new navigation item. Tabs, tiles, footers and menus are generated from data.
6. **Price before commitment.** The total, platform fee and cancellation rule are visible before
   paying. If the server price differs, the visitor sees the new total and confirms again.
7. **Help is one tap away** on every visitor screen.
8. **One checkout, one ticket.**
9. **Familiar, then delightful.** Patterns follow mainstream travel apps. Depth and motion make
   those patterns feel alive; they never replace them.
10. **No claims we cannot back.** Coastline is an independent platform. Nothing implies government
    endorsement, official tariffs or police verification.

## 3. Visual language

### 3.1 Concept

A modern, light product UI in the spirit of Airbnb:

- **Photos lead.** Real photographs of the places carry the emotion.
- **The interface floats above them,** calm and rounded:
  - Solid white content cards.
  - Frosted light glass for the floating layers only.
  - Soft depth from a single light source.
  - Fluid spring motion.
- **Bangladesh shows through subtle touches:**
  - Flag green as the brand.
  - The flag's red sun as a small dot.
  - A Bangla display face for Bangla headings.
  - The photographs themselves.

**Avoid:**

- dark mode, smoked glass or gradient washes
- drone HUDs, uppercase technical labels or eyebrow labels above headings
- glass behind body text
- themed motifs (maps, crafts, posters as decoration)
- gradient text
- emoji as icons
- a third-party watermark in frame, or moving video without a pause control

### 3.2 Colour roles

Values live in `apps/web/DESIGN.md` (summary) and `apps/web/.impeccable/design-full.md` (the full record, with component snippets). Components use role tokens only, never raw values.

| Role | Use |
|---|---|
| `bg` | Page background (cool white) |
| `surface` | Cards, panels, sheets' solid fallback |
| `surface-2` | Inputs, chips, skeleton base |
| `ink` | Primary text |
| `muted` | Secondary text (≥ 4.5:1 on `surface`) |
| `line` | Dividers, card outlines |
| `brand` | Bangladesh flag green: filled actions, active tab, focus |
| `brand-press` | Hover and pressed brand |
| `brand-soft` | Selected chips, active bottom-bar pill |
| `sun` | Red-sun dot only: logo, Help, emergency, you-are-here (never text) |
| `danger` | Error and emergency text and buttons |
| `warn`, `ok`, `info` | Status, always paired with a label and icon |
| `glass`, `glass-edge`, `glass-line` | Floating layers only |
| `scrim-media` | Gradient over photos so text reaches AA |

**Destination accents** (`SEA`, `FOREST`, `LAKE`, `HILL`, `HERITAGE`, `NEUTRAL`) tint only map
pins, terrain highlights and the destination badge. They never tint buttons or text.

**There is one theme, light.** `prefers-color-scheme` is ignored and no theme setting exists. All
text meets WCAG AA, and status is never shown by colour alone.

### 3.3 Typography

| Script | Display (headings) | Text |
|---|---|---|
| Latin | Figtree 800, tracking −0.02 to −0.04 em | Figtree 400–700 |
| Bangla | Baloo Da 2 700 | Noto Sans Bengali 400–600 |

All faces are self-hosted from `apps/web/public/fonts`, and loaded with `next/font/local` in the
app. Numbers use tabular figures in prices, times and tables. The type roles (`display-xl`,
`display`, `title-lg`, `title`, `title-sm`, `body`, `body-sm`, `label`, `caption`) are in
DESIGN.md.

- Body text is never below 14 px.
- Bangla line height is 1.6 or more.
- Headings set in Bangla switch to Baloo Da 2 automatically through `:lang(bn)`.

### 3.4 Shape, depth, spacing

- **Radius:** `sm` 12 (chips, inputs), `md` 18 (buttons, small cards), `lg` 28 (cards, sheets),
  `xl` 36 (heroes, large panels), `full`.
- **Depth has three levels, all cast from one light source above:**
  - `sh-1` (resting cards)
  - `sh-2` (raised: hover, glass bars)
  - `sh-3` (lifted: hovered photo cards, open sheets)
  - No zero-offset glows. No hard offset shadows.
- **Glass:** white at 72 % with `saturate(1.7) blur(22px)`, a 1 px inner highlight and a hairline.
  It is used only on floating layers: the top bar, place bar, bottom bar, sheets,
  map controls, toasts, and chips placed over photos. In `lite` mode glass becomes 96 % white with
  no blur.
- **Field pill:** forms over photos (the hero search pill and the hero destination chips) use a
  near-solid white surface (white at 94 %) with the glass edge highlight and `sh-2`, so placeholders
  and labels stay readable. It is not glass.
- **Spacing:** the scale is 4, 8, 12, 16, 24, 32, 48, 72. Page margins are 16 (phone), 24
  (tablet) and 32–40 (desktop). Content max width is 1440, and heroes run edge to edge with a 12 px
  inset.

### 3.5 Imagery and icons

- **Photos** are real images of the place, at 3:4 or 4:3 on cards and edge to edge on heroes.
  - Each has alt text and a credit where the licence needs one (see
    `apps/web/public/media/CREDITS.md`).
  - Images are resized server side and lazy below the fold.
  - Text over a photo always sits on `scrim-media`.
- **Icons:** one outline set (Lucide via `@/components/ui/icons`), 1.9 px stroke, 20 px in body
  and 24 px in navigation. Each service type has one fixed icon used everywhere. No emoji.
- **Logo:** a red sun rising over two white waves on a green rounded square, with the "Coastline"
  wordmark in Figtree 800. The SVG lives in `src/components/patterns/logo.tsx`.

### 3.6 Three-dimensional layer

| Depth | Where | How |
|---|---|---|
| Component depth | Every card, button, chip, sheet | Three shadow levels. **Hover** (fine pointer): lift 4–6 px, plus a tilt of up to 7° toward the pointer on photo cards. **Press**: scale 0.96–0.97 with the shadow dropping to `sh-1` |
| Spatial transitions | Card → page, tab → tab, sheet open | **Shared-element morph** of the card photo into the next hero, built with React `<ViewTransition>` as described in the Next.js view-transitions guide (`node_modules/next/dist/docs/01-app/02-guides/view-transitions.md`), with a cross-fade fallback. On a plain press the card first commits a hero-sized copy of its photo, then navigates; the hub skeleton and hero settle over that copy (`lib/morph.ts`, `MorphFlight`). Browser back swaps without a morph (React renders `popstate` synchronously). **Sliding indicators** on tabs, the nav and the bottom bar. **Spring-in sheets** |
| WebGL scenes | Exactly two | **Destination:** 3D spot terrain below the photo hero, with spots as pins to orbit and tap. **Plan:** Flat top-down Coastline-themed vector route map (no terrain, no satellite toggle) with clustered Coastline badge pins, category filter chips, and animated route drawing |

**WebGL rules:**

- MapLibre GL (with raster-DEM terrain on Destination; flat Coastline vector style on Plan).
- It loads after first paint and is never in `lite` mode.
- It always has a photo or 2D fallback and an accessible list alternative.
- It never blocks the primary action.

### 3.7 Motion and feedback

**Easing.** Spring (`--spring`) for anything that moves into place: sheets, pills, tabs, cards.
Exponential ease-out (`--ease`) for fades and colour.

| Speed | Duration | Use |
|---|---|---|
| fast | 160 ms | press, colour |
| base | 260 ms | fades, small moves |
| slow | 520 ms | morphs, sheets |

**Feedback rules (required on every component):**

| Situation | Required feedback |
|---|---|
| Any press | Within 100 ms: scale or shadow change, plus a ripple on filled buttons |
| Button that waits (submit, pay, accept bid) | Becomes **pending**: keeps its width, the label slides out, a spinner slides in, and it is `aria-busy` and inert until done. If the button must change to a result state, it shows success or error with text |
| Link or card that navigates | The **progress line** runs along the bottom of the top bar. The pressed card shows a loading veil (spinner over the photo). The next page morphs in |
| Content loading | **Skeletons** in the exact shape of the content (photo block, title bar, meta bar, price bar), shimmering once per 1.4 s. Never a full-page spinner, never a blank area |
| Content arriving | Cards fade and rise 14 px in a 70 ms stagger |
| Tabs, nav, language switch | The active pill slides to its new position (spring) |
| Sheets and dialogs | Spring up from the bottom on phones; scale-fade centred on desktop; scrim fades |
| Success | Toast springs in from the top bar, carries a check icon and text, and leaves after 3 s |
| Errors | The field shakes once (not in reduced motion), the error text appears, and focus moves to the first error |

**Server data.**

- Next.js `loading.tsx` files provide route-level skeletons. Suspense boundaries provide
  section-level ones.
- Client navigation uses `useLinkStatus` or `useTransition` to drive the progress line and the
  pending veil.
- Server Actions use `useFormStatus` for pending buttons.

**Adaptive.**

- `lite` (Save-Data, 2G/3G, `deviceMemory` ≤ 2) keeps press feedback, the progress line and
  skeletons. It removes blur, tilt, WebGL and morphs, and caps durations at 260 ms.
- `prefers-reduced-motion` replaces every movement with a fade and stops shimmer and drift.

**Forbidden:**

- parallax on text or controls
- autoplay carousels without a pause control
- identical entrance animation on every section
- scattered hover effects that do not serve a state

## 4. Layout and responsiveness

| Class | Width | Columns | Navigation |
|---|---|---|---|
| Compact | under 600 | 4 | Glass bottom bar plus compact top bar |
| Medium | 600–899 | 8 | Bottom bar, wider content |
| Expanded | 900 and up | 12, max 1440 | Glass top bar with nav links |

- Designed at 360 px first. Nothing scrolls sideways at 320 px except deliberate card rails.
- Touch targets are at least 44 × 44, with 8 px between them.
- Nothing depends on hover.
- Fixed bars reserve their height plus `env(safe-area-inset-*)` as page padding. Content never
  hides behind a bar, including error and empty states (fixes the v2 overlap bug).

### 4.1 Four page shapes

| Shape | Compact | Expanded |
|---|---|---|
| **Hub** (Explore, destination, spot) | Photo hero (or 3D scene) under the top bar, then stacked sections and card rails | Same stack; rails become 3–4 column grids; an "At a glance" card on the spot hub |
| **List** (service lists, search, lost-and-found board) | Page header, filter chips, Filters sheet, one-column cards, List / Map toggle | Header, filter row, 3-column grid; Map view splits list (400) and map |
| **Detail** (listing, photographer, request, ticket) | Gallery, content, glass sticky bottom bar with price and primary button | Gallery, content in 8 columns, sticky booking card in 4 |
| **Flow** (booking steps, checkout, report forms) | One step per screen, step bar at top, primary button bottom right | Centred 640 column, order summary card on the right |

**Every non-hub page starts with the same `PageHeader`:** breadcrumb, title, optional subtitle,
and actions on the right. **Every in-page switch uses the one `Tabs` component** (sliding pill).

**Sheets:** on compact screens, filters, pickers, the help menu and confirmations open as bottom
sheets. On expanded screens they open as centred dialogs (max 560 wide), or as a side sheet for
filters.

## 5. Navigation

### 5.1 Visitor shell

**Top bar.** One component, `AppHeader`, used on every visitor page:

```text
Expanded:
[logo Coastline]  Explore  Plan  Trips  Inbox(2)   ……   [Search]  (•)Help  [EN|বাং]  (avatar)
Compact:
[logo Coastline]                                    [Search]  (•)Help  [EN|বাং]
```

- Glass, floating 12 px from the edges, 68 px tall. It stays solid glass on every page. Over a hub
  hero it starts slightly more transparent and becomes standard glass on scroll; its contents
  never change.
- A sliding pill marks the active area.
- **Search** opens a search sheet with suggestions for places, listings and service types. On home
  the hero search pill does this job, and the top bar's search icon appears once that pill
  scrolls out of view.
- **Help** carries the red-sun dot and opens the Help sheet: Emergency · Lost and found · Report a
  problem · Help centre.
- The **progress line** runs along the top bar's bottom edge during navigation.

**Bottom bar** (compact and medium): **Explore · Plan · Trips · Inbox · Account**.

- Glass, floating, with a sliding active pill and the unread badge on Inbox.
- Flow pages (booking steps, checkout) replace it with their action bar through the shell's
  action-bar slot. No page adds or removes items.

| Area | Holds |
|---|---|
| **Explore** | Home, destinations, spots, service lists, listings, search |
| **Plan** | The route planner with the Nautix guide as a side panel (bottom sheet on phones), plus shared routes |
| **Trips** | Upcoming · Past · Requests (photographer, guide and ride requests with bid counts) · Reports (lost items, claims, complaints). Each trip links its inbox thread |
| **Inbox** | Conversations with providers, bids, booking updates, matches, spot alerts |
| **Account** | Profile, language, help centre, legal pages, become a provider, workspace switcher |

**There is no Saved feature** (owner decision 2026-12-11).

### 5.2 Place bar (inside a destination or spot)

An in-page, shrink-wrapped non-glass `surface-sunk` tab strip sits directly below the hero (or `PageHeader` on service lists) inside the 1440 px content column on every `/d/…` page and every screen size, scrolling naturally with the page. It is always visible and is never a dropdown. It scrolls sideways on phones with the next tab partly visible. Destination and spot sub-tabs use a compact hero so the tab strip and page content appear above the fold.

```text
[‹ Bangladesh]  Overview · Spots · Book · Know · Help                (destination)
[‹ Cox's Bazar] Overview · Book · Nearby · Know · Help               (spot: Laboni Beach)
```

- Labels are identical at both levels, and a spot's tabs stay at spot scope.
- **Book** shows the service chips that have active listings there, plus popular listings. Each
  chip opens the service list. On `/book` and all service pages (`/stay`, `/food`, `/sunbeds`,
  `/rides`, `/things-to-do`, `/photographers`), `ServiceNavBar` renders an underlined section tab bar
  (`All` + the 6 services with icons) directly below `PlaceBar`, scrolling sideways on phones and
  distributed left-to-right on desktop (`lg+`) so it stays visually distinct from filter chips.
- **Help** renders the shared `HelpHub` scoped to the place: the same component and content as
  `/help`, filtered to that destination or spot.

### 5.3 Service vocabulary

One key, one name and one icon each, everywhere: tiles, chips, filters, tickets, URLs, footer.
Source: `src/lib/services.ts`.

| Key | English | Bangla | Listing types |
|---|---|---|---|
| `stay` | Stay | থাকা | STAY |
| `food` | Food | খাবার | FOOD |
| `sunbeds` | Sunbeds | সানবেড | SUNBED (beach spots only) |
| `rides` | Get around | যাতায়াত | RIDE, transfer BOAT |
| `things-to-do` | Things to do | করণীয় | TOUR, ACTIVITY, BOAT trips, TICKET |
| `photographers` | Photographers | ফটোগ্রাফার | PHOTOGRAPHER, GUIDE |

Info layers (not services): **Nearby** (FACILITY, SHOP), **Know**, **Help**.

### 5.4 Workspaces

One account can hold several workspaces. The workspace switcher is in Account and the avatar menu.

| Workspace | Compact navigation | Expanded sidebar (grouped) |
|---|---|---|
| Provider `/provider` | Bottom bar: Today · Bookings · Listings · Inbox · More | **Today** · **Sell:** Listings, Calendar, Kitchen / Photo studio / Ride bids (by service type) · **Customers:** Bookings, Inbox, Reviews · **Money:** Earnings · **Lost & found** |
| Desk `/desk` | Bottom bar: Scan · Arrivals · Alerts · Lost & found · More | Scan, Arrivals, Alerts, Lost & found, Complaints |
| Admin `/admin` | Bottom bar: Overview · Approvals · Help desk · More | **Catalogue:** Destinations, Providers, Listings, Reviews · **Operations:** Bookings, Alerts, Lost & found, Complaints · **Finance:** Payments, Payouts · **System:** Users & roles, Settings, Audit log |

- Portals use the same tokens, components, pending states and skeletons.
- Their motion is calmer: no tilt, no morphs, no WebGL.
- The header has a persistent "View site" link.

## 6. Routes

Public routes are stable deep links. Retired routes answer with a permanent redirect from
`apps/web/next.config.ts`, keeping their query string.

### 6.1 Visitor

| Route | Page | Shape |
|---|---|---|
| `/` | Explore | Hub (drone video hero) |
| `/destinations` | All destinations | List |
| `/search?q=&type=&d=&spot=` | Search results and cross-destination service lists | List |
| `/d/[d]` | Destination: Overview | Hub (photo hero + 3D terrain) |
| `/d/[d]/spots` | Spots in the destination | List |
| `/d/[d]/book` | Service chips and popular listings | Hub section |
| `/d/[d]/[service]?spot=` | Service list (`stay`, `food`, `sunbeds`, `rides`, `things-to-do`, `photographers`); `spot` pre-selects the spot chip | List |
| `/d/[d]/know` | Before you go | Detail |
| `/d/[d]/help` | Help scoped to the destination | Hub |
| `/d/[d]/s/[s]` | Spot: Overview | Hub (photo hero) |
| `/d/[d]/s/[s]/book`, `/nearby`, `/know`, `/help` | Spot sections | Hub sections |
| `/l/[listing]` | Listing detail | Detail |
| `/l/[listing]/book` | Booking steps | Flow |
| `/checkout/[draft]` | Shared checkout | Flow |
| `/plan` | Route planner + guide panel (`?panel=guide`) | Planner |
| `/routes/[shareCode]` | Read-only shared route | Detail |
| `/trips`, `/trips/[ref]` | Trips timeline; ticket or order detail | List, Detail |
| `/inbox` | Inbox; conversations open in place | List, Detail |
| `/account` | Account and settings | Hub |
| `/help`, `/help/emergency`, `/help/lost-found…`, `/help/complaints…` | Help hub and its flows (unchanged paths) | Hub, Detail, Flow |
| `/sign-in`, `/sign-up`, `/become-a-provider` | Auth and provider onboarding | Flow |
| `/about`, `/terms`, `/privacy` | Information | Detail |

**Photographers and rides inside a destination:**

- `/d/[d]/photographers` has two tabs: **Discover** (profiles, packages, portfolio) and **Request
  bids** (post a request, compare sealed bids).
- `/d/[d]/rides` has two tabs: **Fixed fares** and **Request a ride** (sealed bids).
- Photographer setup lives in `/become-a-provider` and `/provider/requests`, not in the visitor
  marketplace.

### 6.2 Redirects (v2 → v3)

| Old | New |
|---|---|
| `/planner` | `/plan` |
| `/guide` | `/plan?panel=guide` |
| `/saved` | `/trips` |
| `/nearby` | `/search?type=nearby` |
| `/profile` | `/account` |
| `/stays`, `/dining`, `/activities`, `/rides`, `/photographers`, `/sunbeds` | `/search?type=stay`, `food`, `things-to-do`, `rides`, `photographers`, `sunbeds` |
| `/sunbeds/[beachPoint]` | `/d/[d]/sunbeds?spot=[s]` (resolved from the beach point) |
| `/d/[d]/activities` | `/d/[d]/things-to-do` |
| `/d/[d]/s/[s]/[service]` | `/d/[d]/[service]?spot=[s]` |
| Older v1 redirects (`/hotels`, `/food`, `/bookings`, `/login`, `/help/report`, `/desk/reports`, …) | Unchanged |

### 6.3 Provider, desk, admin

These are unchanged from v2. Only the sidebar grouping (§5.4) and the visuals change.

- **Provider:** `/provider`, `/provider/listings[/id]`, `/orders`, `/calendar`, `/bookings`,
  `/requests`, `/rides`, `/inbox`, `/earnings`, `/lost-found`, `/reviews`.
- **Desk:** `/desk`, `/desk/arrivals`, `/lost-found[/new|/ref]`, `/complaints[/ref]`, `/alerts`.
- **Admin:** `/admin`, `/admin/destinations[/slug]`, `/providers[/id]`, `/listings`, `/bookings`,
  `/payments`, `/payouts`, `/alerts`, `/lost-found[/ref]`, `/complaints[/ref]`, `/reviews`,
  `/users`, `/settings`, `/audit`.
- **Local only:** `/dev/components`, which shows every component in every state.

## 7. Page specifications

### 7.1 Explore (`/`)

```text
+--------------------------------------------------------------+
| [glass top bar]                                              |
| +----------------------------------------------------------+ |
| | drone video, bottom cropped (poster: reduced motion/lite)| |
| |                                          (❚❚ pause)      | |
| | Everything you need, wherever you go in Bangladesh       | |
| | Stays, food, sunbeds, rides, tours and photographers…    | |
| | [ Where | Spot | When |  (Search)  ]   ← white field pill| |
| +----------------------------------------------------------+ |
| Continue (returning visitors): next ticket · open request    |
| Where to next            [photo card rail with tilt]  All >  |
| What do you need?        [Stay][Food][Sunbeds][Get around]…  |
| Plan the day as a route  [3D route card]  [Open planner]     |
| footer (data-driven destinations, help, credits)             |
+--------------------------------------------------------------+
```

- **Hero video** (replaced the 3D map on 2026-12-12, ADR-004 amendment). The `bd_cinematic` drone
  clip plays muted, looping and inline under Photo Shade (`CroppedVideo`).
  - The clips carry the source channel's burned-in watermark from about 92% down. The video and
    its poster are drawn `1 / (1 − 0.14)` of the frame's height, anchored top with `object-cover`
    and `object-position: top`, so at least the bottom 14% (`WATERMARK_CROP`) is always out of
    frame at any aspect ratio.
  - The cropped poster is the LCP element. Under reduced motion or in `lite` mode only the poster
    renders and the clip is never fetched.
  - A 44 px glass Pause/Play button sits top-right under the top bar (WCAG 2.2.2).
  - The Destination field and the destination chips are the ways to pick a place.
- **Search pill:** Where (destination), Spot (optional), When (dates), Search.
  - Search goes to `/d/[d]` (or `/d/[d]/book` when a spot is chosen) with the dates kept.
  - Free text in Where suggests places, listings and service types ("boat Kaptai").
- **Destination photo chips** sit under the search pill in the first viewport (a 40 px round photo
  and the name). Each one fills Where and runs the search. They scroll sideways on phones.
- **Service chips** always link. Without a destination they open a destination picker sheet
  first.
- **Removed from home:** the trust strip, account marketing, spot marquee, ambient audio, Lite/HD
  toggle and HUD.

### 7.2 Destination (`/d/[d]`)

- **Photo hero:** name (display-xl), Bangla name (Baloo Da 2), tagline, and status chips (weather
  when configured, current alert, best time, spot count).
- **Below the hero:**
  - an alert banner when active
  - **Spots showcase:** editorial photo bento of the destination's spots with an on-demand Map toggle
  - service chips
  - popular listings per service
  - about, best time and how to get there
  - help contacts
- On desktop, the optional "Watch flyover" opens the drone video in a dialog, cropped the same way
  as the home hero (Pause/Play instead of native controls). It plays even under reduced motion,
  since the visitor started it.

### 7.3 Spot hub (`/d/[d]/s/[s]`)

```text
+-----------------------------------------+
| [top bar] / [place bar: ‹ Cox's Bazar   |
|  Overview · Book · Nearby · Know · Help]|
| [ photo hero: Laboni Beach / লাবণী সৈকত ]|
| (☀ 31° glass chip)(Sea: caution)(Free)  |
| Book here  [Sunbeds][Food][Stay][Get…]  |
| Popular at Laboni  [card][card][card] > |
| Nearby  [List | Map]  ATM 200 m · …     |
| Need help? [Lost & found][Emergency]…   |
| Know before you go: rules, tides …    > |
+-----------------------------------------+
```

- **Status line:** live conditions, the current alert, and entry price or "free".
- **Book:** the bookable service types present, then popular listings.
- **Nearby:** facility listings sorted by distance, with a map toggle.
- **Know:** operator-written rules, safety, best time, entry hours, how to get there, customs.
- **Help:** the destination's desk, emergency numbers and the lost-and-found shortcut.
- **On expanded screens,** an "At a glance" card shows hours, entry, the emergency number, the
  nearest desk and "Report lost item".

### 7.4 Service list (`/d/[d]/[service]`)

- **Page header:** service name, the destination, and the spot chip when `?spot=` is set.
- **Filter chips:** spot, date, price range, rating, and service-specific filters:
  - stay: guests, room type
  - food: cuisine, reserve, delivers to sunbed
  - get around: vehicle, seats
  - photographers: photo, video, drone, price per photo
- **Sort:** recommended, price, rating, distance.
- **Card:**
  - 4:3 photo with the service chip on glass
  - name, spot and distance, rating with count
  - one key fact
  - price with its unit
  - it lifts on hover, sinks on press and shows the loading veil while navigating
- **Map view** shows price pins, with the selected card synced.
- **No save button.**

### 7.5 Listing detail (`/l/[listing]`)

**Content, in order:**

- gallery: swipe on phone, a five-photo mosaic on desktop that opens a full-screen viewer with
  spring zoom
- name, provider, spot, rating, key facts as chips
- description, what is included
- options (rooms, menu, packages, departure times)
- cancellation rule
- location card
- reviews
- provider card with "Message"

**Booking:** a sticky booking card (desktop) or glass bottom bar (phone) shows the price with its
unit, the inputs that listing type needs, and the primary button. The button shows the pending
state while a draft is created.

| Mode | Inputs | Examples |
|---|---|---|
| `NIGHTS` | Check-in, check-out, guests, room type | Stays |
| `TIME_SLOT` | Date, start time, duration | Sunbeds, tables, kayak hire |
| `DEPARTURE` | Date, departure, seats | Boat trips, tours, shared jeeps |
| `ENTRY` | Date, ticket types and counts | Parks, eco-parks, museums |
| `ORDER` | Menu items and quantities, delivery target | Food to a sunbed |
| `QUOTE` | Request form; providers bid | Photographers, private guides, charters |
| `INFO` | No booking; contact and directions | Facilities, shops, emergency points |

Slot pickers show **every** slot. Taken slots fade back with a "Booked" label; they never
disappear.

### 7.6 Sunbed picker (`/d/[d]/sunbeds?spot=&date=`)

```text
+-----------------------------------------+
| [place bar]                             |
| (Laboni)(Sugandha)(Kolatoli)(Inani) >   |
| [Today v]  [2 pm v]  [2 hours v]        |
| +-------------------------------------+ |
| |  bed row map, full width, tilted    | |
| |  o free   ● yours   × booked        | |
| +-------------------------------------+ |
| Bed list (accessible alternative)    v  |
|-----------------------------------------|
| [glass bar] 2 beds · 2 h · Tk 200 [Continue] |
+-----------------------------------------+
```

- The bed map tilts slightly in 3D on capable devices.
- Selected beds pop up with a spring.
- Every bed can also be chosen from the list below the map.

### 7.7 Photographers (`/d/[d]/photographers`)

There are two ways to hire, matching how photographers work at Bangladeshi spots:

1. **Book a package directly** from a photographer's profile. Packages state:
   - the price unit (per photo, per package, per hour)
   - the photo count included and the extra-photo price
   - delivery time and format
2. **Request bids:** spot, date, time window, people, type (photo, video, drone, reel), expected
   photo count and optional budget. Verified photographers at that destination bid during the
   bidding window.

**The request page** shows:

- the reference, spot, date and window, and a live countdown until bids close
- the bid count
- bid cards with the comparable total for the requested count, the per-photo and extra price,
  delivery, and portfolio thumbnails
- **Counter**, **Message** and **Accept**

New bids slide into the list with a short highlight.

**Bidding rules:**

- Bids are sealed.
- Each bid gets one counter-offer.
- Accepting creates a booking that goes to checkout for a deposit (default 20 %), and the other
  bids close.
- After the shoot, the photographer uploads a preview set or link and the final count. The
  visitor confirms and pays the balance (see [workflows.md](workflows.md) §5).

### 7.8 Checkout (`/checkout/[draft]`)

One page for every service. A step bar sits at the top and the steps slide.

1. **Review:** items, dates, price lines, platform fee, total, cancellation rule.
2. **Contact:** name and phone, prefilled.
3. **Pay:** bKash, Nagad, card or pay at the venue (where allowed). This opens the payment
   provider's gateway screen. The sandbox shows the method, the amount and Approve / Decline, and
   never asks for card numbers, PINs or one-time codes. The Pay button stays pending until the
   gateway answers.
4. **Done:** the ticket flips in, and a toast confirms it is saved in Trips.

If the server total differs from the shown total, checkout stops, shows the new total and asks
again.

### 7.9 Ticket and trip detail (`/trips/[ref]`)

The ticket card contains:

- a perforated notch and a large QR
- the reference in a monospace face (data, not decoration)
- the service icon and name, spot, date and time, people or items
- the amount paid and the receipt link, and the status label

Below it: the cancellation button with its deadline, directions, "Message provider" and "Report a
problem". Tickets cache in the browser and open offline.

### 7.10 Trips (`/trips`)

- **Tabs:** Upcoming · Past · Requests · Reports.
- **Upcoming** groups by day. Today shows live items first: active sunbed time, food order status,
  a photographer arriving.

### 7.11 Inbox (`/inbox`)

- Threads with providers, and system updates.
- A conversation shows the linked booking or request as a pinned card.
- Text only.
- New messages slide in; unread badges update with a small pop.

### 7.12 Help

The Help sheet (from the top bar) has four items:

- **Emergency**
- **Lost and found**
- **Report a problem**
- **Help centre**

`HelpHub` is the single component behind `/help`, `/d/[d]/help` and `/d/[d]/s/[s]/help`.

**Emergency** (`/help/emergency`):

- the national emergency number 999 and the operator-entered public numbers for the destination,
  each with a call button
- the nearest hospital, first aid and lifeguard posts
- a statement that these are public numbers and Coastline does not dispatch help

**Lost and found** (`/help/lost-found`):

- two primary actions: "I lost something" and "I found something"
- the board of found items: category, spot, date, generic description (details and photos are
  private)
- "This might be mine" starts a claim with verification questions and a desk pickup time
- your own reports show their status and matches

**Report a problem** (`/help/complaints/new`; `/help/report` redirects here):

- fields: category, spot, optional booking, description, optional photos
- it returns a reference, and the status appears in Trips → Reports

### 7.13 Account (`/account`)

Account details, language (English, Bangla), saved payment method labels (never credentials),
workspace switcher, become a provider, help centre, about, terms, privacy. **No theme setting.**

### 7.14 Provider portal

- **Onboarding:** business name, service types, destination and spots, contact, payout method
  label, verification documents. Status: submitted, approved, changes requested, rejected.
  Photographers also set up packages and portfolio here (moved from the visitor marketplace).
- **Today:** arrivals and departures, open requests, pending orders, today's earnings.
- **Listing editor:** one form shell with sections by booking mode. New listings and material
  changes go to operator approval.
- **Calendar:** availability per listing.
- **Bookings:** filters, check-in by scan or reference, cancel with a reason.
- **Requests** (photographers, guides): open requests with time left, place or revise a bid,
  accepted jobs, mark delivered with photo count.
- **Earnings:** gross, commission, net, payouts.
- **Reviews:** reply once per review.

### 7.15 Desk

- **Scan:** camera scanner with a reference fallback; result card and "Check in".
- **Lost and found:** log a found item, claims queue, handover after an ID check, expiry list.
- **Complaints:** acknowledge, note, escalate, resolve.

### 7.16 Admin console

- Overview per destination.
- Destinations and spots editor, with hero photo, terrain focus point, accent, content sections and
  help contacts.
- Provider and listing approvals with a diff.
- Payments and refunds, commission settings, payouts.
- Lost-and-found and complaints oversight.
- Alerts, users and roles, audit search.

### 7.17 Plan (`/plan`, `/routes/[shareCode]`)

```text
+------------------------------------------------------------------+
| [top bar]                                                        |
| [glass panel]      [All · On Coastline · Spots · Food · ...]     |
|  From [search / spot / pin]     Flat top-down Coastline-themed   |
|  To   [ ... ]                   vector map (no terrain, no       |
|  Checkpoints (≤10) [move][del]  satellite toggle; clustered      |
|  Tabs: Route · Stops along way  Coastline pins + animated route) |
|  Distance / time (road routing only)          [Guide panel ›]    |
|  [Open in Google Maps] [Share with hired ride]                   |
+------------------------------------------------------------------+
```

- **Map style & filter chips:** Flat top-down Coastline-themed vector map (light palette, no 3D terrain, no satellite toggle). Filter chips (`All · On Coastline · Spots · Food · Stays · Transport · Nature`) filter both OSM POIs and Coastline pins; everyday POI clutter (shops, ATMs, banks, offices, clinics) is excluded at the style level.
- **Coastline pins & easy booking:** Active Coastline spots and approved bookable listings appear as clustered category-coloured badge pins labelled `"On Coastline"` / `"Listed on Coastline"`. Tapping a pin opens a card with photo, real "from" price and rating (when available), `Start (A)` / `Checkpoint` / `End (B)`, and a primary **Book** action. Coastline stops in the route timeline and along-route list also include a compact **Book** link; the route is persisted in `sessionStorage` so `"Back to planner"` restores it.
- **Animations:** Route edits show the previous route as a faint dashed ghost line while recomputing, then draw the new route progressively along the road with stop pop-ins; hovering or reordering a stop in the timeline highlights its pin and glides the camera. Both disable cleanly for `prefers-reduced-motion` and `lite` mode.

- **Endpoints** come from presets, the spot catalogue, place search or a map pin. No GPS
  permission is requested.
- **Suggested stops** show their type (Coastline listing or General place), source, attribution
  and freshness. Only Coastline listings link to `/l/[listing]`.
- **Fallback straight-line geometry** is labelled as a preview, and its distance and time are
  omitted.
- **The Nautix guide** opens as a side panel (a bottom sheet on phones) from the planner's
  **Guide** button or `/plan?panel=guide` (`/guide` redirects there). It is grounded in the route
  by catalogue IDs: the planner sends the route's `spot:<id>` places in order, plus a count of
  searched places and pins it cannot name, and the API resolves the names itself. With a route on
  screen the first starter prompt is "What should I stop for along this route?". The guide is never
  required for the planner to work.
- **"Share with hired ride"** saves the route, shows its share code and link, and lets the visitor
  attach it to a ride request.
- **Layout:**
  - The canvas height comes from the shell's `--top-h` variable.
  - The footer is hidden on `/plan`.
  - An accessible ordered stop list is a full alternative to the map.
  - Checkpoints can be reordered with the keyboard.

## 8. Component library

Shared by all workspaces, built on accessible primitives (native `<dialog>`, or Radix where needed).
Every component ships these states:

- rest, hover, focus, press, pending, disabled, error, empty and skeleton (where it holds content)
- English and Bangla

`/dev/components` shows each of them.

**Foundations:**

- **Actions:** `Button` (primary, secondary, ghost, danger; md, lg; pending), `IconButton`
- **Choice and status:** `Chip` (filter, choice, service), `Badge`, `StatusBadge`
- **Inputs:** `TextField`, `TextArea`, `Select`, `DatePicker`, `TimePicker`, `Stepper`
- **Navigation:** `Tabs` (sliding pill)
- **Overlays and feedback:** `Sheet`, `Dialog`, `Toast`, `ProgressLine`, `Skeleton` (block, text,
  card, row, ticket)
- **States:** `EmptyState`, `ErrorState`
- **Display:** `Avatar`, `Rating`, `Money`, `PriceUnit`, `Glass` (surface primitive)

**Patterns:**

- **Shell:** `AppHeader`, `BottomBar`, `PlaceBar`, `PageHeader`, `Sidebar` (grouped),
  `WorkspaceSwitcher`
- **Search and help:** `SearchSheet` with suggestions, `HelpSheet`, `HelpHub`
- **Heroes and showcases:** `PhotoHero`, `CroppedVideo` (home hero and flyover), `DestinationSpotsShowcase`
- **Cards and lists:** `ServiceChip`, `CardRail`, `ListingCard`, `SpotCard`, `DestinationCard`
  (tilt + morph), `ProviderCard`, `FilterBar`, `MapToggle`, `MapView`, `Gallery`
- **Booking:** `BookingCard` / `BookingBar`, `PriceBreakdown`, `CheckoutSteps`, `GatewayScreen`,
  `Ticket` with QR
- **Trips, bids and inbox:** `TripTimeline`, `BidCard`, `CounterOfferSheet`, `ThreadList`,
  `MessageComposer`
- **Help and alerts:** `AlertBanner`, `NearbyList`, `LostItemCard`, `ClaimForm`, `ReportForm`
- **Portals:** `DataTable` (cards on compact), `MetricCard`, `ApprovalDiff`, `ImageUploader`

`SaveButton` is removed.

## 9. Loading, empty, error and offline

- **Loading:**
  - Skeletons in the shape of the content (§3.7).
  - A route-level `loading.tsx` for every page shape.
  - Never a full-page spinner, never a blank region.
- **Empty:** one sentence on why it is empty, plus one action ("No boats at this spot yet. See
  boats in Rangamati").
- **Error:**
  - What failed, a retry button (pending while retrying), and the reference of anything already
    paid.
  - It always sits below the fixed bars.
  - Home and every hub have their own error state.
- **Offline:**
  - A bar under the top bar.
  - Tickets and the last viewed trip work.
  - Booking actions are disabled with an explanation.
- **Optimistic actions** (mark read) offer an undo toast. Destructive actions (cancel booking,
  reject bid) use a confirmation sheet that states the result.

## 10. Content and copy

- **Tone:** plain words, sentence case, active voice. Buttons are verbs ("Book sunbed", "Accept
  bid"). No eyebrow labels above headings.
- **Money:**
  - English: "Tk 1,250".
  - Bangla: "৳১,২৫০", with Bangla digits and South Asian grouping.
  - Always with the unit.
- **Dates and times:** Asia/Dhaka, 12-hour clock in English.
- **Prices and reviews:** prices are set by providers, never "official". Reviews come only from
  completed bookings.
- **Payment wording** matches a live gateway. Receipts and finance views show the payment
  provider field (for example `SANDBOX`).
- **Emergency content** states its source, and that Coastline does not dispatch help.
- **Bilingual copy:**
  - English is the default.
  - Shared copy lives in `MESSAGES` (`apps/web/src/lib/i18n.ts`); one-off strings use `t(en, bn)`.
  - Names show their Bangla field in Bangla and fall back to English.
  - Numbers, money and dates go through `format.ts`.
- **Lost and found** never mentions police verification.
- **Sample and demo content** is labelled as sample.

## 11. Accessibility

- **Standard:** WCAG 2.2 AA.
- **Keyboard:** every interactive element is reachable in visual order, with a visible 3 px focus
  ring in brand green.
- **Sheets and dialogs** trap focus and return it on close.
- **Maps, 3D scenes, the bed map and the QR scanner** have list or text alternatives.
- **Glass** never sits behind body text, and text over photos uses `scrim-media`.
- **Pending controls** set `aria-busy`, and the progress line has a live-region announcement
  ("Loading Cox's Bazar").
- **Motion** respects `prefers-reduced-motion`, and auto-advancing media has a pause control.
- **Forms:** errors are announced and linked to their field.
- **Size:** targets are at least 44 × 44, and text scales to 200 %.
- **Language** is set on the document and on mixed-language fragments.

## 12. Performance

**Budget** (mid-range Android over 4G):

- **Explore:** first contentful paint under 2 s, with the photo poster as LCP (under 2.5 s).
- **Interaction to next paint:** under 200 ms.
- **JavaScript for a visitor page:** under 200 KB compressed, excluding the lazily loaded map
  chunk.

**WebGL:**

- MapLibre and terrain load only on `/d/[d]` and `/plan`.
- They load after first paint and when the scene is near the viewport, and never in `lite` mode.
- The terrain tile requests are capped: the DEM source stops at zoom 10 and overzooms beyond it.

**Assets:**

- Images are resized with `srcset` and lazy below the fold.
- Fonts are subset and preloaded for the visible scripts only.

**Animation:** only transform, opacity, filter and clip-path are animated. `will-change` is used
sparingly.

## 13. Acceptance checklist

- A destination, spot, provider and listing created through the portals appear on Explore (map
  pin, card, footer) with no code change, and disappear when hidden.
- Each booking mode books through the shared checkout and produces a ticket in Trips.
- A photographer request receives bids, one is accepted, the job is delivered and paid by photo
  count, and the commission appears in admin finance.
- Lost item: report, match, claim, hand over, all visible in Trips and the desk.
- Help is reachable in one tap from every visitor screen.
- The top bar, bottom bar and place bar are identical across `/`, `/d/*`, `/d/*/s/*`, `/l/*`,
  `/trips` and `/help`.
- Every button that waits shows a pending state. Every navigation shows the progress line. Every
  data region shows a skeleton while loading.
- Every retired route redirects (§6.2).
- Every page works at 320, 360, 390, 768, 1366 and 1440 px, by keyboard, in English and Bangla,
  in `lite` mode and under reduced motion, and never scrolls sideways.
