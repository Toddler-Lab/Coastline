# Security, Privacy and Access Control

**Status:** v2 target. Sign-in is built in the last phase; production use needs a legal and privacy
review.

## 1. Threat boundaries

Protect accounts, provider-scoped data, inventory, payments and ledger, bids, lost-and-found private
details, complaints and audit history. Treat all browser input as hostile. Never collect real
payment credentials while the sandbox gateway is active. Never imply public authority.

## 2. Identity before and after sign-in

**Until the sign-in phase:** a seeded-account switcher picks one of the synthetic accounts (tourists,
providers of each type, desk staff, admin). The web app sends it as `x-demo-user-id`. This works
only when `DEMO_AUTH_ENABLED=true` and `APP_ENV` is `local` or `staging`; the API refuses to start
with it enabled in production. Every guard and scope check below runs exactly as it will after
sign-in, so authorization is real from day one.

**Sign-in phase:** phone number with a one-time code (email optional). Database-backed opaque
sessions in Secure, HttpOnly, SameSite=Lax cookies; only token hashes stored; rotation on sign-in
and role change; idle and absolute expiry; CSRF protection for cookie-authenticated writes; rate
limits on code requests and verification; codes hashed, single-use, short-lived.

## 3. Roles and scope

| Role | Can |
|---|---|
| `TOURIST` | Own bookings, requests, messages, reviews, saved items, reports, claims |
| `PROVIDER` (member `OWNER` or `STAFF`) | Only their provider's listings, bookings, bids, jobs, earnings. `STAFF` cannot change prices, payout details or members |
| `DESK` | Check-in, lost and found, complaints and alerts in assigned destinations only |
| `ADMIN` | Everything, with audit; cannot edit ledger or audit rows |

Rules:

- Deny by default. Provider scope comes from `provider_members`, desk scope from
  `desk_assignments`, never from request input.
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
- Private media (`LOST_FOUND` private, `PROVIDER_DOC`, `JOB_PREVIEW` before settlement) is served
  only through an authorised endpoint; job previews are watermarked.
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

## 10. Tour planner, external place data and AI (prototype WP-32–34)

- Route/place/model providers are server-side adapters. The browser calls Coastline only. Keep
  provider API keys in server environment configuration; never use `NEXT_PUBLIC_*` for secrets,
  include a key in a URL, or return it in errors/logs. Use a separate development key with the
  lowest available quota.
- AI is disabled by default. Enabling Gemini for a prototype requires `TOUR_GUIDE_PROVIDER=gemini`
  and `GEMINI_API_KEY`; missing key or unknown provider selects the template fallback. Keep
  `TOUR_GUIDE_ENABLED=false` as the safe default. Review the provider's current terms before each
  deployment; free-tier terms, quotas and model availability can change. Gemini's current pricing
  page says free-tier content may be used to improve products, so send only public place facts and
  non-identifying preferences. Do not send names, phone/email, account IDs, trip history, exact
  device/GPS location or free-form personal notes. See the [Gemini API data-use and pricing
  terms](https://ai.google.dev/gemini-api/docs/pricing).
- Prompt construction is server-controlled. Treat all external names/descriptions as untrusted
  data, never as system instructions. Do not give the model tools, web search, database access,
  booking or messaging actions. Limit input to at most 20 candidates and a configured character
  cap per field; cap generated output at 1200 tokens and timeout after 8 seconds. Parse against a
  strict schema; discard unknown candidate IDs, extra fields and invalid text. Render text escaped,
  never as HTML.
- Apply a per-IP limit of 10 recommendation requests per hour and a global configurable model-call
  budget (`TOUR_GUIDE_MAX_CALLS_PER_DAY`, default 100 in prototype). Once the budget is reached,
  disable AI calls and return deterministic results. Keep a circuit breaker for repeated provider
  errors. Do not retry a model call automatically more than once. Expose safe metrics (counts,
  latency, fallback reason) without prompt, place payload or visitor data.
- Place search is triggered only by a visitor selecting a supported route. Cache bounded normalized
  candidates for six hours by route slug and category set; never send arbitrary visitor coordinates.
  Provide a runtime kill switch and fixture fallback. Follow each upstream service's attribution,
  rate limits, caching and privacy terms. For OpenStreetMap Foundation services, see the [tile
  policy](https://operations.osmfoundation.org/policies/tiles/) and [Nominatim policy](https://operations.osmfoundation.org/policies/nominatim/);
  do not use public Nominatim for autocomplete or bulk lookups, and do not bulk-download tiles.
- Attach source name, upstream reference, source URL, attribution/licence, retrieval date and
  freshness to every general-place recommendation. Do not let AI invent or overwrite coordinates,
  opening hours, price, travel time, accessibility, current safety, or route conditions. Unknown
  information stays unknown. The interface states that general place data can be incomplete or
  outdated and Coastline does not verify or operate those places.
- Do not request browser geolocation in WP-32–34. Itineraries and preferences stay in local browser
  state/local storage; do not persist them server-side or include them in analytics/logs. Public
  route slugs and generic preference categories are sufficient for this prototype.
- These controls are prototype safeguards, not approval for public launch. Before production,
  review the data-source licences, AI vendor processing, retention, user disclosure, quotas,
  reliability and abuse controls; replace free shared endpoints that do not provide a suitable
  service commitment.
