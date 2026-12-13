# Tour Planner History & Confirmed Plan Hub — Design

**Date:** 2026-12-13  
**Status:** Draft (pending user approval)  
**Scope:** Multi-layer feature (`packages/db`, `packages/api-contracts`, `apps/api`, `apps/web`)

---

## 1. Intent & Why

Today the Tour Planner (`/plan`) mixes route drafting and booking in one ephemeral workspace. Saving a route to PostgreSQL (`TourRoute`) only happens as a side effect of opening the **Share with Hired Ride** sheet, and once that sheet is closed there is no way for the tourist to find or reopen previously created routes.

Separating route planning into a clean two-stage flow solves this at the root:
1. **Stage 1 — Draft on `/plan`:** Focus purely on building the route (Start A, checkpoints, End B) without distraction from inline `Book` buttons.
2. **Stage 2 — Confirm & Act on `/routes/[shareCode]`:** Confirming and creating the plan persists it permanently to the user's planning history and opens the **Plan Hub**, where the tourist can easily book any listed Coastline stops along the route, share the route link / Google Maps directions with a driver, attach it to an active hired ride, or create a ride hire post — and always return to that exact plan.

---

## 2. Goals, Non-Goals & Anti-Goals

### Goals
- Introduce persistent **Planning History** backed by PostgreSQL (`TourRoute`), accessible from both:
  - A **"My Plans"** drawer/switcher inside `/plan`
  - A **"Plans"** tab inside `/trips` (`/trips?tab=plans`)
- Enforce a clean two-stage flow on `/plan`:
  - Drafting only builds the route (no inline `Book` links while drafting).
  - Primary footer CTA is **"Confirm & Create Plan"** (with optional custom title).
  - Guests who click **Confirm & Create Plan** are prompted to sign in; their draft remains safe in `sessionStorage` across sign-in so they can confirm immediately on return.
- Turn `/routes/[shareCode]` into a **dual-mode page**:
  - **Owner view:** Full Plan Hub — interactive map, ordered stop timeline (A → checkpoints → B) with **Book** buttons on bookable Coastline stops, **Create Ride Hire Post**, **Attach to active hired ride**, **Share driver link & Google Maps**, list of linked ride hire requests/jobs, **Rename** in-place, **Edit as new plan** (copies into `/plan`), and **Delete**.
  - **Driver / non-owner view:** Clean, read-only route map, ordered stops, and Google Maps link (no owner booking/ride-attach/rename/delete controls).
- Wire the booking return loop: clicking **Book** on a confirmed plan opens `/l/<slug>/book?from=plan&route=<shareCode>`, and `PlannerReturnBar` returns the tourist directly to `/routes/<shareCode>`.
- Keep confirmed plans permanently until the user deletes them (no 30-day auto-expiry).
- Support both English (`en`) and Bangla (`bn`), light theme only, adhering to Coastline v3 design tokens and `AGENTS.md` invariants.

### Non-Goals
- No generic bookmarking / favorites "Saved" feature (explicitly forbidden by `AGENTS.md`). All copy uses **Plans / My Plans / Tour Plans**.
- No booking-schema changes (`tourRouteId` FK on orders/reservations) and no live "Booked" status badges on stops in this iteration.
- No in-place stop editing on a confirmed plan (stops remain immutable so shared driver links and sealed ride bids stay trustworthy).
- No localStorage-based guest plan history (confirmed plans require sign-in; guests only keep their active draft in `sessionStorage`).

### Anti-Goals
- **Never trust client-supplied booking URLs** when storing or returning a confirmed plan. `bookHref` for origin, checkpoints, and destination must be resolved server-side from Coastline's listing catalog using `listingPublicId`.
- **Never expose owner-only actions or private ride-job/quote metadata** to anonymous visitors or other users opening `/routes/[shareCode]`.
- **Never mutate stops of a route attached to a `RideQuoteRequest` or `RideJob`.**

---

## 3. Constraints & Project Invariants

- **Database:** Prisma migration in `packages/db`; never rewrite an applied migration. Keep `audit_events` append-only (`tour_route.created`, `tour_route.renamed`, `tour_route.deleted`).
- **Contracts:** All request/response types live in `packages/api-contracts/src/tour-planner.ts` and are validated with NestJS DTOs (`class-validator`).
- **Auth & Authorization:** Server sessions (`CurrentActor`); `GET /tour-planner/routes`, `POST /tour-planner/routes`, `PATCH /tour-planner/routes/:shareCode`, and `DELETE /tour-planner/routes/:shareCode` require authentication. Rename/delete are restricted to the route's `creatorId` or `ADMIN`.
- **UI & Design:** Light theme only, v3 design tokens and shared components (`Sheet`, `Button`, `TabLinks`, `PageHeader`, `EmptyState`, `Skeleton`), pending states on all async actions, `impeccable detect` clean on changed UI files.

