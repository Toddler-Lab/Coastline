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
| `MEDIA_STORAGE_DIR` | Upload directory for the local media adapter; default `<api cwd>/uploads`. Read directly by the adapter, not yet validated in `env.validation.ts` |
| *(Planned)* `STORAGE_DRIVER` (`local`, `s3`), `STORAGE_BUCKET`, `STORAGE_ENDPOINT`, credentials | S3-compatible storage adapter; only the local adapter exists today |
| `TOUR_PLANNER_PROVIDER_MODE` (`hybrid`, `fixture`) | `fixture` uses local data only; `hybrid` calls the external services below with fixture fallback. Default `fixture` when `NODE_ENV=test`, otherwise `hybrid` |
| `TOUR_PLANNER_OSRM_URL` | OSRM routing base URL; default `https://router.project-osrm.org` (public demo server) |
| `TOUR_PLANNER_OVERPASS_URL` | Overpass interpreter for stops along a route; default `https://overpass-api.de/api/interpreter` |
| `TOUR_PLANNER_NOMINATIM_URL` | Nominatim place search; default `https://nominatim.openstreetmap.org` |

Business settings (commission, deposit percent, hold minutes, lost-and-found holding days) live in
the `settings` table and are edited in the admin console. Never commit secrets.

Tour-planner adapters default to `hybrid` outside tests, which calls public OpenStreetMap-based
services with no availability guarantee and usage policies of their own (Nominatim forbids
autocomplete on its public instance). Set `TOUR_PLANNER_PROVIDER_MODE=fixture` for offline work and
for any public deployment until self-hosted or contracted endpoints are configured; see
[security.md](security.md) section 10.2. Timeouts, throttles and cache lifetimes are fixed in code,
not configuration. There is no guide model, so no AI keys are read.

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

## 6. Online DB Clean-Wipe & Showcase Load Runbook

All real showcase data lives as reviewable JSON files under `packages/db/data/`.

### Full clean wipe + reload (removes mismatched old rows, keeps `_prisma_migrations`)
```powershell
$env:DATABASE_URL="postgresql://<user>:<pass>@<host>:<port>/<db>?sslmode=require"
$env:SEED_DEMO_PASSWORD="<your-showcase-password>"
pnpm db:migrate
pnpm db:reset-showcase -- --confirm-wipe
```

### Non-destructive idempotent update (safe for already-live databases)
```powershell
$env:DATABASE_URL="postgresql://<user>:<pass>@<host>:<port>/<db>?sslmode=require"
pnpm db:seed
```

### Optional: Bootstrap personal team / admin logins without committing credentials to git
```powershell
$env:DATABASE_URL="postgresql://<user>:<pass>@<host>:<port>/<db>?sslmode=require"
$env:SEED_TEAM_ACCOUNTS_JSON='[{"username":"yourname","name":"Your Name","email":"you@example.com","role":"ADMIN","password":"StrongPassword123!","mustChangePassword":true}]'
pnpm db:bootstrap-team
```
