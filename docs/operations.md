# Operations and Deployment

**Environment status:** Deployed — Frontend on Vercel (`https://coastline-bd.vercel.app/`), Backend API on Render, PostgreSQL 16+ on Neon (Docker Compose for local development)

## 1. Configuration

| Variable | Purpose |
|---|---|
| `NODE_ENV`, `APP_ENV` (`local`, `staging`, `production`), `PORT`, `TZ=UTC` | Runtime |
| `DATABASE_URL`, `TEST_DATABASE_URL`, `POSTGRES_PORT` | PostgreSQL |
| `WEB_ORIGIN`, `API_INTERNAL_URL`, `CORS_ORIGINS` | Web and API wiring |
| `DEMO_AUTH_ENABLED` | Seeded-account switcher as a fallback to sign-in sessions (local and staging); default `true`, refused in production |
| `LOST_FOUND_ANSWER_SECRET`, `LOST_FOUND_HOLDING_DAYS` | HMAC secret for claim verification answers (required in production); default holding period for found items |
| `GEMINI_API_KEY`, `VIRTUAL_GUIDE_MODEL`, `VIRTUAL_GUIDE_TIMEOUT_MS`, `VIRTUAL_GUIDE_MAX_OUTPUT_TOKENS`, `VIRTUAL_GUIDE_RATE_LIMIT_PER_MIN`, `VIRTUAL_GUIDE_DAILY_AI_BUDGET` | Nautix guide model; without a key the guide answers from its deterministic fallback. Defaults: `gemini-flash-lite-latest`, 12000 ms, 600 tokens, 12 per minute, 250 per day |
| `TOUR_PLANNER_READ_LIMIT_PER_MIN`, `TOUR_PLANNER_WRITE_LIMIT_PER_MIN` | Planner per-IP rate limits; defaults 60 and 20 |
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
not configuration. The only AI key read is `GEMINI_API_KEY`, by the separate Nautix guide.

## 2. Local development

```bash
pnpm install
pnpm db:setup        # Docker PostgreSQL, migrations, seeds
pnpm dev             # API on 3001, web on 3000
```

Run `pnpm install` and `pnpm db:migrate` after every pull. Seeds create five destinations (Cox's
Bazar, Sylhet, Rangamati, Bandarban, Sundarbans) with spots, emergency contacts and facilities;
sunbeds, stays, dining, offerings, ride packages and photographers with their providers; demo
bookings; and the seeded accounts listed in the README (shared demo password, demo data only).

## 3. Background jobs

In-process schedulers: expire checkout holds (every minute), expire ride requests and offers and
settle covered fares (every minute), generate offering slots (every 6 hours), close resolved
complaints and expire lost-and-found items (every 15 minutes), purge expired shared routes (at
start-up and every 15 minutes). Photographer request and job timeouts run only from
`POST /admin/photographers/sweep-timeouts`. Jobs are idempotent and batch-limited; a second API
instance must not run them until a shared lock is added.

## 4. Health and observability

`/health/live` and `/health/ready` (database and storage). Structured logs with request ID; no
personal data or secrets. Watch HTTP errors and latency, booking conflicts, hold-expiry backlog,
ledger balance check failures, upload rejections and job failures.

## 5. Deployment

Coastline is deployed across three managed services:

| Layer | Platform | Notes |
|---|---|---|
| Frontend (`apps/web`) | **Vercel** | `https://coastline-bd.vercel.app/` — configured via `apps/web/vercel.json` (`pnpm --filter @coastline/api-contracts build && pnpm build`); proxies/calls the Render API via `API_INTERNAL_URL` |
| Backend API (`apps/api`) | **Render** | NestJS 11.2 `/api/v1` service; `WEB_ORIGIN=https://coastline-bd.vercel.app`, `CORS_ORIGINS=https://coastline-bd.vercel.app`, `PAYMENT_PROVIDER=sandbox`, `ALLOW_SANDBOX_PAYMENTS=true` (until a live gateway is approved) |
| Database (`packages/db`) | **Neon** | Serverless PostgreSQL 16+ (`DATABASE_URL` with `?sslmode=require`); migrations applied via `pnpm db:migrate` |

Production hardening requirements: TLS, a secret manager, a least-privilege database role,
migrations as a release step, object storage with private buckets, backups with a tested restore,
rate limits, and a rollback or mitigation note for every migration. `DEMO_AUTH_ENABLED` and
`DINING_IGNORE_TIME_RULES` must be off in production; a live payment adapter needs a separate
approval.

### 5.1 v3 experience assets (ADR-004)

- **Fonts:** Figtree, Baloo Da 2 and Noto Sans Bengali are self-hosted from `apps/web/public/fonts`
  (WOFF2, subset by script). There are no runtime calls to Google Fonts.
- **Home & destination visuals:** `/` uses a cropped drone-video hero (`CroppedVideo`) and the
  interactive Bangladesh destination map; `/d/[d]` uses a photo spots showcase.
- **3D booking scenes & planner map:** Sunbed booking (`/d/[d]/sunbeds`) and dining table
  reservation (`/l/[listing]/book`) render Three.js 3D scenes with accessible list fallbacks.
  `/plan` (WP-50) uses a flat Coastline-themed OpenFreeMap vector style with a flat offline fallback
  style (no DEM terrain tiles and no Esri satellite layer).
  - Any hosted source must be free-tier and attributed, with no production SLA promise (same rule
    as the planner's OSM services, security.md §10.2).
- **Media:**
  - Hero and card photos are the operator's uploads through the storage port. The Wikimedia
    placeholders in `apps/web/public/media` need credits (see `CREDITS.md`) and replacement before
    a public launch.
- **Design preview:** `apps/web/public/design-preview/` is a static reference build kept as the
  approved v3 design reference.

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