---

## 4. Approaches Considered

### Approach 1 (Selected): Unified `/routes/[shareCode]` (Owner Plan Hub + Read-Only Driver View)
- Reuse `TourRoute` (making `expiresAt` nullable so confirmed plans never auto-expire) and upgrade `/routes/[shareCode]` into a dual-mode page controlled by server-computed ownership (`isOwner`, `canEdit`, `canDelete`).
- **Trade-offs:** Minimal schema surface (1 nullable column), zero duplicate detail pages, and all existing links (`AttachedRouteBadge`, ride-hire `?route=<code>`, `SharedRouteView`) work seamlessly. Owner vs. driver experience shares one URL path, cleanly separated by server-verified ownership.

### Approach 2 (Rejected): Split `/plans/[shareCode]` (Owner) + `/routes/[shareCode]` (Driver)
- Keep `/routes/[shareCode]` strictly read-only and add a separate `/plans/[shareCode]` route for the owner's Plan Hub.
- **Trade-offs:** Distinct URLs for private workspace vs. driver link, at the cost of maintaining two route-detail pages rendering the same map and stop timeline and bridging existing `/routes/[shareCode]` links.

**Why Approach 1 was chosen:** It reuses the existing `TourRoute` + `/routes/[shareCode]` + ride-attachment links with less surface area to maintain while still giving drivers a clean, read-only view.

---

## 5. Detailed Design

### 5.1 Database (`packages/db`)
- **Migration:** Alter `tour_routes.expires_at` from `NOT NULL DEFAULT (now() + '30 days'::interval)` to **nullable** (`DateTime? @map("expires_at") @db.Timestamptz(6)`), removing the default.
- New confirmed plans created via `POST /tour-planner/routes` set `expiresAt: null` (permanent until deleted).
- `TourPlannerService.getSharedRoute` treats `expiresAt === null` as non-expiring (`route.expiresAt && route.expiresAt.getTime() <= Date.now()`).
- `RidesService` checks on `tourRoute.expiresAt` (when attaching a route to a `RideQuoteRequest` or `RideJob`) are likewise updated to treat `expiresAt === null` as non-expiring.
- `TourPlannerService.purgeExpiredRoutes` updates its query to `WHERE expires_at IS NOT NULL AND expires_at <= ${now}` so legacy expiring rows (if any) still clean up safely while permanent plans are untouched.

### 5.2 Shared Contracts (`packages/api-contracts/src/tour-planner.ts`)
- `TourPlacePoint`: add optional `listingPublicId?: string | null` and server-populated `bookHref?: string | null`.
- `TourCheckpointDto`: add server-populated optional `bookHref?: string | null`.
- `LinkedRideSummaryDto`: lightweight summary of ride requests/jobs attached to a plan (only returned when `isOwner` is true):
  - `rideRequests: Array<{ id: string; publicRef: string; vehicleType: string; rideDate: string; status: string; bidCount: number }>`
  - `rideJobs: Array<{ id: string; publicRef: string; vehicleLabel: string; providerName: string; rideDate: string; status: string }>`
- `TourRouteHistoryItemDto` (for `GET /tour-planner/routes`):
  - `id`, `shareCode`, `title`, `origin` (name, nameBn), `destination` (name, nameBn), `checkpointCount`, `bookableStopCount`, `distanceMeters`, `durationSeconds`, `linkedRideRequestCount`, `linkedRideJobCount`, `createdAt`, `updatedAt`.
- `SharedTourRouteDto`:
  - `expiresAt: string | null` (nullable)
  - `isOwner: boolean` (true when `actor.id === route.creatorId`)
  - `canEdit: boolean` (true when `actor.id === route.creatorId || actor.role === 'ADMIN'`)
  - `canDelete: boolean` (existing)
  - `linkedRides?: LinkedRideSummaryDto` (present only when `isOwner` is true; omitted for non-owners/anonymous)
- `UpdateTourRouteTitleRequest`: `{ title: string }` (trimmed, 1–120 chars).

### 5.3 Backend API (`apps/api/src/modules/tour-planner`)
- **`POST /tour-planner/routes`** (authenticated):
  - Accepts `CreateSharedTourRouteDto` (now also accepting optional `listingPublicId` on `origin` and `destination` `TourPlacePointDto`).
  - Sets `expiresAt: null`.
  - Records `tour_route.created` in `audit_events`.
  - Returns `SharedTourRouteDto` with server-resolved `bookHref` on `origin`, `checkpoints`, and `destination`, plus `isOwner: true`, `canEdit: true`, `canDelete: true`.
