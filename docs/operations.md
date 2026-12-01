# Operations and Deployment

**Environment status:** local-first; hosting not chosen

## 1. Configuration

| Variable | Purpose |
|---|---|
| `NODE_ENV`, `APP_ENV` (`local`, `staging`, `production`), `PORT`, `TZ=UTC` | Runtime |
| `DATABASE_URL`, `TEST_DATABASE_URL`, `POSTGRES_PORT` | PostgreSQL |
| `WEB_ORIGIN`, `API_INTERNAL_URL`, `CORS_ORIGINS` | Web and API wiring |
| `DEMO_AUTH_ENABLED` | Seeded-account switcher; refused in production |
| `PAYMENT_PROVIDER` (`sandbox`) | Payment adapter; any other value fails start-up until a live adapter exists |
| `ALLOW_SANDBOX_PAYMENTS` (`true`/`false`) | Deliberate opt-in required to run `PAYMENT_PROVIDER=sandbox` in production |
| `TICKET_SECRET` | QR ticket HMAC signing secret (optional in local dev) |
| `DINING_IGNORE_TIME_RULES` | Local testing aid; refused in production |
| `LOG_LEVEL` | Logging |
| *(Planned WP-07)* `STORAGE_DRIVER` (`local`, `s3`), `STORAGE_LOCAL_DIR`, `STORAGE_BUCKET`, `STORAGE_ENDPOINT`, credentials | Uploads (not yet wired in `env.validation.ts`) |
| *(Planned WP-32–34)* `TOUR_PLANNER_ROUTE_PROVIDER` (`fixture`, `osrm`) | Route geometry adapter; default `fixture` |
| *(Planned WP-32–34)* `TOUR_PLANNER_ROUTE_BASE_URL` | Optional OSRM-compatible server base URL; no browser exposure |
| *(Planned WP-32–34)* `TOUR_PLANNER_PLACE_PROVIDER` (`fixture`, `overpass`) | General place source adapter; default `fixture` |
| *(Planned WP-32–34)* `TOUR_PLANNER_OVERPASS_URL` | Optional Overpass interpreter URL, e.g. `https://overpass-api.de/api/interpreter`; check its current usage policy before enabling |
| *(Planned WP-32–34)* `TOUR_PLANNER_CORRIDOR_METERS`, `TOUR_PLANNER_ROUTE_CACHE_TTL_SECONDS`, `TOUR_PLANNER_PLACE_CACHE_TTL_SECONDS` | Route corridor (default 5000 m); in-memory route cache (default 86400 seconds); in-memory place cache (default 21600 seconds; maximum 86400) |
| *(Planned WP-32–34)* `TOUR_GUIDE_ENABLED` (`false` by default), `TOUR_GUIDE_PROVIDER` (`template`, `gemini`), `TOUR_GUIDE_MODEL`, `TOUR_GUIDE_MAX_CALLS_PER_DAY` | Optional guide-model adapter and global daily call budget; template mode works without a key |
| *(Planned WP-32–34)* `GEMINI_API_KEY` | Secret for opt-in prototype calls; server only, never commit or expose to the web app |

Business settings (commission, deposit percent, hold minutes, lost-and-found holding days) live in
the `settings` table and are edited in the admin console. Never commit secrets.

Tour-planner fixture adapters are the default for local development, CI and production until a
provider is explicitly configured. Never enable shared free endpoints as if they had an availability
guarantee. If enabling Gemini for a prototype, review current quota and data-use terms, keep the
daily call budget low, send public place facts only, and verify that model availability still matches
`TOUR_GUIDE_MODEL`. Disabling `TOUR_GUIDE_ENABLED` returns deterministic template results without
breaking the planner. Place/routing adapters also have independent switches and fixture fallback.

## 2. Local development

```bash
pnpm install
pnpm db:setup        # Docker PostgreSQL, migrations, seeds
pnpm dev             # API on 3001, web on 3000
```

Run `pnpm install` and `pnpm db:migrate` after every pull. Seeds create Cox's Bazar (with
beach points, sunbeds, hotels, and dining venues), Sylhet and Rangamati (with spots and emergency
contacts), one seeded provider (`Sea Breeze Dining`), and the seeded accounts listed in the README.

## 3. Background jobs

In-process scheduler: expire booking holds (every minute), generate offering slots (hourly, 30 days
ahead), close quote requests at `bids_close_at`, auto-settle delivered jobs after 48 hours, expire
lost-and-found items, score matches for new items. Jobs are idempotent and batch-limited; a second
API instance must not run them (single scheduler flag) until a shared lock is added.

## 4. Health and observability

`/health/live` and `/health/ready` (database and storage). Structured logs with request ID; no
personal data or secrets. Watch HTTP errors and latency, booking conflicts, hold-expiry backlog,
ledger balance check failures, upload rejections and job failures.

## 5. Deployment

Hosting is not chosen. Requirements: TLS, a secret manager, a least-privilege database role,
migrations as a release step, object storage with private buckets, backups with a tested restore,
rate limits, and a rollback or mitigation note for every migration. `DEMO_AUTH_ENABLED` and
`DINING_IGNORE_TIME_RULES` must be off in production; a live payment adapter needs a separate
approval.
