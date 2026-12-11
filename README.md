# Production-Ready MERN URL Shortener

A scalable, production-grade URL Shortener built with the MERN stack, featuring strict backend layering, stateless JWT authentication via `httpOnly` cookies, Redis `allkeys-lfu` cache-aside redirects, sliding-window rate limiting, click telemetry with Recharts, downloadable QR codes, automated Vitest/Supertest tests, `autocannon` benchmarks, and Docker + GitHub Actions CI/CD.

---

## Architecture Overview

- **Backend Layering**: `Routes -> Middleware -> Controllers (wrapAsync) -> Services -> DAO -> Models`
- **Database & Cache**: MongoDB 7 (with B-Tree index on `short_url` and TTL index on `expiresAt`) + Redis 7 (`maxmemory 256mb`, `allkeys-lfu` eviction policy, fail-open fallback)
- **Authentication**: Stateless JWT stored in `httpOnly` cookie (`accessToken`), paired with explicit CORS `credentials: true` and Axios `withCredentials: true`
- **Frontend Stack**: React + Vite + Tailwind CSS, code-first TanStack Router (`beforeLoad` persistent auth via `ensureQueryData`), TanStack Query (30s background refetch + cache invalidation), and Redux Toolkit (global auth state)

---

## Complete Folder Structure