- **`GET /tour-planner/routes`** (authenticated):
  - Lists the current user's non-expired `TourRoute` rows (`creatorId: actor.id`, `OR: [{ expiresAt: null }, { expiresAt: { gt: now } }]`), ordered by `createdAt DESC`, limit 50 (most recent 50 plans).
  - Includes `_count` of `rideQuoteRequests` and `rideJobs`, plus `bookableStopCount` derived from the stored stops' valid `listingPublicId`s.
- **`GET /tour-planner/routes/:shareCode`** (`@AllowAnonymous()`):
  - Resolves `bookHref` server-side for any stop (`origin`, `checkpoints`, `destination`) carrying a `listingPublicId` by querying active/visible `Listing` rows (matching the same URL rules as `getCatalog`: hotel -> `/l/<slug>/book`, dining -> `/l/<slug>/book`, activity -> `/l/<slug>`, spot/missing/hidden -> `null`).
  - If `actor?.id === route.creatorId`, also queries `rideQuoteRequests` (with `_count.bids`) and `rideJobs` (with provider name) for `tourRouteId: route.id` and attaches `linkedRides`. Never returns `linkedRides` to non-owners or anonymous callers.
- **`PATCH /tour-planner/routes/:shareCode`** (authenticated):
  - Owner or `ADMIN` only (otherwise 404 to avoid leaking existence).
  - Updates `title` (trimmed, 1–120 chars) and appends `tour_route.renamed` audit event.
  - Returns updated `SharedTourRouteDto`.
- **`DELETE /tour-planner/routes/:shareCode`** (existing, authenticated):
  - Unchanged owner/ADMIN check and `tour_route.deleted` audit event. Note: `RideQuoteRequest.tourRouteId` and `RideJob.tourRouteId` use `onDelete: SetNull` (verify schema relation so deleting a plan never breaks an existing ride job).

### 5.4 Web App Flows & UI (`apps/web`)

#### A. `/plan` — Stage 1: Route Drafting + "My Plans" Drawer
- **Remove inline `Book` buttons while drafting:**
  - `PlannerRouteTimeline`, `PlannerAlongRouteList`, and `PlannerPlaceCard` no longer render `Book` links on `/plan`; along-route and map place cards focus purely on **Add stop / Set as Start / Set as End** and inspecting details.
- **Primary CTA — "Confirm & Create Plan":**
  - Replaces *"Share with Hired Ride"* in `PlannerRouteTimeline` footer and `PlannerMobileSheet`.
  - Clicking opens a lightweight **Confirm Plan** dialog/sheet showing:
    - Editable plan title (pre-filled with `Origin → Destination`).
    - Route summary (stops count, distance, duration).
    - If **signed in**: **"Create Plan"** button → calls `POST /tour-planner/routes`, clears the active draft from `sessionStorage` (or marks it confirmed), and navigates to `/routes/[shareCode]`.
    - If **signed out (guest)**: inline sign-in prompt ("Sign in to save & confirm your plan") with link to `/sign-in?next=/plan`; draft remains preserved in `sessionStorage` so returning to `/plan` after sign-in restores the exact route ready to confirm.
- **"My Plans" Drawer in `/plan`:**
  - Trigger button in the planner workspace header (e.g., `My Plans (N)` badge when signed in, or `My Plans` opening a sign-in prompt for guests).
  - Opens a `Sheet` listing the user's planning history (title, `A → B`, stop count, distance/duration, linked rides count, created date) with quick actions:
    - **Open plan** → `/routes/[shareCode]`
    - **Edit as new** → loads stops into `/plan` draft and closes drawer.
    - Empty state with friendly guidance when no plans exist yet.

#### B. `/routes/[shareCode]` — Stage 2: Unified Confirmed Plan Hub & Driver View
- **Shared top/map area (both owner & driver):**
  - Header with plan title (and share code badge), route metrics (distance, duration, stops count), and the interactive `RealRouteMap` showing `A → checkpoints → B`.
- **Owner & moderation actions:**
  1. **Title rename (when `route.canEdit`):** Pencil icon / Rename button to update title via `PATCH /tour-planner/routes/:shareCode` with pending/error states.
  2. **Ordered Stop Timeline with `Book` buttons (when `route.isOwner`):**
     - Lists Origin (A), numbered Checkpoints, and Destination (B).
     - Any stop with a server-resolved `bookHref` renders a prominent **Book** link pointing to `withPlannerReturnQuery(bookHref, route.shareCode)` → `/l/<slug>/book?from=plan&route=<shareCode>`.
  3. **Driver Share & Ride Hire Hub (when `route.isOwner`; right column / stacked below on mobile):**
     - **Create Ride Hire Post:** Primary CTA linking to `/search?type=rides&route=<shareCode>`.
     - **Attach to an active hired ride:** Reuses the active-rides loader & attach action (previously inside `ShareRouteSheet`) so the tourist can attach this plan directly to an existing `RideJob`.
     - **Linked Rides list:** Displays any `route.linkedRides.rideRequests` and `route.linkedRides.rideJobs` with status badges and links to `/trips?tab=requests` or `/trips/[ref]`.
     - **Share with Driver:** Copyable `/routes/<shareCode>` link + **Open in Google Maps** external navigation button.
  4. **Plan Management:**
     - **Edit as new plan (when `route.isOwner`):** Saves stops into `sessionStorage` and navigates to `/plan`.
     - **Delete plan (when `route.canDelete`):** Existing `DeleteSharedRouteButton`, redirecting to `/trips?tab=plans` (or `/plan`) after deletion.
