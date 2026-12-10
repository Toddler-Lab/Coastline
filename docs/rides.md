# Rides Marketplace: Flow and Setup

## Overview

Coastline's rides marketplace covers getting around a destination: hiring a bike, tomtom/CNG,
car, microbus or jeep, with or without a driver. A tourist either posts a ride request that
approved `RIDE` providers bid on, or makes a fare offer on a listed vehicle. Bids are sealed,
each bid allows one counter-offer, acceptance takes a deposit, and the final amount is settled on
the actual hours used.

```
Request ─► Sealed bids ─► (one counter) ─► Accept + deposit ─► Ride job ─► Start ─► Complete ─► Settle
Listed vehicle ─► Fare offer ─► Provider accepts / counters / declines
```

## Implemented on `dev` (since 2026-12-01)

- **Module and data:** `RidesModule` (`apps/api/src/modules/rides`), contracts in
  `packages/api-contracts/src/rides.ts`, tables `ride_quote_requests`, `ride_bids`,
  `ride_bid_counters`, `ride_vehicle_offers`, `ride_jobs` (migration
  `20261201221200_add_ride_marketplace`). Endpoints are listed in [api.md](api.md) section 2.
- **Vehicles and pricing:** `VehicleType` `BIKE`, `TOMTOM_CNG`, `CAR`, `MICROBUS`, `JEEP`;
  `RidePriceUnit` `PER_TRIP`, `PER_HOUR`, `FULL_DAY`, `PER_SEAT`. Estimated total: per seat ×
  passengers; per hour × max(1, included hours) plus extra hours × extra-hour price; otherwise unit
  price plus extra hours × extra-hour price.
- **Requests and bids:** a tourist posts destination, vehicle type, driver option, date, time
  window, pickup/drop-off, passengers, price unit, estimated hours, optional budget and notes, and
  optionally a shared tour route. Bidding closes after 24 hours. Only providers approved for `RIDE`
  can bid; one active sealed bid per provider per request; bids can be withdrawn while active.
- **Counter-offer:** one round per bid; the provider accepts or declines it.
- **Acceptance:** creates an unpaid `PENDING_DEPOSIT` job with a 20 % deposit (minimum Tk 1);
  shared checkout and the SANDBOX Approve/Decline gateway confirm payment; audited.
- **Job lifecycle:** `PENDING_DEPOSIT` → `CONFIRMED` on checkout approval →
  `IN_PROGRESS` (provider starts) → `COMPLETED` (provider records actual hours; final total and
  balance are computed server-side and `autoSettleAt` is set 48 h ahead) → `SETTLED` (tourist pays
  the balance through shared checkout and sandbox approval; audited). Unpaid deposit holds expire
  to `CANCELLED`; balance expiry retains `COMPLETED` for retry. `DISPUTED` remains a future flow.
- **Fare offers:** a tourist offers a fare on a listed vehicle package; the provider accepts,
  counters (with a counter fare) or declines.
- **Tour routes:** a shared route from the planner can be attached to a request or to an active job
  (`POST /rides/jobs/{ref}/attach-route`); see [workflows.md](workflows.md) section 11.
- **UI:** `/d/[destination]/rides` with Fixed fares and Request a ride tabs (v3; `/rides` redirects to `/search?type=rides`) for tourists, shown as "Get around"; `/provider/rides` for
  `RIDE`-approved providers.

### Completed marketplace follow-up (2026-12-08)

- Vehicle packages are active `RIDE` listings with validated `attributes.ridePackage` metadata.
  Public `/rides/packages` requires an active destination/spot and an approved provider with an
  explicitly approved RIDE service. Provider listing tools own the catalogue; the eight demo
  packages are seeded by `seed-ride-packages.ts` without replacing existing prices, approvals or
  review aggregates. The browser no longer supplies a fallback vehicle catalogue.
- `POST /rides/offers` accepts only a package slug, proposed fare and pickup/party/hour preferences.
  The server derives provider, package fields, currency, capacity and listed total and stores a
  snapshot. Fixed bookings use `POST /rides/packages/{slug}/book` and return an unpaid shared
  checkout job. Unknown client price/provider fields are rejected.
- Owner acceptance locks an offer and creates one pending-deposit job; retries reuse that job.
  Provider counters require explicit tourist acceptance through
  `POST /rides/offers/{ref}/accept-counter`. The agreed fare covers the booked block; later extra
  hours use the snapshotted overtime price. Listing edits do not reprice an accepted offer.
- A minute sweep expires requests and unaccepted offers once, closes their bids/counters and
  audits transitions. Shared checkout separately expires deposit holds and fails pending charges.
- At the 48-hour settlement deadline, covered fares settle automatically and any overpayment is
  refunded through the payment port. Positive balances stay COMPLETED, notify the tourist once,
  and require shared checkout/SANDBOX approval. The job never silently charges a positive balance.
- Tourist/provider screens use API records and display failures instead of simulated successful
  bookings or price changes. Provider operations enforce actual membership and OWNER/STAFF roles;
  customer account switches remount private ride state.
- Migration `20261208090200_ride_offer_snapshots` retains old offer history, declining old open
  offers that lack trusted server snapshots and recording an audit. It links new offers to one job.
  `20261208090300_ride_timeout_indexes` adds sweep indexes; `20261208090400_ride_policy_snapshot` preserves listing policy terms for package jobs. Applied migrations remain unchanged.