```text
MERN URL Shortener/
├── Url Shortener Antigravity Master Blueprint (1).md
├── README.md
├── .gitignore
├── docker-compose.yml                # MongoDB 7 + Redis 7 (maxmemory-policy allkeys-lfu)
├── .github/
│   └── workflows/
│       └── ci.yml                    # Lint + Vitest + Frontend build on every push/PR
├── .agents/
│   ├── hooks.json                    # Post-edit JSON lint hook
│   ├── rules/
│   │   └── workspace-rules.md        # Permanent architecture & security guardrails
│   ├── workflows/
│   │   ├── new-endpoint.md           # /new-endpoint workflow
│   │   ├── verify-ui.md              # /verify-ui workflow
│   │   └── security-audit.md         # /security-audit workflow
│   └── skills/
│       └── redis-cache-patterns/
│           └── SKILL.md              # Redis LFU cache-aside & fail-open skill
├── backend/
│   ├── Dockerfile                    # Multi-stage Node 20 Alpine production build
│   ├── package.json
│   ├── eslint.config.js
│   ├── .env.example
│   ├── src/
│   │   ├── app.js                    # Express app setup (CORS, cookie-parser, routes, errorHandler)
│   │   ├── server.js                 # Bootstraps DB + Redis + HTTP listener + graceful shutdown
│   │   ├── config/
│   │   │   ├── env.js                # Zod-validated environment variables
│   │   │   ├── mongo.config.js       # Mongoose connection with retry
│   │   │   ├── redis.config.js       # ioredis client with fail-open error logging
│   │   │   └── cookie.config.js      # Centralized cookieOptions (httpOnly, sameSite, secure, maxAge)
│   │   ├── models/
│   │   │   ├── shortUrl.model.js     # full_url, short_url (unique+index), clicks, user, isActive, expiresAt
│   │   │   ├── user.model.js         # name, email (unique), password (select:false), avatar (Gravatar)
│   │   │   └── clickEvent.model.js   # urlId, timestamp, referrer, device, browser, os
│   │   ├── dao/
│   │   │   ├── shortUrl.dao.js       # saveShortUrl, findByShortUrl, incrementClicks, getCustomSlug, deleteUrl
│   │   │   ├── user.dao.js           # findUserByEmail, findUserById, createUser, getAllUserUrls
│   │   │   └── analytics.dao.js      # recordClickEvent, getUrlAnalyticsSummary
│   │   ├── services/
│   │   │   ├── shortUrl.service.js   # createShortUrlWithoutUser, createShortUrlWithUser, resolveShortUrl
│   │   │   ├── auth.service.js       # registerUserService, loginUserService
│   │   │   ├── cache.service.js      # getCachedUrl, setCachedUrl, invalidateCachedUrl
│   │   │   └── analytics.service.js  # parseUserAgent, logClickAsync, getDashboardStats
│   │   ├── controllers/
│   │   │   ├── shortUrl.controller.js
│   │   │   ├── auth.controller.js
│   │   │   └── user.controller.js
│   │   ├── middleware/
│   │   │   ├── auth.middleware.js    # Strict JWT verification -> attaches req.user or throws 401
│   │   │   ├── attachUser.js         # Optional JWT verification -> attaches req.user if cookie valid
│   │   │   ├── rateLimiter.js        # Redis sliding-window rate limiter
│   │   │   ├── validate.js           # Generic Zod request validator middleware
│   │   │   └── errorHandler.js       # Global Express error handler
│   │   ├── validators/
│   │   │   ├── shortUrl.validator.js
│   │   │   └── auth.validator.js
│   │   ├── routes/
│   │   │   ├── shortUrl.route.js
│   │   │   ├── auth.route.js
│   │   │   └── user.route.js
│   │   └── utils/
│   │       ├── generateNanoId.js     # Wrapper around nanoid(length)
│   │       ├── jwt.js                # signToken, verifyToken
│   │       ├── wrapAsync.js          # Async controller wrapper
│   │       ├── appError.js           # AppError, ConflictError, NotFoundError, UnauthorizedError, BadRequestError
│   │       └── urlValidator.js       # Protocol & redirect-loop sanitizer
│   └── tests/
│       ├── health.test.js
│       ├── shortUrl.test.js
│       ├── auth.test.js
│       ├── cache.test.js
│       └── load/
│           └── benchmark.js          # autocannon load test (uncached vs Redis cached)
└── frontend/
    ├── Dockerfile                    # Multi-stage Vite build -> Nginx SPA server
    ├── package.json
    ├── vite.config.js
    ├── .env.example
    └── src/
        ├── main.jsx                  # Provider (Redux) + QueryClientProvider + RouterProvider
        ├── RootLayout.jsx            # Navbar + <Outlet />
        ├── api/
        │   ├── axiosInstance.js      # baseURL + withCredentials: true + error interceptor
        │   ├── shortUrl.api.js       # createShortUrl, updateShortUrl, deleteShortUrl, getAnalytics
        │   └── user.api.js           # loginUser, registerUser, logoutUser, getCurrentUser, getAllUserUrls
        ├── store/
        │   ├── store.js              # configureStore({ reducer: { auth: authReducer } })
        │   └── slice/
        │       └── authSlice.js      # user, isAuthenticated, login, logout
        ├── routing/
        │   ├── routeTree.js          # rootRoute + addChildren([homeRoute, authRoute, dashboardRoute, analyticsRoute])
        │   ├── home.route.js
        │   ├── auth.route.js
        │   ├── dashboard.route.js    # beforeLoad: checkAuth
        │   └── analytics.route.js    # beforeLoad: checkAuth
        ├── pages/
        │   ├── HomePage.jsx
        │   ├── AuthPage.jsx          # Toggles LoginForm / RegisterForm
        │   ├── DashboardPage.jsx     # UrlForm + UserUrlsTable
        │   └── AnalyticsPage.jsx     # Recharts time-series + device/referrer breakdown
        ├── components/
        │   ├── Navbar.jsx
        │   ├── UrlForm.jsx           # URL input + conditional custom slug + optional expiration
        │   ├── LoginForm.jsx
        │   ├── RegisterForm.jsx
        │   ├── UserUrlsTable.jsx     # useQuery (30s refetch), copy feedback, QR modal, pause/delete
        │   ├── QrCodeModal.jsx       # Downloadable PNG/SVG QR code
        │   └── ClickChart.jsx        # Recharts responsive chart
        └── utils/
            └── authHelper.js         # checkAuth using queryClient.ensureQueryData + store.dispatch
```

---

## REST API Contract

