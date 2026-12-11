# 15-Day Build & Verification Checklist (Dec 11 – Dec 25, 2026)

Repository: `https://github.com/unknown404-practice/url-shortener-pro.git`

Each day is checked off only after its **Verification Gate** passes and its commit is pushed to `main`.

---

## Phase 1: Foundation & Modular Backend (Days 1–5)

- [x] **Day 1 (Dec 11) — Setup & Infra**
  - Deliverables: Monorepo scaffold (`backend/`, `frontend/`, `.agents/`, `.github/workflows/`), `docker-compose.yml` (MongoDB 7 + Redis 7 `allkeys-lfu`), Workspace Rules, Workflows (`/new-endpoint`, `/verify-ui`, `/security-audit`), `.agents/skills/redis-cache-patterns/SKILL.md`, post-edit lint hook, Express + Zod `env.js` + MongoDB connection + `GET /health`, `README.md`, `15_DAYS_CHECKLIST.md`
  - Verification Gate: `docker compose up -d` starts Redis (`allkeys-lfu`); `GET /health` returns `200 OK` with `mongo: "connected"`; `npm test` & `npm run lint` pass in `backend/`
  - Commit: `chore(day-1): initialize monorepo, docker-compose, workspace config, and express healthcheck`

- [ ] **Day 2 (Dec 12) — Core URL Shortener Endpoint**
  - Deliverables: `ShortUrl` model (`short_url` B-Tree index), `generateNanoId`, `wrapAsync`, `AppError` hierarchy (`11000 -> 409 ConflictError`), `shortUrl.dao.js`, `shortUrl.service.js`, `POST /api/create`, `GET /:shortUrl` (atomic `$inc: { clicks: 1 }`), Supertest suite
  - Verification Gate: `npm test` passes: link creation (`201`), `302` redirect, click increment, and `404` on unknown slug
  - Commit: `feat(day-2): implement ShortUrl model, layered DAO/service, create and redirect endpoints`

- [ ] **Day 3 (Dec 13) — Stateless JWT Cookie Authentication**
  - Deliverables: `User` model (bcrypt + Gravatar default), `user.dao.js`, `jwt.js`, `cookie.config.js`, `auth.service.js`, `auth.controller.js`, `POST /api/auth/register`, `POST /api/auth/login` (generic `"Invalid credentials"`), `POST /api/auth/logout`, `GET /api/auth/me`
  - Verification Gate: `npm test` confirms `httpOnly` cookie set on register/login, cleared on logout, and email enumeration blocked
  - Commit: `feat(day-3): add stateless JWT cookie authentication endpoints and tests`

- [ ] **Day 4 (Dec 14) — Auth Middleware, Custom Slugs & User URLs**
  - Deliverables: `auth.middleware.js` (strict) & `attachUser.js` (optional), authenticated custom slug creation (`409` on duplicate; ignored when unauthenticated), `GET /api/user/urls`
  - Verification Gate: `npm test` confirms authenticated custom slug succeeds, duplicate returns `409`, unauthenticated custom slug falls back to NanoID
  - Commit: `feat(day-4): add auth/attachUser middlewares, custom slugs, and user URLs endpoint`

- [ ] **Day 5 (Dec 15) — Zod Validation, URL Sanitization & Security Audit**
  - Deliverables: `validate.js`, `shortUrl.validator.js`, `auth.validator.js`, `urlValidator.js` (allow only `http:`/`https:`, block `javascript:`/`data:` and self-domain redirect loops), `/security-audit` pass
  - Verification Gate: `npm test` passes 100%; `/security-audit` checklist green
  - Commit: `feat(day-5): add Zod request validation, URL protocol sanitization, and security audit fixes`

---

## Phase 2: Modern React Frontend (Days 6–8)

- [ ] **Day 6 (Dec 16) — React + Vite + Tailwind & Anonymous Shortener**
  - Deliverables: `frontend/` scaffold, `axiosInstance.js` (`withCredentials: true`), `shortUrl.api.js`, `HomePage.jsx`, `UrlForm.jsx` (anonymous shortening + 2s copy feedback)
  - Verification Gate: User can shorten a URL on `/` and copy with visual feedback; zero CORS errors
  - Commit: `feat(day-6): scaffold React/Vite/Tailwind frontend with anonymous URL shortener`

- [ ] **Day 7 (Dec 17) — TanStack Router & Redux Toolkit Auth**
  - Deliverables: Code-first TanStack Router (`routeTree.js`, `RootLayout.jsx`, `Navbar.jsx`), Redux Toolkit (`store.js`, `authSlice.js`), `user.api.js`, `AuthPage.jsx` (`LoginForm.jsx` / `RegisterForm.jsx`)
  - Verification Gate: Registration, login, and logout update `Navbar` and Redux state without full page reloads
  - Commit: `feat(day-7): configure TanStack Router, Redux Toolkit auth state, and AuthPage`

