# Domain Workflows

**Applies to:** places, providers, listings, bookings, photographers, payments, help operations.
Payments go through the payment-provider port; the sandbox gateway moves no money but every payment,
commission and payout is recorded as described here.

## 1. Places

- The operator creates a destination, then spots inside it. A destination or spot appears publicly
  when it is active and, for service tiles, when at least one active listing of that type exists.
- Hiding a destination hides its spots and listings from public reads. Bookings, tickets and
  reports that reference them stay readable by their owners, providers, desk and admin.
- Alerts are active while now is inside `[starts_at, ends_at)`. The highest severity active alert
  for a destination shows on Explore and the destination page; spot alerts show on the spot hub.

## 2. Provider onboarding and listing approval

```text
Provider:  APPLIED -> APPROVED | CHANGES_REQUESTED -> APPLIED | REJECTED
           APPROVED -> SUSPENDED -> APPROVED
Listing:   DRAFT -> PENDING_REVIEW -> ACTIVE | CHANGES_REQUESTED -> PENDING_REVIEW | REJECTED
           ACTIVE -> SUSPENDED -> ACTIVE ;  any -> ARCHIVED
Revision:  PENDING -> APPROVED (applied to the listing) | REJECTED
```

- A provider may create listings only of service types approved for it.
- Material changes to an active listing (price, capacity, photos, title, description,
  cancellation policy) create a revision; the live listing is unchanged until the revision is
  approved. Availability, blocked dates and stock changes apply immediately.
- A suspended provider's listings are hidden; existing bookings stand and can be cancelled by the
  operator with refunds.
- Every decision records the reviewer and a reason in the audit log.

## 3. Generic booking (`TIME_SLOT`, `DEPARTURE`, `ENTRY`, packages)

```text
PENDING_PAYMENT -> CONFIRMED -> CHECKED_IN -> COMPLETED
PENDING_PAYMENT -> EXPIRED            (hold elapsed, inventory released)
CONFIRMED -> CANCELLED                (tourist before deadline, provider or admin with reason)
CONFIRMED -> NO_SHOW                  (provider, after the start plus grace)
```

1. **Draft.** The API validates the listing, offering, slot, quantity and limits, prices every line
   from the database, applies the commission rule, and in one transaction locks the slot row
   `FOR UPDATE`, checks `booked + qty <= capacity`, increments `booked`, and creates the booking in
   `PENDING_PAYMENT` with a 10-minute hold. The client never sends a price.
2. **Pay.** Checkout creates a payment through the port (section 6). Success confirms the booking
   exactly once; failure leaves it pending until it expires.
3. **Expire.** A worker expires holds in small batches and releases inventory exactly once.
4. **Cancel.** The snapshotted policy decides the refund: full refund before `freeUntilHours`,
   `lateRefundPercent` after it, nothing after the start. Inventory is released once.
5. **Complete.** Check-in, or the end time passing for no-check-in services, completes the booking
   and opens the review window (14 days).

Last-unit races produce exactly one success; the loser gets `409` with fresh availability.

## 4. Existing engines

These keep their current rules and gain the shared checkout, commission and ledger.

- **Sunbeds.** Hourly slots per bed, 1-4 hours, up to 7 days ahead, inside beach-point hours; the
  unique active slot row decides races. Cancellation free until the start.
- **Stays.** One `hotel_room_nights` row per room and night. Tourist cancellation until 60 minutes
  before the snapshotted check-in time; admin later. Cancelling releases nights once and refunds.
- **Tables.** 1-3 whole hours, up to 7 days ahead, `party_size <= seats`, optional deposit;
  tourist cancellation until 60 minutes before the start; check-in from 30 minutes before.
- **Food to a sunbed.** Only to the tourist's own active sunbed booking at the same beach point,
  from an open venue that delivers. `PLACED -> PREPARING -> READY -> DELIVERED`, cancel only from
  `PLACED`. Each status change is a conditional update; illegal moves return `409`.

In v2 kitchen, reservation and check-in actions move from admin-only to the venue's provider
members (and admin).

## 5. Photographers (and other quotes)

Photographers at Bangladeshi spots usually charge per photo (for example Tk 5 per photo) or per
package (for example 20 photos for Tk 100), take the photos on the spot, and the tourist keeps the
photos they want. The flow models that.

### 5.1 Direct package booking

The photographer publishes offerings with `price_unit` `PER_PHOTO`, `PER_PACKAGE` or `PER_HOUR`,
`included_count`, `extra_unit_price_minor`, delivery time and format. The tourist picks a package,
date and time (a `TIME_SLOT` offering), pays the deposit, and a job is created.

