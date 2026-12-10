# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

- **Tourists, domestic and foreign, weighted equally.** English is the primary interface language.
  Bangla is a complete secondary language: every string is translated, every layout holds Bangla
  text without truncation (Bangla line height 1.6+), and Bangla headings get their own display face.
  Two situations:
  - *On the spot:* outdoors, phone in one hand, sun glare, patchy mobile data. Needs large targets,
    short flows, tickets that open offline, help one tap away.
  - *Planning ahead:* laptop or phone, days before the trip. Needs photos, clear prices,
    comparison, saving, a route plan.
- **Service providers:** hotels, restaurants, sunbed operators, transport, boats, tours, guides,
  photographers, ticketed sites. They often work from a phone at a counter or on the sand: listings,
  prices, availability, bookings, check-in, bids, earnings.
- **Spot desk staff:** standing at a counter or walking a beach. They scan tickets, see arrivals, post
  alerts, log lost and found, and handle complaints. Their screens should be fast and dense.
- **Platform operator (admin):** desktop. Destinations and spots, approvals, finance, help operations,
  users, audit.

## Product Purpose

Bring the services a tourist needs at a Bangladeshi destination into one place: stays, food,
sunbeds, rides, boats, tours, entry tickets, photographers, nearby facilities, safety information,
lost and found and complaints. A visitor picks a destination, then a spot, then a service, books
through one checkout and holds one kind of ticket. Success: a tourist finds, books and uses any
service at a spot without leaving the platform, and gets help when something goes wrong.

## Positioning

An independent, commission-based platform built **place-first**. Destinations (Cox's Bazar, Sylhet,
Rangamati, ...) and their spots (Laboni Beach, Ratargul, Kaptai Lake, ...) are operator-managed data.
Each spot is a hub covering what to book there, what is nearby, what to know and where to get help.
The platform also models how local services actually trade: photographers charged per photo or per
package and hired by sealed bids, and ride and guide requests answered with bids.

## Operating Context

- One shared booking flow: draft → checkout → payment → signed QR ticket in Trips; check-in by scan
  or reference by provider or desk staff.
- Booking modes drive the UI: NIGHTS, TIME_SLOT, DEPARTURE, ENTRY, ORDER, QUOTE (request and
  bids), INFO.
- Four workspaces on one account: Visitor, Provider (`/provider`), Desk (`/desk`), Admin (`/admin`).
- Route planner with public place suggestions and an optional grounded virtual guide (Nautix).
- In-app inbox only (no SMS or email).
- **No Saved feature** (user decision 2026-12-10): no save buttons and no `/saved` page. PRD FR-18
  is dropped, and the saved API and table are scheduled for removal.
- Visitor areas: Explore · Plan · Trips · Inbox · Account, with Help on every screen (see
  `docs/ux-overhaul-plan.md`). Routes are consolidated and renamed, with permanent redirects from
  old URLs (user decision 2026-12-10).

## Capabilities and Constraints

- Next.js 16 App Router, React 19, Tailwind v4 (`apps/web`); NestJS API; PostgreSQL. Most pages need
  the API and database running.
- **Light theme only** (user decision 2026-12-10). This replaces the "light, dark and system theme"
  requirement in PRD FR-21 and the dark-glass palette in docs/design.md 3.1–3.2 and ADR-003.
- Payments use a sandbox gateway: everything is recorded, no money moves, and the platform never
  collects card numbers, PINs or one-time codes.
- A new destination, spot or service type must never need a layout change or a new navigation item.
  Navigation is generated from data.
- WCAG 2.2 AA, mobile-first from 360 px, no horizontal scroll at 320 px, 44 px touch targets.
- Money in integer minor units, BDT; times shown in Asia/Dhaka.

## Brand Commitments

- Name: Coastline. **The name is the only binding brand asset** (user decision 2026-12-10). The
  logo mark, the teal brand colour and the Inter / Hind Siliguri fonts may all be replaced. A new
  logo mark is designed with the new visual direction.
- Independent platform: nothing implies government endorsement, official tariffs or police
  verification (user confirmed 2026-12-10).
- Bilingual voice: plain, direct, helpful. English leads; Bangla is never a lesser translation.
- It must not look like a generic travel or SaaS template. It must read as Bangladesh.
- **Pinned look (user decision 2026-12-11):** a modern product UI in the spirit of Airbnb: real
  place photos lead; rounded corners; light frosted glass; rich animation and transitions. Bangladesh
  shows only as subtle touches (photos, Bangla type, small colour details). Themed or "artsy" worlds
  (maps, crafts, posters) were reviewed and rejected.
- Craft bar (quality level, not look): Airbnb for booking clarity and transitions; Google Earth /
  Maps 3D for terrain and camera flights.

## Evidence on Hand

- Seeded destinations: Cox's Bazar, Sylhet, Rangamati with spots; drone footage and place photos in
  `apps/web/public/media`.
- No real testimonials, ratings at scale, press, partner logos or usage numbers exist. Do not invent
  them.

## Experience Requirements (user decisions 2026-12-10)

- **3D:** depth in components (layered surfaces that lift and press), real WebGL in exactly three
  places (home 3D Bangladesh map, destination spot terrain, route planner 3D map), and spatial page
  transitions.
- **Motion and feedback:** fluid animation and transitions on every component. Every press gives
  immediate feedback, and every action that loads or navigates shows a pending state. Loading
  content shows skeletons.
- **Adaptive performance:** full motion and 3D on capable devices; automatically lighter on low-end
  phones, with Save-Data and on slow networks. Reduced-motion users get no animated movement.
- **Hero media:** the home hero is the 3D map with a photo placeholder. Destination and spot heroes
  are real photos, with the destination terrain lazy-loading below. Drone video appears only as an
  optional desktop "Watch flyover".
- **Portals** (provider, desk, admin) share the visual world but stay calmer: functional motion and
  loading feedback, no WebGL and no showpiece transitions.

## Product Principles

1. **Place first, then service.** Where, then what. The spot hub is the core of the product.
2. **One shell, one way to move.** The same navigation, in the same place, on every visitor page.
3. **Every surface leads to an action.** Anything that describes a service also lets you reach it.
4. **Price before commitment.** Total, fee and cancellation rule are visible before paying.
5. **Help is one tap away, on every screen.**

## Accessibility & Inclusion

WCAG 2.2 AA. Bangla and English parity in every component. Works in sun glare (light theme, strong
contrast), on low-end Android phones and on slow connections; tickets open offline.
