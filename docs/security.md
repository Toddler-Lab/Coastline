# Security, Privacy and Access Control

**Status:** as built on `dev` (2026-12-13), deployed on Vercel (`https://coastline-bd.vercel.app/`),
Render (API) and Neon (PostgreSQL). Production use needs a legal and privacy review.

## 1. Threat boundaries

Protect accounts, provider-scoped data, inventory, payments and ledger, bids, lost-and-found private
details, complaints and audit history. Treat all browser input as hostile. Never collect real
payment credentials while the sandbox gateway is active. Never imply public authority.

## 2. Identity

**Seeded-account switcher (local and staging only):** a switcher picks one of the synthetic
accounts (tourists, providers of each type, desk staff, admin). The web app sends it as
`x-demo-user-id`, and the API uses it only for a request without a valid session. This works only
when `DEMO_AUTH_ENABLED=true` and `APP_ENV` is `local` or `staging`; the API refuses to start with
it enabled in production. Every guard and scope check below runs identically for sessions and the
switcher.

**Sign-in (WP-35):** Username or email + password (`scrypt` with per-user 16-byte random salt) and optional international phone, with an immutable unique `@username` (`^[a-z0-9][a-z0-9._-]{2,29}$`). Database-backed opaque sessions (`user_sessions`) in `HttpOnly`, `SameSite=Lax`, `Secure` (in production) cookies; only SHA-256 token hashes stored; rotation on sign-in and password change; revocation on role change, deactivation, and admin password reset; 30-day absolute and 7-day sliding idle expiry; `x-csrf-token` validation for cookie-authenticated writes; sliding-window rate limits on registration, login, and username checks; admin-assisted one-time temporary password reset (`must_change_password = true`, never logged).

## 3. Roles and scope

| Role | Can |
|---|---|
| `TOURIST` | Own bookings, requests, messages, reviews, reports, claims (saved items removed by ADR-004) |
| `PROVIDER` (member `OWNER` or `STAFF`) | Only their provider's listings, bookings, bids, jobs, earnings. `STAFF` cannot change prices, payout details or members |
| `DESK` | Check-in, lost and found, complaints and alerts in assigned destinations only |
| `ADMIN` | Everything, with audit; cannot edit ledger or audit rows |

Rules:

- Deny by default. Provider scope comes from `provider_members` plus explicit approved
  `provider_service_types`; owning an asset never grants a missing or revoked vertical capability.
  Desk scope comes from active destinations in `desk_assignments`, never from request input.
  Aggregate order reads/check-in/cancellation require every line to be in scope; a single owned
  line cannot disclose or mutate another provider or destination. Mixed-scope aggregate orders
  require an admin rather than granting broader staff access.
- Desk photographer tickets omit private previews, original delivery links and conversation
  messages. `PJOB-*` and `RIDE-*` tickets follow the same scoped lookup/check-in boundary as
  other bookings. Ride starts are conditional, transactional and audited once.
- Photography profile/pricing and ride bid/fare decisions require OWNER membership; operational
  check-in and delivery remain available to authorized STAFF.
- Provider vertical capabilities come from `APPROVED` rows in `provider_service_types`. A provider
  can only access operational endpoints, UI sections, and booking engines for their approved
  service types (e.g. a `DINING`-only provider receives `403` on `/provider/rides/*` or
  `/provider/requests`, and a `RIDE`-only provider receives `403` on `/provider/venues` or
  `/provider/food-orders`).
- Another user's record returns `404`, not `403`.
- A provider cannot approve its own listing or revision; only admin approves.
- Bids are sealed: a provider reads only its own bids; the requesting tourist reads all bids on
  their request.
- Lost-and-found private details, private photos and verification answers are visible only to desk
  staff of that destination and admin. Answers are stored hashed.
- Tourist contact details are shown to a provider only for that provider's bookings and accepted
  jobs.

## 4. Uploads

- Images only: JPEG, PNG, WebP; maximum 8 MB; maximum 12 per listing, 30 per portfolio, 4 per
  lost-and-found item or complaint.
- Validate by content, not by extension; re-encode with `sharp`; strip EXIF including location;
  generate sizes; store under random keys.