### 5.2 Request and bids

```text
Request: OPEN -> ACCEPTED | EXPIRED (no acceptance by bids_close_at + 24 h) | CANCELLED
Bid:     ACTIVE -> COUNTERED -> ACTIVE (revised) | DECLINED
         ACTIVE -> ACCEPTED | WITHDRAWN | CLOSED (another bid accepted, or request ended)
```

1. The tourist posts a request: spot, time window, party size, type, expected photo count,
   optional budget, bidding window (30 minutes to 24 hours, ending before the shoot).
2. Approved photographers in that destination see open requests and bid: unit, unit price,
   included count, extra price, delivery time, message. The API computes `estimated_total` for the
   requested count. One active bid per photographer per request; a photographer may revise their
   own bid while the window is open.
3. Bids are sealed: a photographer never sees other bids or counts.
4. The tourist may counter once per bid with a lower unit or total price. The photographer accepts
   (the bid updates), declines, or revises once.
5. The tourist accepts one bid (allowed until the shoot starts). In one transaction: bid `ACCEPTED`,
   all other bids `CLOSED`, request `ACCEPTED`, booking created in `PENDING_PAYMENT` with
   `deposit = deposit_percent x estimated_total` (setting, default 20 %), and a job linked to it.
   Bidders are notified.

### 5.3 Job and settlement

```text
Job: SCHEDULED -> IN_PROGRESS -> DELIVERED -> SETTLED
     DELIVERED -> DISPUTED -> SETTLED (operator decides)
     SCHEDULED -> CANCELLED
```

1. On the day the provider checks the tourist in (ticket scan) and the job is `IN_PROGRESS`.
2. The photographer delivers: uploads watermarked previews or states a count and a delivery link.
3. Final amount:
   - `PER_PHOTO`: `selected_count x unit_price`, where the tourist selects the photos they keep
     (at least the minimum the bid stated, if any).
   - `PER_PACKAGE`: package price, plus `(selected_count - included_count) x extra_unit_price` when
     the tourist keeps more than included.
   - `PER_HOUR`: hours on the booking, plus agreed extra time if both confirm.
4. The tourist confirms the selection and pays the balance (`final_total - deposit`). If the final
   total is below the deposit, the difference is refunded. The job becomes `SETTLED`, unwatermarked
   delivery is released, and the booking completes.
5. If the tourist does not respond within 48 hours of delivery, the job settles on the included
   count (package) or the delivered count (per photo).
6. Either side may open a dispute before settlement; the operator decides the final count and the
   result is recorded with a reason.

Cancellation: tourist before 12 hours: full deposit refund; later: deposit kept by the provider
(minus commission). Provider cancellation always refunds in full and is recorded against the
provider.

The same flow serves private guides (`PER_HOUR`), boat charters and private rides
(`PER_BOOKING`).

## 6. Payments, commission and ledger

### 6.1 Payment-provider port

```text
createPayment(intent) -> { status: SUCCEEDED | FAILED | PENDING, externalRef }
refund(payment, amount) -> { status, externalRef }
```

The only adapter today is `SANDBOX`. Its gateway screen shows the method and amount with Approve and
Decline and never collects card numbers, PINs or one-time codes. A live adapter (for example a bKash
or SSLCommerz integration) is a separate, reviewed change. Every payment-creating call needs an
`Idempotency-Key`; a retry returns the first result.

### 6.1.1 Held checkout as built (sunbeds, stays, tables, food orders)

1. `POST /checkout` validates the engine's create request, prices it from the database and creates
   the order in `PENDING_PAYMENT` with `hold_expires_at` 10 minutes ahead. Beds or room nights are
   taken exactly as for a paid booking (the same unique active-slot rows decide races). Nothing is
   charged, no ticket exists, and the hold appears in no tourist, provider, desk or admin list.
   A table holds its table-hours and charges only its deposit; a table without a deposit is
   confirmed at once. A held food order is invisible to the kitchen; payment moves it to `PLACED`
   and stamps `placed_at`, so the kitchen queue orders it by payment time. The kitchen cannot set
   or leave the checkout states.
2. `POST /checkout/{ref}/pay` locks the order, refuses a hold that ended (409), and opens one
   `PENDING` charge through the port (`startCharge`). Paying again with the same method resumes
   that charge; another method marks it `FAILED` and opens a new one. A partial unique index allows
   one pending charge per booking.
3. The gateway result settles the charge exactly once under row locks. Approval of a held order
   records commission, posts the ledger and moves the order to `CONFIRMED` (audit
   `order.paid`). Approval after the hold ended marks the charge `FAILED` and answers 409: nothing
   is taken. Decline marks it `FAILED` and keeps the hold, so the tourist can pay again.
