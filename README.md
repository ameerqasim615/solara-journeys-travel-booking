# Solara Journeys — Travel & Tour Booking Platform

Project 07 of a 10-website full-stack portfolio. A sunset/coral travel platform with curated
destinations, guided tour packages, date/traveler booking with live total-price calculation,
wishlists, traveler reviews, and a complete admin dashboard — running entirely on **free**
services (Cloudflare Pages + Workers + D1 free tiers). No paid APIs, no credit card, no paid templates.

> Status: **live on free Cloudflare tiers.**
> - Website: https://solara-journeys.pages.dev
> - API: https://solara-api.aq043518.workers.dev/api/health
> - Repository: `solara-journeys-travel-booking` — creation attempted via the GitHub MCP
>   `create_repository` tool on 2026-12-16 and blocked with HTTP 403
>   ("Resource not accessible by integration"), the known GitHub App repository-selection
>   limitation. No repository exists yet and no code has been pushed; once the Muse GitHub
>   App is granted access to all repositories, create `solara-journeys-travel-booking` and
>   snapshot-push this folder (excluding node_modules/dist/secrets/binaries per .gitignore).

## Demo accounts (seed data, local/demo only)

| Role     | Email               | Password  |
|----------|---------------------|-----------|
| Admin    | admin@solara.demo   | Admin@123 |
| Customer | demo@solara.demo    | Demo@123  |

Change these before any real deployment. Extra seeded reviewers (ayesha@, bilal@, sara@,
omar@solara.demo) share the password `Travel@123`.

## Architecture

```
Browser (React SPA, Cloudflare Pages)
        │  fetch /api/*  (Bearer JWT)
        ▼
Cloudflare Worker (Hono, TypeScript REST API)
        │  parameterized SQL only
        ▼
Cloudflare D1 (SQLite) — users, destinations, packages, package_images,
  package_includes, bookings, wishlist, reviews, inquiries, activity_log
```

- **Frontend:** React 19 + TypeScript + Vite + Tailwind CSS v4 + Lucide icons, React Router.
  Sunset/coral identity (plum + coral + gold, DM Serif Display + Outfit), big imagery,
  responsive, SEO/Open Graph meta, toasts, URL-driven search/filter/sort/pagination.
- **Backend:** Cloudflare Workers + Hono. REST endpoints under `/api/*`.
- **Database:** Cloudflare D1 (SQLite) with versioned migrations and seed data
  (8 destinations, 10 tour packages, 30 gallery images, 60 inclusions, 10 reviews,
  4 sample bookings, wishlist + inquiries).
- **Auth:** PBKDF2-SHA256 password hashing (100k iterations, per-user salt, WebCrypto),
  HMAC-SHA256 signed JWTs, role-based access control (`admin` / `customer`),
  server-side authorization on every protected endpoint, input validation, rate limiting on
  auth/booking/inquiry endpoints, security headers. localStorage holds only the auth token.
- **Images:** royalty-free Unsplash direct URLs with graceful gradient fallback.

## Folder structure

```
project-07-travel-booking/
├── frontend/                  # React + TypeScript + Vite + Tailwind
│   ├── src/
│   │   ├── components/        # Navbar/Footer, Package/Destination cards, UI kit
│   │   ├── context/           # Auth + toast provider
│   │   ├── lib/               # API client, types, formatting
│   │   └── pages/             # Home, Destinations, DestinationDetail, Packages,
│   │                          # PackageDetail (booking+reviews), Contact,
│   │                          # Login/Register, Dashboard, Admin
│   ├── index.html             # SEO + Open Graph meta
│   └── vite.config.ts         # /api proxy to local Worker
├── worker/                    # Cloudflare Worker API (Hono)
│   ├── src/index.ts           # All REST endpoints, auth, RBAC
│   └── wrangler.toml          # Worker + D1 binding config
├── migrations/0001_init.sql   # Database schema (10 tables, FKs, indexes)
├── db/seed.sql                # Demo users, destinations, packages, reviews, bookings
├── scripts/api-tests.mjs      # 69 automated API checks
├── scripts/screenshots.mjs    # Puppeteer evidence screenshots
├── evidence/                  # Verification screenshots (desktop + mobile)
├── .env.example / worker/.dev.vars.example
└── package.json               # Convenience scripts
```

## Run locally (no Cloudflare account needed)

Requires Node.js 18+.

```bash
# 1. Install dependencies
cd worker && npm install
cd ../frontend && npm install
cd ..

# 2. Create the local D1 database and seed demo data
npm run db:migrate:local
npm run db:seed:local

# 3. Start the API (terminal 1) — http://127.0.0.1:8787
npm run dev:api

# 4. Start the frontend (terminal 2) — http://127.0.0.1:5173
npm run dev:web

# 5. Automated API tests (API must be running)
npm run test:api            # or: node scripts/api-tests.mjs http://127.0.0.1:8787
```

Open http://127.0.0.1:5173 and log in with a demo account above.
Local D1 data lives in `worker/.wrangler/state/` (git-ignored).

## Features

**Public**
- Sunset hero with destination/style/budget search and live platform stats
- Destination listings + detail pages (best season, temperature, language, currency,
  tours in that destination, traveler stories)
- Tour package search/filter: keyword, destination, category (beach/mountain/city/culture/
  adventure/family/honeymoon), max price, min/max duration; sorting (newest, price,
  duration, rating) and pagination, all reflected in the URL
- Package detail: photo gallery, what's included, similar tours, reviews with star ratings
- Contact / inquiry form (optionally linked to a tour), stored in the database