- [ ] **Day 8 (Dec 18) — Protected Dashboard, Live Sync & E2E Verification**
  - Deliverables: `authHelper.js` (`beforeLoad` + `queryClient.ensureQueryData`), conditional custom slug input in `UrlForm.jsx`, `UserUrlsTable.jsx` (`useQuery` 30s refetch + `invalidateQueries(['userUrls'])`)
  - Verification Gate: Reloading `/dashboard` preserves session; deleting `accessToken` redirects to `/auth`; `/verify-ui` passes via `/browser`
  - Commit: `feat(day-8): implement protected dashboard, live URL table sync, and E2E UI verification`

---

## Phase 3: World-Class Production Upgrades (Days 9–11)

- [ ] **Day 9 (Dec 19) — Redis LFU Cache-Aside & Rate Limiting**
  - Deliverables: `redis.config.js`, `cache.service.js` (fail-open fallback, `EX 3600`), `rateLimiter.js` (sliding window on `/api/create` and `/api/auth/*`)
  - Verification Gate: Cache HIT serves redirect without hitting MongoDB; stopping Redis degrades gracefully to MongoDB; burst requests return `429` with `Retry-After`
  - Commit: `feat(day-9): add Redis LFU cache-aside redirects and sliding-window rate limiting`

- [ ] **Day 10 (Dec 20) — Click Telemetry, Lifecycle Controls & QR Codes**
  - Deliverables: `ClickEvent` model, `analytics.dao.js`, `analytics.service.js`, `GET /api/urls/:id/analytics`, `PATCH`/`DELETE /api/urls/:id` (Redis invalidation + `expiresAt` TTL), `QrCodeModal.jsx`, pause/delete/expiration controls in `UserUrlsTable.jsx`
  - Verification Gate: Deleting/pausing invalidates Redis and returns `404`; QR codes download cleanly
  - Commit: `feat(day-10): add click telemetry, link lifecycle controls, and downloadable QR codes`

- [ ] **Day 11 (Dec 21) — Analytics Dashboard & Responsive Polish**
  - Deliverables: `AnalyticsPage.jsx` (`/analytics/$urlId`), `ClickChart.jsx` (Recharts time-series + device/browser cards + top referrers), mobile responsive layout, loading skeletons, empty states
  - Verification Gate: Clicking a short link logs telemetry and updates charts; `/verify-ui` passes on mobile + desktop via `/browser`
  - Commit: `feat(day-11): build AnalyticsPage with Recharts telemetry and responsive UI polish`

---

## Phase 4: QA, Benchmarking, CI/CD & Launch (Days 12–15)

- [ ] **Day 12 (Dec 22) — Test Coverage, E2E Regression & Load Script**
  - Deliverables: Expanded Vitest + Supertest suite (>=80% coverage), full `/browser` E2E regression, `backend/tests/load/benchmark.js` (`autocannon`)
  - Verification Gate: All automated tests pass; zero console/network errors in `/browser`
  - Commit: `test(day-12): expand backend test coverage, E2E regression, and autocannon load script`

- [ ] **Day 13 (Dec 23) — Benchmarks & Final Security Audit**
  - Deliverables: `autocannon` benchmarks comparing MongoDB-only vs Redis LFU cached (`100` concurrent connections, `30s`), final `/security-audit`
  - Verification Gate: Real req/sec, avg, p95, p99 numbers recorded in `README.md`; zero open security issues
  - Commit: `perf(day-13): capture MongoDB vs Redis LFU autocannon benchmarks and security audit`

- [ ] **Day 14 (Dec 24) — Dockerfiles & Full-Stack CI/CD**
  - Deliverables: Multi-stage `backend/Dockerfile`, `frontend/Dockerfile` (Nginx SPA `try_files`), full `.github/workflows/ci.yml` (lint + backend tests + frontend build)
  - Verification Gate: `docker compose up --build` runs full stack cleanly; GitHub Actions CI passes green
  - Commit: `ci(day-14): add production Dockerfiles and full-stack GitHub Actions CI pipeline`

- [ ] **Day 15 (Dec 25) — Production Deployment & Launch**
  - Deliverables: MongoDB Atlas, managed Redis, backend & frontend deployed, final `README.md` with architecture diagrams, benchmarks & live demo link
  - Verification Gate: Live production app passes end-to-end `/browser` smoke test (register -> custom slug -> QR -> redirect -> analytics)
  - Commit: `docs(day-15): finalize production deployment, README benchmarks, and smoke verification`