4. A job sweeps every minute: each due hold moves to `EXPIRED` by a conditional update, releases
   its beds, room nights or table-hours, fails any open charge, and records `order.expired`,
   `reservation.expired` or `food_order.expired`. Each engine implements the same small interface
   (`checkout-engines.ts`): find, lock, confirm, due holds, expire.

Checkout is the only way to book these four engines: their pay-at-once create endpoints were
removed, and a booking request never carries a payment method.

The sandbox gateway screen is the web checkout's gateway step; its Approve and Decline call
`/payments/sandbox/{externalRef}/approve|decline`, which answer 404 under any other adapter.

### 6.2 Commission

The rate is, in order: the provider's `commission_override_bps`; else the open
`commission_rules` row for that provider and service type; else the open service-type-wide rule;
else the `default_commission_bps` setting (10 % if unset). For a charge of `G`:
`commission = round_half_up(G x bps / 10000)`, `provider_net = G - commission`.

As built (WP-10):

- Every charge and refund goes through `PaymentsService`, which reads the providers and service
  types from the payment's parent record, never from the request. A sunbed or stay order can span
  several providers, so a payment has one `payment_allocations` row per provider and service type,
  splitting the gross by line value (largest remainder, so the parts always sum to the payment).
- The rate is snapshotted on the allocation when charged. A later charge on the same parent (a
  balance after a deposit) reuses that rate; offering bookings keep `commission_bps` snapshotted on
  the booking at creation.
- A refund is split over what each allocation has left to refund. Its commission share is
  computed on the running total (`round_half_up(C x refunded_after / G) -
  round_half_up(C x refunded_before / G)`), so several partial refunds never drift and a full
  refund reverses the commission exactly. A refund larger than what is left is refused (409)
  before the gateway is asked.
- Historical payments without rate snapshots retain null commission/provider-net columns and no
  allocations. Their gross charges and refunds are posted against `LEGACY_CLEARING`, separately
  from provider payables and commission revenue. Missing historical postings are backfilled by
  forward-only migrations; financial history is never rewritten.
- A rule is never edited: adding one closes the open rule for the same service type and provider
  at the new rule's start (`POST /admin/commission-rules`, audited).

### 6.3 Ledger postings

| Event | Debit | Credit |
|---|---|---|
| Charge `G` | `GATEWAY_CLEARING` G | `PROVIDER_PAYABLE` (provider) G - C; `COMMISSION_REVENUE` C |
| Refund `R` with commission share `c` | `PROVIDER_PAYABLE` R - c; `COMMISSION_REVENUE` c | `GATEWAY_CLEARING` R |
| Payout `P` marked paid | `PROVIDER_PAYABLE` (provider) P | `PAYOUTS_CLEARING` P |
| Pay at venue (provider collects `G`) | `PROVIDER_PAYABLE` (provider) C | `COMMISSION_REVENUE` C (commission owed by the provider, netted from the next payout) |

Every entry balances per currency, references its source, and is never edited; mistakes are
reversed with a new entry. As built: a deferred constraint trigger rejects at commit any entry
that has no lines or does not balance in each currency; triggers refuse updates and deletes on
`ledger_entries`, `ledger_lines` and `payment_allocations`. `GATEWAY_CLEARING` lines carry no
provider; `PROVIDER_PAYABLE` and `COMMISSION_REVENUE` lines carry the allocation's provider
(null when the asset has no provider yet). Payouts (WP-19) post a `PAYOUT_PAID` entry when marked
paid (section 6.4).

### 6.4 Payouts

The operator creates a payout draft per provider for a period: all succeeded, non-refunded payments
not yet in a payout, net of commissions owed from pay-at-venue bookings. Approve, then mark paid
with a reference. Paid payouts cannot change.

## 7. Lost and found

```text
LOST item:  OPEN -> MATCHED -> RETURNED | CLOSED (owner closes) | EXPIRED
FOUND item: OPEN -> MATCHED -> CLAIM_PENDING -> RETURNED
            OPEN -> EXPIRED -> DISPOSED (after holding period, desk records how)
Claim:      SUBMITTED -> VERIFIED -> HANDED_OVER
            SUBMITTED -> REJECTED | CANCELLED
```

1. **Report lost.** Any tourist: category, spot, time window, title, public description, private
   details, contact. Gets a reference; appears in Trips, Reports.
2. **Log found.** Desk staff or a provider member at that destination: category, spot, time, public
   description, private details, storage location, two or three verification questions with
   answers, optional private photos. A tourist can report "I found something", which creates a
   pending found item asking them to hand it to the named desk; it becomes `OPEN` when desk staff
   confirm receipt.