**Registered customers**
- Register / login / logout with secure hashing and JWT sessions
- Booking form: travel date, travelers, lead-traveler contact, special requests,
  live total-price calculation (price per person × travelers, taxes included),
  booking reference (`SOL-…`), pending → confirmed workflow
- Customer dashboard: booking history with cancel (confirmation step), wishlist,
  my reviews, trip stats
- Wishlist toggle on every tour card/detail; one review per traveler per tour

**Admin**
- Overview statistics (confirmed revenue, bookings, packages, destinations, users,
  reviews, wishlist saves, new inquiries) + recent bookings + activity log
- Destinations CRUD (create/edit/delete with confirmation, featured/visibility toggles)
- Tour packages CRUD (destination, category, pricing, duration, group size, gallery
  URLs, inclusions list, featured/visibility)
- Bookings management: search, status filter, status workflow
  (pending/confirmed/cancelled/completed)
- Inquiries management: search, status workflow (new/contacted/closed), delete
- Searchable, paginated tables; responsive layout

## API summary

| Method | Endpoint | Access |
|---|---|---|
| POST | `/api/auth/register` · `/api/auth/login` · `/api/auth/logout` | Public / user |
| GET | `/api/auth/me` | User |
| GET | `/api/health` · `/api/meta` | Public |
| GET | `/api/destinations` (search/sort/pagination) · `/api/destinations/:slug` | Public |
| GET | `/api/packages` (search/filter/sort/pagination) · `/api/packages/:slug` | Public |
| GET/POST | `/api/packages/:id/reviews` · `/api/reviews` · DELETE `/api/reviews/:id` | Public / user |
| POST | `/api/wishlist/:id` (toggle) | User |
| POST | `/api/bookings` · `/api/bookings/:id/cancel` | User |
| GET | `/api/me/dashboard` · `/api/me/bookings` · `/api/me/wishlist` · `/api/me/reviews` | User |
| POST | `/api/inquiries` | Public |
| GET | `/api/admin/stats` | Admin |
| GET/POST/PUT/DELETE | `/api/admin/destinations[/:id]` | Admin |
| GET/POST/PUT/DELETE | `/api/admin/packages[/:id]` | Admin |
| GET/PATCH/DELETE | `/api/admin/bookings[/:id/status]` | Admin |
| GET/PATCH/DELETE | `/api/admin/inquiries[/:id]` | Admin |

## Deploy free on Cloudflare (Pages + Workers + D1)

All steps use the free tier; no credit card is required for Pages/Workers/D1 free plans.

1. Create a free account at https://dash.cloudflare.com and install Wrangler: `npm i -g wrangler`, then `wrangler login`.
2. Create the database: `cd worker && npx wrangler d1 create solara-db`.
   Copy the printed `database_id` into `worker/wrangler.toml`.
3. Apply schema + seed to the remote DB:
   `npx wrangler d1 migrations apply solara-db --remote`
   `npx wrangler d1 execute solara-db --remote --file=../db/seed.sql`
4. Set a strong JWT secret: `npx wrangler secret put JWT_SECRET`
   (local dev uses `worker/.dev.vars`, copied from `.dev.vars.example`).
5. Deploy the API: `npx wrangler deploy` → note the `https://solara-api.<you>.workers.dev` URL.
6. Build the frontend pointing at the API:
   `cd ../frontend && VITE_API_URL=https://solara-api.<you>.workers.dev npm run build`
7. Deploy to Pages: `npx wrangler pages deploy dist --project-name solara-journeys`
   (SPA deep links are handled by `frontend/public/_redirects`).
8. Change the demo account passwords immediately after first login.

## Verification performed

- TypeScript typecheck (frontend + worker) and production build: pass.
- Local D1 migrations + seed applied via Wrangler: pass (8 destinations, 10 packages, 6 users).
- **69 automated API checks** against the local Worker (`scripts/api-tests.mjs`): health/meta,
  destination + package search/filter/sort/pagination, detail pages, register/login/logout,
  duplicate-email and validation errors, protected-route 401, non-admin 403, wishlist toggle,
  booking create + total-price calculation + past-date/group-size validation, booking history,
  cancel (own/other/already-cancelled), review add + duplicate block + rating validation,
  inquiry create, admin stats, admin destination + package CRUD with persistence checks,
  admin booking status workflow, admin inquiry management, deletes. **All 69 passed.**
- Browser screenshots (desktop 1440px, mobile 390px): home, packages, package detail,
  destination detail, customer dashboard, admin overview — no horizontal overflow;
  demo customer/admin login flows verified in-browser.
- Live deployment verified: Pages home + deep links return HTTP 200, Worker `/api/health`
  returns 200, live `/api/meta` reports 8 destinations / 10 packages, demo admin login works live.
- Note: in the build sandbox, external Unsplash images were blocked by the network proxy, so
  screenshots show the graceful sunset-gradient fallback; the image URLs load normally in a
  regular browser.

## Known limitations (honest list)

- No online payment (staying 100% free without a payment provider account): bookings are
  confirmed by the team after the pending request; totals are calculated and stored server-side.
- Photo upload is by URL (no file storage) to stay free; Cloudflare R2 free tier could be added.
- No email sending (no free transactional email wired); inquiries/bookings are managed in admin.
- JWTs are stateless (7-day expiry); logout clears the client token but does not revoke server-side.
- Rate limiting is per-isolate in-memory — adequate for a demo, not a distributed limiter.