- **Driver / non-owner view (`!route.isOwner`):**
  - Shows map, ordered stop timeline (no owner `Book` bar clutter, or just stop names/categories), **Open in Google Maps**, and **Copy to my planner** (if they want to start their own draft from it).
  - Omits Rename, Delete, Attach to active ride, Create ride hire post, and Linked Rides.

#### C. `/trips?tab=plans` — Planning History Tab in Trips
- Add `{ id: 'plans', label: 'trips.plans' }` to `TABS` in `apps/web/src/app/(visitor)/trips/page.tsx`.
- When selected, loads the user's confirmed plans server-side via `listMyTourRoutesServer(viewer.userId)` and renders a responsive list of **Plan Cards** (title, `A → B`, stops count, bookable stops count, distance/duration, linked rides count, relative created date) linking to `/routes/[shareCode]`, plus an empty state with a CTA to `/plan`.

#### D. Booking Return Loop (`PlannerReturnBar` & `planner-session.ts`)
- Extend `withPlannerReturnQuery(href: string, routeCode?: string | null)`:
  - When `routeCode` is provided, appends `from=plan&route=<routeCode>`.
  - Otherwise appends `from=plan` (backward-compatible).
- Update `PlannerReturnBar` (in `apps/web/src/app/(visitor)/l/[listing]/planner-return-bar.tsx` and its callers) to read optional `route` query param:
  - When `route` is a valid share code format, link to `/routes/${encodeURIComponent(route)}` with label **"Back to plan"** / **"পরিকল্পনায় ফিরুন"**.
  - Otherwise link to `/plan` with **"Back to planner"** / **"প্ল্যানারে ফিরুন"**.

---

## 6. Left to the Builder

- Exact visual layout/spacing of the **My Plans** drawer cards, **Plans** tab cards, and **Plan Hub** two-column grid (following existing v3 tokens in `apps/web/DESIGN.md` and `docs/design.md`).
- Whether `ShareRouteSheet` is retired completely (since its actions move into the Plan Hub on `/routes/[shareCode]`) or kept as a small internal helper for the Confirm dialog.
- Exact i18n keys (`trips.plans`, etc.) in `apps/web/src/lib/i18n.ts`.
- Pagination beyond 50 plans is out of scope for v1 (50 most recent plans is sufficient; builder may add a simple cap note if needed).

---

## 7. Verification Expectations

- **Database:** Prisma migration applies cleanly; `TourRoute.expiresAt` is nullable; `purgeExpiredRoutes` does not delete permanent (`expiresAt: null`) plans; deleting a `TourRoute` leaves linked `RideQuoteRequest`/`RideJob` intact (`tourRouteId` becomes `null`).
- **API tests (Vitest):**
  - `POST /tour-planner/routes` creates permanent plan (`expiresAt: null`), resolves `bookHref` server-side (ignores client-forged URLs), logs `tour_route.created`.
  - `GET /tour-planner/routes` returns only the caller's plans ordered newest first with accurate counts; rejects anonymous callers (401).
  - `GET /tour-planner/routes/:shareCode` returns `isOwner: true` + `linkedRides` for creator, and `isOwner: false` + no `linkedRides` for non-owner/anonymous; resolves `bookHref` only for visible bookable listings.
  - `PATCH /tour-planner/routes/:shareCode` renames for owner/ADMIN, rejects non-owner with 404, validates title length, logs `tour_route.renamed`.
- **Web tests (Vitest + typecheck + `agent-browser`):**
  - `/plan` omits inline `Book` buttons while drafting, confirms a plan via "Confirm & Create Plan" (and preserves guest draft across sign-in), and displays "My Plans" drawer.
  - `/routes/[shareCode]` renders full Plan Hub for owner (Book links with `?from=plan&route=<code>`, Rename, Attach ride, Create ride hire post, Share link, Edit as new, Delete) and clean read-only view for non-owner.
  - `/trips?tab=plans` renders confirmed plans and links to `/routes/[shareCode]`.
  - `PlannerReturnBar` returns to `/routes/[shareCode]` when `route` param is present.
  - `impeccable detect` passes on all changed UI files.