3. **Match.** On every new item the API scores open items of the other kind in the same destination:
   same category, overlapping time window (with 24 h slack), same or nearby spot, keyword overlap.
   Scores above a threshold create `SUGGESTED` matches and notify the owner and the desk. Desk staff
   confirm or dismiss.
4. **Claim.** The tourist answers the verification questions. Answers are normalised and compared
   to the hashes; at least two correct answers pass. Three failed attempts lock claims on that item
   for that tourist. A passed claim asks the tourist to pick a pickup time at the desk.
5. **Handover.** Desk staff check the claimant's photo ID in person, then record the handover with
   a note. Found and lost items become `RETURNED`; other open claims are rejected.
6. **Expiry.** After the holding period (default 30 days) unclaimed found items become `EXPIRED`,
   and the desk records disposal (donated, destroyed, returned to finder). Lost reports expire after
   the same period unless renewed.
7. **Privacy.** Public reads expose category, spot, date and the public description only. Private
   details, private photos and answers are visible to desk staff and admin only.

## 8. Complaints

```text
OPEN -> ACKNOWLEDGED -> IN_PROGRESS -> RESOLVED -> CLOSED
any open state -> ESCALATED (to admin) -> IN_PROGRESS
```

Desk staff of the destination acknowledge within the service target (operator setting, default 2
hours during desk hours). Notes may be internal or visible to the tourist. A complaint linked to a
booking may lead to a refund through the normal refund command. The tourist can reopen a resolved
complaint once within 7 days.

As built (WP-22/23):

1. **File.** Tourists only: destination, optional spot, category, description, optional own
   booking reference (any engine) and up to four private photos. `acknowledge_due_at` is set from
   the `complaint_ack_hours` setting, counting only daily Asia/Dhaka desk operating hours (`desk_open_hour`/`desk_close_hour`, default 09:00–17:00 every day). Overnight shifts are supported; use 0–24 for a continuously open desk. Filing outside hours starts the clock at the next opening; unfinished service time carries to the next shift. Existing deadlines stay snapshotted; reopening uses current settings. Five per tourist per hour.
2. **Acknowledge.** Desk staff of the destination (or admin): `OPEN -> ACKNOWLEDGED`.
3. **Note.** Internal or visible to the tourist. The first note after acknowledgement moves the
   complaint to `IN_PROGRESS`. Notes are allowed until `CLOSED`.
4. **Escalate.** From `OPEN`, `ACKNOWLEDGED` or `IN_PROGRESS`, with an internal reason. The tourist
   sees only that it was escalated. An escalated complaint is resolved by admin, not the desk.
5. **Assign (admin).** To an admin or to desk staff of the destination; internal.
   `ESCALATED -> IN_PROGRESS`, `OPEN -> ACKNOWLEDGED`.
6. **Resolve.** Desk from `ACKNOWLEDGED`/`IN_PROGRESS`; admin from any open state. The
   resolution is shown to the tourist.
7. **Reopen.** The tourist, once, within 7 days of resolution: `RESOLVED -> OPEN` with a new
   acknowledgement target.
8. **Close.** A 15-minute sweep closes `RESOLVED` complaints once the reopen window has passed.

The tourist view never includes internal notes, the assignee or staff names (staff appear as
"Coastline desk" or "Coastline operations"). Every transition appends a `complaint_events` row
and an audit event (`complaint.created|acknowledged|noted|escalated|assigned|resolved|reopened|closed`)
whose details never include note text. Refunds stay with the payments flow; a complaint stores
and shows the booking reference only.

## 9. Reviews

Allowed for 14 days after a booking completes (check-in, delivery, activity completion, photo-job
settlement or ride completion); one per booking; rating 1-5 with optional text. Bookings with a
listing rate the listing and its provider; photo jobs and rides rate the provider. Providers reply
once. The operator can hide a review with a reason and restore it (for example after an appeal);
both are audited and the review is never deleted. Listing, provider and photographer-profile
ratings are recalculated from published reviews in the same transaction; with no reviews a rating
is 0 and shown as "New".

## 10. Audit

Append an audit event for: destination, spot, alert and emergency-contact changes; provider and
listing decisions; revisions applied; booking cancellation by provider or admin; check-in; bid
acceptance; job settlement and disputes; refunds; payout approval and payment; lost-and-found
logging, claims, handover and disposal; complaint state changes; role and settings changes.
Store actor, action, entity, entity ID, time, reason, request ID and a safe before and after summary.

## 11. Tour planner and route sharing (WP-32–34, as built)