### Separate target work

Cancellation tiers, a ride disputes UI and ride-specific messaging remain separate features;
commission allocations, refunds and balanced ledger entries continue through the shared payment
port. These are not enabled by the catalogue/expiry follow-up.

The sections below describe the full target design. Where they differ from the list above, the
list above is what runs today.

## Target Scope

- Pricing models: per trip, per hour, full day, per seat.
- Package fields: vehicle, driver option, included time, extra-time price, capacity.
- Settlement rule: actual time used (photographers settle on selected photo count).

---

## 1. Operator Setup

1. **Apply as a Provider** (`PROVIDER` role) with `RIDE` / `BOAT` / `TOUR` service types.
2. **Create the profile:** name, photo, bio, destination and operating spots, and ride types offered.
3. **Upload proof and media:** photos or video of the vehicles or boats, plus
   trade license or permit where required.
4. **Submit for verification:** ID, license or permit, and a safety equipment
   check. Until approved, the operator can build packages but cannot bid or be
   booked.
5. **Create ride packages**, each with:
   - Ride type (jet ski, speedboat, banana boat, ATV, buggy, horse, boat trip,
     jeep tour)
   - Pricing model (per ride, per person, per hour, per group)
   - Duration, included time, and extra-time price
   - Group size and age or weight limits
   - Safety gear included (life jacket, helmet)
   - Location, pickup option, and season
   - Booking mode: Instant Book or Request only
6. **Set availability:** days and time slots, with weather and sea-condition
   pause rules.
7. **Publish.** The profile and packages become searchable.

---

## 2. Tourist Flow

### Path A: Direct Booking

1. Browse or search rides by location, date, ride type, group size, and budget.
2. Open an operator profile: vehicles, packages, safety info, reviews, slots.
3. Choose a package, date, and time slot.
4. Review the price breakdown (base price, included time, extra-time rate) and
   the safety and age requirements.
5. Pay the deposit. The booking is confirmed (Instant Book) or sent for
   operator approval (Request only).

### Path B: Request and Bids

1. **Post a request:** location, date and time window, ride type, group size,
   and budget range.
2. The request is published to verified operators covering that location.
3. Operators submit **sealed bids** (price, duration, included time, pickup).
   The tourist sees all bids, but operators cannot see each other's.
4. The tourist compares bids (price, rating, response time, safety record) and
   either:
   - **Accepts** a bid,
   - **Sends one counter-offer** (the operator accepts or declines), or
   - **Closes** the request.
5. On acceptance, the tourist pays the deposit and the booking is confirmed.
   All other bids close automatically.

---

## 3. Shared Flow After Booking

1. **Pre-ride:** chat with the operator, confirm meeting point and time, receive
   reminder notifications and a weather check.
2. **Ride day:** the operator confirms the tourist at the meeting point and
   verifies age, weight, and safety gear. The booking moves to **In progress**.
3. **Ride:** the operator marks the booking **Ride completed** and records the
   actual time or distance used.
4. **Settlement:** the final amount is calculated on actual usage.
   - Final = package price + (extra time or distance × extra rate)
   - The deposit is deducted and the tourist pays the remainder.
5. **Confirmation:** the tourist confirms completion, and payment is released to
   the operator.
6. **Review:** the tourist rates the operator, and the operator rates the
   tourist (only after a completed booking).

---

## 4. Operator Actions While Working

| Moment | Operator actions |
|---|---|
| New request arrives | View details, then Bid or Skip |
| Bid submitted | Wait (bids are sealed); the bid can be withdrawn before acceptance |
| Counter-offer received | Accept or decline (one round only) |
| Booking confirmed | Check details, chat with the tourist |
| Weather turns rough | Pause or reschedule the booking |
| Ride day | Verify safety checks, start the ride |
| After the ride | Mark completed, record actual usage |
| Payment settled | Receive payout, review the tourist |

---

## 5. Booking States

`Requested → Bidding → Accepted → Deposit paid → Confirmed → In progress → Ride completed → Settled → Reviewed`

Side exits:

- **Cancelled:** with a refund tier (free, partial, none) based on days before the date
- **Weather-paused:** rescheduled or refunded when conditions are unsafe
- **Expired:** no bids received, or deposit not paid in time
- **Disputed:** evidence upload and admin resolution

Every screen answers one question: *what state is this booking in, and what can
this user do next?*

---

## 6. Trust and Safety

- Tiered verification: ID, license or permit, safety equipment check, then a
  trial booking, with badges (Verified, Top Rated, Local Expert).
- Mandatory safety gear and age or weight limits shown before payment.
- Weather and sea-condition badge, with automatic pause rules.
- Clear cancellation tiers and a dispute flow with evidence upload.
- Deposit status always visible: held, released, or refunded.

## 7. Communication and Payments

- In-app inbox and notifications tied to the booking or request (in-app only per `AGENTS.md`).
- Sandbox payment methods today (`SANDBOX` adapter): bKash, Nagad, and cards (no real credentials or money movement).

## 8. Roadmap

1. **Now:** ride packages, direct booking, request and sealed bids, counter-offer,
   deposit, settlement on actual usage.
2. **Next:** weather pause and reschedule, safety checklist on ride day,
   reviews tied to completed bookings, bid ranking by value.
3. **Later:** ride combos and route bundles (jet ski + banana boat, Marine
   Drive + Himchari + Inani), median-bid price guidance, group split payments.