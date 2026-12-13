# Deployment Setup (Vercel + Render + Neon)

This guide covers the production deployment topology for Coastline:

| Layer | Platform | Source |
|---|---|---|
| Frontend (`@coastline/web`) | **Vercel** | `apps/web` (configured via [apps/web/vercel.json](../apps/web/vercel.json)) |
| Backend API (`@coastline/api`) | **Render** | `apps/api` (configured via [render.yaml](../render.yaml)) |
| Database (`@coastline/db`) | **Neon** | PostgreSQL 16+ with Prisma migrations (`packages/db`) |

---

## 1. Database Setup — Neon

1. Create a Neon project in the **Singapore (`ap-southeast-1`)** region (closest to Bangladesh and Render Singapore).
2. From the Neon **Connection Details** panel, copy:
   - **Pooled connection string** (hostname contains `-pooler`, with `?sslmode=require`) -> used at runtime by Render (`DATABASE_URL`).
   - **Direct connection string** (non-pooler hostname, with `?sslmode=require`) -> recommended when running migrations or seeding from your local machine.
3. Apply all Prisma migrations to Neon from your local machine:

   ```bash
   DATABASE_URL="<NEON_DIRECT_CONNECTION_STRING>" pnpm --filter @coastline/db exec prisma migrate deploy
   ```

4. *(Optional)* Seed the 5-destination Bangladesh showcase dataset and/or bootstrap your admin/team accounts:

   ```bash
   # Showcase destinations, spots, listings, and demo records
   DATABASE_URL="<NEON_DIRECT_CONNECTION_STRING>" pnpm --filter @coastline/db exec tsx prisma/seed.ts

   # Or bootstrap specific team/admin accounts without demo passwords
   DATABASE_URL="<NEON_DIRECT_CONNECTION_STRING>" \
   SEED_TEAM_ACCOUNTS_JSON='[{"username":"admin","name":"Platform Admin","email":"admin@example.com","role":"ADMIN","password":"<strong-temp-password>","mustChangePassword":true}]' \
   pnpm --filter @coastline/db exec tsx prisma/seed-team-bootstrap.ts
   ```

---

## 2. Backend API Setup — Render

[render.yaml](../render.yaml) defines the `coastline-api` Web Service.

### Option A: Blueprint (Recommended)

1. In the Render Dashboard, click **New + -> Blueprint** and connect the GitHub repository (`dev` or `main` branch).
2. Render detects [render.yaml](../render.yaml) and prompts for the `sync: false` secrets:
   - `DATABASE_URL`: your **Neon pooled** connection string (`postgresql://...?sslmode=require`).
   - `GEMINI_API_KEY`: *(optional)* Google AI Studio key for the Nautix virtual guide (`/plan?panel=guide`). Leave blank to use the offline Coastline catalog fallback.
3. Review `WEB_ORIGIN` and `CORS_ORIGINS` (defaults to `https://coastline-bd.vercel.app`; add any custom domain or Vercel preview URL as a comma-separated list in `CORS_ORIGINS` if needed).

### Option B: Manual Web Service

If configuring manually in Render instead of using the Blueprint:

- **Region:** Singapore
- **Runtime:** Node (`24.11.1` via `.nvmrc` / `NODE_VERSION`)
- **Build Command:**
  ```bash
  pnpm install --frozen-lockfile && pnpm --filter @coastline/api^... build && pnpm --filter @coastline/api build
  ```
- **Start Command:**
  ```bash
  pnpm --filter @coastline/db exec prisma migrate deploy && pnpm --filter @coastline/api start
  ```
- **Health Check Path:** `/health/ready`

### Required Production Environment Variables (Render)

| Variable | Value | Notes |
|---|---|---|
| `NODE_ENV` | `production` | Enables production guards |
| `APP_ENV` | `production` | Matches `env.validation.ts` production checks |
| `DATABASE_URL` | `postgresql://...?sslmode=require` | Neon pooled URL |
| `DEMO_AUTH_ENABLED` | `false` | **Required** in production (API refuses to boot if `true`) |
| `DINING_IGNORE_TIME_RULES` | `false` | **Required** in production (API refuses to boot if `true`) |
| `PAYMENT_PROVIDER` | `sandbox` | Only adapter implemented |
| `ALLOW_SANDBOX_PAYMENTS` | `true` | **Required** in production when `PAYMENT_PROVIDER=sandbox` |
| `LOST_FOUND_ANSWER_SECRET` | *(32+ random chars)* | **Required** in production (`generateValue: true` in `render.yaml`) |
| `WEB_ORIGIN` | `https://coastline-bd.vercel.app` | Primary frontend origin |
| `CORS_ORIGINS` | `https://coastline-bd.vercel.app` | Comma-separated allowlist |
| `TOUR_PLANNER_PROVIDER_MODE` | `fixture` | Safe offline default; see [security.md](security.md) §10.2 before enabling `hybrid` |
| `VIRTUAL_GUIDE_MODEL` | `gemini-flash-lite-latest` | Used when `GEMINI_API_KEY` is set |
| `GEMINI_API_KEY` | *(optional)* | Server-only Gemini key |

> [!NOTE]
> **Media uploads on Render:** `LocalMediaStorageAdapter` writes uploaded images to `MEDIA_STORAGE_DIR` (defaults to `./uploads`). On Render's free tier the filesystem is ephemeral across deploys/restarts. Attach a Render Persistent Disk and set `MEDIA_STORAGE_DIR=/var/data/uploads` when you need uploaded media to persist across deploys.

---

## 3. Frontend Setup — Vercel

[apps/web/vercel.json](../apps/web/vercel.json) configures the Next.js build for the monorepo.

1. In Vercel **Project Settings -> General -> Root Directory**, set **`apps/web`**.
   (Build & Install commands are already defined in [apps/web/vercel.json](../apps/web/vercel.json).)
2. In Vercel **Project Settings -> Environment Variables**, add:

| Variable | Value | Environment |
|---|---|---|
| `API_INTERNAL_URL` | `https://<your-render-service>.onrender.com` | Production (and Preview if applicable) |
| `APP_ENV` | `production` | Production |
| `NEXT_PUBLIC_TERRAIN_TILES_URL` | *(optional, leave unset)* | Uses AWS Open Data Terrain Tiles + bundled tiles |

> [!IMPORTANT]
> **Redeploy after setting `API_INTERNAL_URL`:** [apps/web/next.config.ts](../apps/web/next.config.ts) reads `API_INTERNAL_URL` at build time to configure the `/api/v1/:path*` rewrite. Whenever you add or change `API_INTERNAL_URL` in Vercel, trigger a fresh deployment (without build cache if needed).

---

## 4. Post-Deploy Verification Checklist

1. **Database & API health:** Open `https://<your-render-service>.onrender.com/health/ready` -> expects `{"status":"ok","database":"up"}`.
2. **Frontend -> API proxy:** Open `https://coastline-bd.vercel.app/api/v1/places/destinations` -> expects JSON list of destinations.
3. **Auth & Secure cookies:** Sign in on `/sign-in` -> verify `coastline_session` (`HttpOnly`, `Secure`, `SameSite=Lax`) and `coastline_csrf` (`Secure`, `SameSite=Lax`) cookies are set and mutating requests succeed.
4. **Demo mode disabled:** Verify `/sign-in` does not expose the local demo persona switcher in production.
5. **Render free-tier cold start:** On Render's free plan, the API spins down after 15 minutes of inactivity; the first request after idle takes ~30–50 seconds.