1. **Choose endpoints.** On `/plan` (formerly `/planner`, which now redirects) the visitor picks an origin and a destination from a preset
   (Laboni Beach -> Inani Beach, Ratargul -> Jaflong, Rangamati -> Cox's Bazar), a Coastline spot
   or bookable listing (rendered as clustered `"On Coastline"` badge pins, filterable via `All · On Coastline · Spots · Food · Stays · Transport · Nature`), a place search result, or a pin dropped on the map. Up to ten checkpoints can
   be added. No GPS permission is requested.
2. **Compute the route.** `POST /tour-planner/route` asks OSRM for a road route through the
   waypoints. If OSRM is off (`fixture` mode), throttled or failing, the API returns a straight
   preview line marked `isDemoGeometry` with no distance or duration, plus a limitation message.
3. **Suggest stops.** The API collects Coastline places, then OpenStreetMap places from Overpass
   (unless in `fixture` mode), then fixture places; filters them to a corridor around the route
   (1–3.5 km by route length, or the requested 200–5000 m); and returns each with category, type
   (`Coastline listing` or `General place`), source attribution and freshness. Missing facts stay
   empty; a failed lookup is reported, not filled in.
4. **Edit the plan & book.** The visitor adds suggested stops as checkpoints, reorders or removes them and
   recomputes. Unshared plans persist in `sessionStorage` across navigation. Coastline listings on the map card, route timeline, and along-route stops list offer one-click **Book** links (`?from=plan`) with a `"Back to planner"` return link on `/l/[listing]` and `/l/[listing]/book` that restores the route.
5. **Share.** `POST /tour-planner/routes` saves the route and returns a share code; anyone with
   `/routes/<code>` can view it. An external Google Maps link is offered for navigation; Coastline
   itself does not provide turn-by-turn guidance, live traffic or current conditions.
6. **Use it for a ride.** A tourist can attach a shared route when posting a ride request, or attach
   it later to an active ride job (`POST /rides/jobs/{ref}/attach-route`); the operator sees the
   route summary. Attachment is refused for settled or cancelled jobs and is audited.
7. **Failure behaviour.** Each external service fails independently to fixture or Coastline data
   with a visible limitation; the planner stays usable with all external services off.

Also built: deterministic interest and available-time ranking with an estimated schedule
(visitor-chosen visit durations; unknown fixture travel times stay unknown). The Nautix virtual
guide is a side panel inside `/plan` (`?panel=guide`; `/guide` redirects there). The route builder itself sends nothing to a model. Security and
privacy resolutions are in [security.md](security.md) section 10.2.

### WP-10/11 shared job checkout (2026-12-06)

Photographer package/bid acceptance and ride bid acceptance now create ten-minute unpaid deposit
holds. Their web flows hand off a draft to `/checkout/[draft]`; `POST /checkout` takes the owned
job reference (`kind: photo|ride`). Shared pay, sandbox approve/decline and expiry apply to both.
A deposit approval schedules the shoot (or awaits request-only provider approval) or confirms the
ride. Photo selection and ride completion price balances on the server; balance approval settles
the job. Decline retains the hold, deposit expiry cancels the unpaid job, and balance expiry
preserves the delivered/completed job for another checkout. No background or admin operation
silently charges a positive photo balance: resolution/sweeps prepare the amount for visitor approval.
Zero balances settle without a charge; excess deposits reverse through the payment port.

Payments carry explicit purpose and the sandbox provider. Booking and payment locks, conditional
updates, allocation snapshots and ledger constraints apply to both installments. Ticket summaries,
QRs and receipts are saved locally for the active account and refreshed on online visits; cancelled
or expired tickets and previous-account data are removed. Offline tickets say `Saved offline`.

### Ride package checkout and timeout follow-up

A fixed vehicle package is an active provider-owned RIDE listing. Booking derives its fare and
provider on the API and snapshots an unpaid job; the visitor continues through shared checkout
and the SANDBOX Approve/Decline step. Fare offers snapshot the same catalogue and may be accepted
once by its provider OWNER, or countered once and accepted by the tourist before checkout.
Accepted negotiated totals cover the booked block; extra actual hours use the snapshotted overtime
price. Provider STAFF may start/complete rides but cannot set or accept prices.

Expired requests/offers cannot accept bids even before the minute sweep runs. Sweeps close them
once and audit. Shared checkout releases unpaid holds and fails open pending charges. At 48 hours
a completed ride with no balance settles; an overpayment is refunded through the payment port.
A positive balance remains unpaid until the tourist approves checkout; the sweep sends one in-app
notice and never performs an automatic positive charge.