| Method | Endpoint | Auth Middleware | Request Body / Params | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | None | `200` `{ status, environment, mongo, timestamp }` | — |
| `POST` | `/api/auth/register` | Public + RateLimit | `{ name, email, password }` | `201` `{ user }` + sets `accessToken` cookie | `400`, `409` (email exists) |
| `POST` | `/api/auth/login` | Public + RateLimit | `{ email, password }` | `200` `{ user }` + sets `accessToken` cookie | `401` (`"Invalid credentials"`) |
| `POST` | `/api/auth/logout` | Public | None | `200` `{ message: "Logged out" }` + clears cookie | — |
| `GET` | `/api/auth/me` | `authMiddleware` | Cookie `accessToken` | `200` `{ user }` | `401` |
| `POST` | `/api/create` | `attachUser` + RateLimit | `{ url, slug?, expiresAt? }` | `201` `{ shortUrl, data }` (`slug` honored ONLY if `req.user` exists) | `400`, `409` (slug taken), `429` |
| `GET` | `/:shortUrl` | Public | Path param `shortUrl` | `302` Redirect to `full_url` (Redis LFU first -> MongoDB fallback) | `404` |
| `GET` | `/api/user/urls` | `authMiddleware` | Cookie `accessToken` | `200` `{ message: "success", urls: [...] }` | `401` |
| `PATCH` | `/api/urls/:id` | `authMiddleware` | `{ isActive?, expiresAt? }` | `200` `{ url }` (invalidates Redis key) | `401`, `403`, `404` |
| `DELETE` | `/api/urls/:id` | `authMiddleware` | Path param `id` | `200` `{ message: "Deleted" }` (invalidates Redis key) | `401`, `403`, `404` |
| `GET` | `/api/urls/:id/analytics` | `authMiddleware` | Path param `id` | `200` `{ totalClicks, dailyClicks, devices, referrers }` | `401`, `403`, `404` |

---

## Local Development Setup

1. Copy environment templates:
   - `backend/.env.example` -> `backend/.env`
   - `frontend/.env.example` -> `frontend/.env`
2. Start MongoDB 7 and Redis 7 (`allkeys-lfu`):
   ```bash
   docker compose up -d
   ```
3. Install & run backend:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
4. Run backend tests & lint:
   ```bash
   cd backend
   npm test
   npm run lint
   ```

---

## Private 15-Day Build & GitHub Commit Checklist (Dec 11 – Dec 25, 2026)

### Phase 1: Foundation & Modular Backend (Days 1–5)
- [x] **Day 1 (Dec 11)** — Monorepo scaffold, `docker-compose.yml` (MongoDB 7 + Redis 7 `allkeys-lfu`), Antigravity rules/workflows/skill/hook, Express + Zod `env.js` + MongoDB connection + `GET /health`
  - Commit: `chore(day-1): initialize monorepo, docker-compose, workspace config, and express healthcheck`
- [ ] **Day 2 (Dec 12)** — `ShortUrl` model (`short_url` B-Tree index), `generateNanoId`, `wrapAsync`, `AppError` (`11000 -> 409`), `shortUrl.dao.js`, `shortUrl.service.js`, `POST /api/create`, `GET /:shortUrl`, Supertest suite
  - Commit: `feat(day-2): implement ShortUrl model, layered DAO/service, create and redirect endpoints`
- [ ] **Day 3 (Dec 13)** — `User` model (bcrypt + Gravatar), `user.dao.js`, `jwt.js`, `cookie.config.js`, `/api/auth/register`, `/api/auth/login` (`"Invalid credentials"`), `/api/auth/logout`, `/api/auth/me`, auth integration tests
  - Commit: `feat(day-3): add stateless JWT cookie authentication endpoints and tests`
- [ ] **Day 4 (Dec 14)** — `auth.middleware.js` (strict) & `attachUser.js` (optional), authenticated custom slug creation (`409` on duplicate), `GET /api/user/urls`
  - Commit: `feat(day-4): add auth/attachUser middlewares, custom slugs, and user URLs endpoint`
- [ ] **Day 5 (Dec 15)** — Zod validation middleware (`shortUrl.validator.js`, `auth.validator.js`), `urlValidator.js` (block `javascript:`/`data:` and self-domain loops), `/security-audit` pass
  - Commit: `feat(day-5): add Zod request validation, URL protocol sanitization, and security audit fixes`