- Private media (`LOST_FOUND` private, `COMPLAINT`, `PROVIDER_DOC`, `JOB_PREVIEW` before settlement) is
  served only through an authorised endpoint (complaint photos: the uploader, desk staff of the
  complaint's destination and admin); job previews are watermarked.
- Rate-limit uploads per user.

## 5. Payments

All payments go through the payment-provider port. While `SANDBOX` is the adapter the gateway
screen never renders or accepts card numbers, CVV, wallet PINs or one-time codes. Totals and
commission are always computed on the server. Every payment call is idempotent. Enabling a live
adapter is a separate change with its own security review.

## 6. Data minimisation

Synthetic identities only in seeds and tests. Collect name and phone; email optional. No identity
document numbers are stored for lost-and-found handover; desk staff record only "ID checked" and a
note. Browser location is used on the device for "near me" and never stored. Logs exclude personal
data, private details, messages and tokens.

## 7. Controls

Schema validation on every boundary; parameterised queries; server-side role and scope checks;
secure headers and CSP; CORS allowlist; rate limits on search, uploads, bids, messages, claims and
sign-in; message length limits and HTML escaping; structured redacted logs; dependency review.
Test IDOR across providers, desks and tourists, sealed-bid leakage, claim brute force, upload
abuse, mass assignment and privilege escalation.

## 8. Audit

Append-only audit for every privileged transition listed in [workflows.md](workflows.md) section 10,
with actor, action, entity, time, reason, request ID and a safe before and after summary. No
secrets, tokens, answers or private details in audit payloads.

## 9. Release gate

Before real public use: define lawful basis, retention (messages, lost-and-found, complaints),
access and deletion requests, breach handling, and vendor processing; complete a security
assessment; sign provider agreements covering commission and payouts. Do not claim regulatory
compliance without assessment.

## 10. Tour planner and external place data (WP-32–34)

### 10.1 Controls in place on `dev`

- Routing, place discovery and geocoding are server-side adapters (`OsrmRouteProvider`,
  `OverpassPlaceDiscoveryProvider`, `NominatimGeocodingProvider`). The browser calls Coastline
  only; provider URLs come from server configuration and no keys are used.
- `TOUR_PLANNER_PROVIDER_MODE=fixture` switches every adapter to local data with no network calls.
  It is the default under `NODE_ENV=test`, so tests never call public services.
- Every external call has a timeout (OSRM 6 s, Overpass 8 s, Nominatim 4.5 s), a minimum interval
  between requests (OSRM 1 s, Nominatim 1.05 s), an identifying `User-Agent` and a bounded
  in-memory cache (routes and geocoding 24 h, places 6 h). Failures fall back to fixture or
  Coastline data with a plain limitation message; the planner never fabricates stops.
- Request coordinates are validated against Bangladesh bounds; string, checkpoint (≤ 10), category
  (≤ 6), corridor (200–5000 m) and geometry (≤ 5000 points) limits are enforced by DTOs.
- Each general place carries source name, upstream reference, URL, attribution and retrieval time.
  Distance and duration are shown only from OSRM output; fallback lines are flagged
  `isDemoGeometry`.
- No browser geolocation is requested; unshared plans live in page state only.
- Adapter failures log the error message only, not request bodies or full provider responses.
- Attaching a route to a ride job is restricted to the job's tourist or an admin, refused for
  settled or cancelled jobs, and audited (`RIDE_ROUTE_ATTACHED`).
- The planner itself uses no AI model; its suggestions are deterministic. Model controls (prompt
  limits, rate and daily call budget, Gemini key handling) belong to the separate Nautix guide in
  section 11.

### 10.2 Planner review resolutions (2026-12-08)

1. External routing and discovery default to `fixture`. Hybrid mode additionally requires explicit
   OSRM/Overpass endpoint configuration. Tests prohibit external calls. Operators must assess the
   configured providers' licence, attribution, quotas and service terms before enabling them;
   this implementation does not approve public launch or a third-party service.
2. Autocomplete searches only active Coastline destinations/spots and versioned fixtures. It never
   calls public Nominatim, including in hybrid mode. Free coordinates remain available via map pins.
3. Planner endpoints enforce bounded, in-memory per-IP sliding windows: 60 reads and 20 writes per
   minute by default, returning `429 RATE_LIMITED` plus `Retry-After`. IPs come from Express's trusted
   request address, never an arbitrary forwarded header. Multi-instance deployments need a shared
   limiter and an explicitly trusted proxy configuration before scaling beyond this prototype.
4. Shared geometry, source, demo flag, distance and duration are recomputed through the server route
   provider. Client-derived figures are ignored. Provider geometry is validated; source attribution
   is stored and displayed. Unverified fixtures retain unknown travel times and a demo warning.
5. User-approved policy: public shared routes expire after 30 days. Sharing requires a visitor
   account and an explicit action after the public-link/privacy warning. The creator or admin can
   delete sooner. Expired links immediately return 404; a startup/15-minute sweep physically removes
   expired route content and clears ride links through `SET NULL`. Audits retain only IDs/actions,
   not route names, coordinates or geometry. Existing routes are backfilled from creation time.

Unshared planner state stays in the browser. Visit durations are visitor assumptions, and schedule
estimates preserve unknown road timing. No location or route text is sent to a guide model by the
ranking/schedule feature; Nautix remains a separate guide interface.

## 11. Virtual guide chatbot (guide panel in `/plan`; `/guide` redirects)

- **Server-only API key:** `GEMINI_API_KEY` is read exclusively by the NestJS API and passed to the
  Google AI Studio Gemini Developer API via the `x-goog-api-key` header (never in URL query
  strings, never sent to the browser, and never logged).
- **Data minimisation:** No user identity, contact details, booking references, or payment data are
  injected into Gemini prompts. The chat UI reminds visitors not to share personal contact or
  payment details.
- **Abuse & quota controls:** `POST /virtual-guide/chat` enforces a per-IP sliding-window rate
  limit (`VIRTUAL_GUIDE_RATE_LIMIT_PER_MIN`, default 12/min, `429 RATE_LIMITED`) and a daily
  server-wide AI call budget (`VIRTUAL_GUIDE_DAILY_AI_BUDGET`, default 250/day) before falling back
  to the offline Coastline catalog responder. Under `NODE_ENV=test`, external Gemini calls are
  disabled.
- **Server-verified links & safe rendering:** Suggested Coastline links (`/d/...`, `/l/...`,
  `/plan`, `/help/emergency`) are matched server-side against active database rows, and replies
  are rendered as plain text (no `dangerouslySetInnerHTML`).