### Phase 2: Modern React Frontend (Days 6–8)
- [ ] **Day 6 (Dec 16)** — React + Vite + Tailwind scaffold, `axiosInstance.js` (`withCredentials: true`), `HomePage` + `UrlForm` (anonymous shortening + copy feedback)
  - Commit: `feat(day-6): scaffold React/Vite/Tailwind frontend with anonymous URL shortener`
- [ ] **Day 7 (Dec 17)** — Code-first TanStack Router (`routeTree.js`, `RootLayout`, `Navbar`), Redux Toolkit (`store.js`, `authSlice.js`), `AuthPage` (`LoginForm` / `RegisterForm`)
  - Commit: `feat(day-7): configure TanStack Router, Redux Toolkit auth state, and AuthPage`
- [ ] **Day 8 (Dec 18)** — `checkAuth` (`beforeLoad` + `ensureQueryData`), conditional custom slug in `UrlForm`, `UserUrlsTable` (`useQuery` 30s refetch + invalidation), `/verify-ui` pass
  - Commit: `feat(day-8): implement protected dashboard, live URL table sync, and E2E UI verification`

### Phase 3: World-Class Production Upgrades (Days 9–11)
- [ ] **Day 9 (Dec 19)** — Redis LFU cache-aside (`cache.service.js`, fail-open fallback) + Redis sliding-window `rateLimiter.js` (`429` with `Retry-After`)
  - Commit: `feat(day-9): add Redis LFU cache-aside redirects and sliding-window rate limiting`
- [ ] **Day 10 (Dec 20)** — `ClickEvent` model + async `analytics.service.js`, `GET /api/urls/:id/analytics`, `PATCH`/`DELETE /api/urls/:id` (with Redis invalidation & TTL), `QrCodeModal.jsx`, pause/delete/expiration UI controls
  - Commit: `feat(day-10): add click telemetry, link lifecycle controls, and downloadable QR codes`
- [ ] **Day 11 (Dec 21)** — `AnalyticsPage.jsx` (`/analytics/$urlId`) with Recharts time-series, device/browser cards, top referrers, responsive polish, `/verify-ui` pass
  - Commit: `feat(day-11): build AnalyticsPage with Recharts telemetry and responsive UI polish`

### Phase 4: QA, Benchmarking, CI/CD & Launch (Days 12–15)
- [ ] **Day 12 (Dec 22)** — Vitest + Supertest coverage >=80%, full `/browser` E2E regression, `backend/tests/load/benchmark.js` (`autocannon`)
  - Commit: `test(day-12): expand backend test coverage, E2E regression, and autocannon load script`
- [ ] **Day 13 (Dec 23)** — Run `autocannon` benchmarks (MongoDB-only vs Redis LFU cached), record p95/p99 latency & req/sec, final `/security-audit`
  - Commit: `perf(day-13): capture MongoDB vs Redis LFU autocannon benchmarks and security audit`
- [ ] **Day 14 (Dec 24)** — Multi-stage `backend/Dockerfile` & `frontend/Dockerfile` (Nginx SPA), full `.github/workflows/ci.yml`, `docker compose up --build` verification
  - Commit: `ci(day-14): add production Dockerfiles and full-stack GitHub Actions CI pipeline`
- [ ] **Day 15 (Dec 25)** — Deploy MongoDB Atlas + managed Redis + backend + frontend, finalize `README.md` benchmarks & live demo links, production `/browser` smoke test
  - Commit: `docs(day-15): finalize production deployment, README benchmarks, and smoke verification`

---

## Performance Benchmarks (To Be Captured on Day 13)

| Scenario (100 concurrent connections, 30s) | Requests/sec | Avg Latency (ms) | p95 Latency (ms) | p99 Latency (ms) |
| :--- | :--- | :--- | :--- | :--- |
| MongoDB-only redirect (cache disabled) | _Pending Day 13_ | _Pending Day 13_ | _Pending Day 13_ | _Pending Day 13_ |
| Redis LFU cached redirect | _Pending Day 13_ | _Pending Day 13_ | _Pending Day 13_ | _Pending Day 13_ |
