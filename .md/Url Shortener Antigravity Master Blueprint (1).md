# Production-Ready MERN URL Shortener — Antigravity 2.0 Master Blueprint & 15-Day Playbook

> **How to use this document with Google Antigravity 2.0:** Drop this file into your project root as `PROJECT_BLUEPRINT.md`, open the folder in **Google Antigravity 2.0**, and paste the **Master Kickoff Prompt** from Section 1. Antigravity will read the entire specification, scaffold the repository, configure its own Workspace Rules and Workflows, and execute the 15-day plan day by day with parallel agents.

---

## 1. Master Kickoff Prompt (Paste Directly Into Antigravity 2.0)

```text
Read PROJECT_BLUEPRINT.md completely before writing any code.

You are orchestrating a 15-day build of a production-grade MERN URL Shortener based on the Sheryians Coding School architecture, upgraded with real Redis LFU caching, rate limiting, rich analytics, automated tests, load benchmarks, and Docker/CI-CD.

Your immediate Day 1 tasks:
1. Generate an Implementation Plan Artifact covering the full repository scaffold, environment variables, and Day 1–2 deliverables. Wait for my approval on the artifact before creating files.
2. Once approved, scaffold the monorepo directory structure defined in Section 4, create docker-compose.yml (MongoDB + Redis with allkeys-lfu), and set up our Workspace Rules, Workflows (/new-endpoint, /verify-ui, /security-audit), and custom skill (.agents/skills/redis-cache-patterns/SKILL.md) from Section 3.
3. Strictly enforce the Backend Layering Rule (Routes -> Middleware -> Controllers with wrapAsync -> Services -> DAO -> Models) and Frontend Stack Rule (React + Vite + Tailwind + TanStack Router code-first + TanStack Query + Redux Toolkit + Axios withCredentials).
4. Never skip verification: run unit/integration tests after backend changes and use /browser after frontend milestones.
```

---

## 2. Project Context & Deep Architectural Analysis

This project implements and extends [**Build a Production-Ready MERN Stack Project | URL Shortener**](https://www.youtube.com/watch?v=ENmBjeLImt4) (Sheryians Coding School, ~7h 8m, reference repo: [Anurag-Sarkar/URL_SHORTNER](https://github.com/Anurag-Sarkar/URL_SHORTNER)).

### Core Engineering Philosophy
1. **Strict Separation of Concerns (Backend)**: Instead of putting database calls inside Express routes, every feature flows through **Routes → Middleware → Controllers → Services → DAO → Models**. Swapping MongoDB for PostgreSQL later only touches `dao/`. Swapping `nanoid` for an atomic counter or Base62 encoder only touches `utils/generateNanoId.js`.
2. **Zero Boilerplate Error Handling**: Every async controller is wrapped in `wrapAsync` (`tryCatchWrapper`) and throws custom `AppError` subclasses (`ConflictError`, `NotFoundError`, `UnauthorizedError`, `BadRequestError`). A single global Express error handler formats consistent JSON responses (including mapping MongoDB duplicate key error code `11000` to HTTP `409 Conflict`).
3. **Stateless JWT Authentication via HTTP-Only Cookies**: Rather than storing JWTs in `localStorage` (vulnerable to XSS) or using stateful server sessions (which break across horizontally scaled instances without sticky sessions), JWTs containing `{ id: user._id }` are stored in `httpOnly` cookies with `SameSite` and `Secure` flags. Login failures always return a generic `"Invalid credentials"` error to prevent email enumeration attacks.
4. **Modern React State Split**:
   - **TanStack Router (Code-First)**: Explicit `routeTree` (`rootRoute` → `homeRoute`, `authRoute`, `dashboardRoute`) with router context passing `{ queryClient, store }` into route guards (`beforeLoad`).
   - **TanStack Query**: Owns all server state (`useQuery` with 30s background refetch, `queryClient.invalidateQueries(['userUrls'])` on mutations, and `queryClient.ensureQueryData` inside `beforeLoad` for persistent auth outside React components).
   - **Redux Toolkit**: Owns global client auth state (`user`, `isAuthenticated`), keeping components decoupled from prop-drilling.
5. **Read-Heavy System Design (Implemented, Not Just Discussed)**: A URL shortener handles overwhelmingly more reads (redirects) than writes (creations). Days 9–15 implement the exact scalability patterns discussed in the final chapter of the video: **B-Tree indexing** on `short_url`, **Redis `allkeys-lfu` cache-aside**, **sliding-window rate limiting**, **rich click telemetry**, and **load benchmarks** proving p95 latency gains.

---

## 3. Antigravity 2.0 Configuration Package

Configure these inside Antigravity 2.0 (**Settings → Customizations**) or directly in the workspace so all parallel agents stay consistent.

### 3.1 Workspace Rules (Permanent Agent Guardrails)

```markdown
# Workspace Rules — Production MERN URL Shortener

## Architecture & Layering
- Backend MUST follow: Routes -> Middleware -> Controllers -> Services -> DAO -> Models.
- NEVER import Mongoose models inside routes, controllers, or services. All DB operations MUST live in `backend/src/dao/`.
- Services MUST NOT accept or touch Express `req` or `res` objects.
- Wrap every async Express controller in `wrapAsync` (`utils/wrapAsync.js`). Never write repetitive try/catch blocks inside controllers.
- Abstract ID generation inside `utils/generateNanoId.js` (default length 7).

## Security & Error Handling
- Throw typed `AppError` subclasses (`BadRequestError`, `UnauthorizedError`, `ForbiddenError`, `NotFoundError`, `ConflictError`).
- Map MongoDB duplicate key error (`error.code === 11000`) to `ConflictError` (HTTP 409).
- Login failures (missing user OR wrong password) MUST return the exact generic message: "Invalid credentials" (HTTP 401).
- Store JWT in an `httpOnly` cookie named `accessToken`. Configure Express CORS with explicit `origin` (never `*` with credentials) and `credentials: true`.
- Enforce custom slug creation on the backend by checking `req.user` (never trust client UI hiding alone).
- Validate all incoming URLs: allow ONLY `http:` and `https:` protocols and block self-referential redirect loops.

## Frontend Conventions
- Use React + Vite + Tailwind CSS.
- Use a single Axios instance (`frontend/src/api/axiosInstance.js`) with `withCredentials: true` and centralized response error normalization.
- Use TanStack Router in **code-first** mode (`routing/routeTree.js`), NOT file-based routing.
- Use `<Link>` from `@tanstack/react-router` (never raw `<a>` tags for internal routes).
- Use TanStack Query for all server data. Invalidate `['userUrls']` immediately after creating, updating, or deleting a URL.
- Use Redux Toolkit (`store/slice/authSlice.js`) strictly for global auth state (`user`, `isAuthenticated`).
- Implement persistent auth in `beforeLoad` via `queryClient.ensureQueryData({ queryKey: ['currentUser'], queryFn: getCurrentUser })`.

## Verification Discipline
- After creating or modifying any backend module, run `npm test` in `backend/`.
- After completing any frontend milestone, run `/verify-ui` using `/browser` to verify zero console errors, valid cookie persistence, and working redirects.
```

### 3.2 Workspace Workflows (Slash Commands)

Save these three Markdown workflows in Antigravity Customizations → Workflows:

#### Workflow 1: `/new-endpoint`
```markdown
# /new-endpoint
Create a new backend API endpoint following strict layered architecture.

## Steps
1. Define Zod request validation schema in `backend/src/validators/`.
2. Add Mongoose query methods in `backend/src/dao/`.
3. Implement pure business logic (no `req`/`res`) in `backend/src/services/`.
4. Create `wrapAsync`-wrapped controller in `backend/src/controllers/`.
5. Register route + middleware in `backend/src/routes/` and mount in `backend/src/app.js`.
6. Write Vitest + Supertest integration tests (happy path + validation error + auth/conflict edge cases) in `backend/tests/`.
7. Run `npm test` in `backend/` and fix any failures before finishing.
```

#### Workflow 2: `/verify-ui`
```markdown
# /verify-ui
Run live end-to-end UI verification using Antigravity's /browser tool.

## Steps
1. Ensure backend (port 3000) and frontend (port 5173) dev servers are running.
2. Invoke `/browser` to open `http://localhost:5173`.
3. Test anonymous URL shortening: submit `https://example.com`, verify short URL renders, copy button works, and visiting the short URL redirects cleanly.
4. Navigate to `/auth`, register a test user, verify redirect to `/dashboard` and `accessToken` cookie presence.
5. Reload `/dashboard` to confirm persistent authentication via `beforeLoad` + `ensureQueryData`.
6. Create a custom slug URL, confirm it appears immediately at the top of the table without a page reload, attempt to create the same custom slug again, and verify the `409` duplicate error UI displays.
7. Visit the created short URL, return to `/dashboard`, and confirm the click count incremented.
8. Inspect browser console and network tab; report zero unhandled errors or failed requests.
```

#### Workflow 3: `/security-audit`
```markdown
# /security-audit
Audit the codebase for production security vulnerabilities.

## Steps
1. Verify JWT secret and DB URIs are loaded via Zod-validated `env.js` with no hardcoded secrets.
2. Verify `accessToken` cookie sets `httpOnly: true`, `sameSite`, `secure` (in production), and `maxAge`.
3. Confirm Express `cors()` uses an explicit origin whitelist with `credentials: true`.
4. Confirm login endpoint never leaks whether an email exists.
5. Confirm `POST /api/create` rejects `javascript:`, `data:`, and self-domain redirect loops.
6. Confirm Redis rate limiter is active on `/api/create` and `/api/auth/*` and returns `429 Too Many Requests` with `Retry-After`.
7. Report findings as a checklist with file/line references and fix any gaps.
```

### 3.3 Custom Project Skill (`.agents/skills/redis-cache-patterns/SKILL.md`)

```markdown
---
name: redis-cache-patterns
description: Implements cache-aside Redis LFU lookup, TTL management, cache invalidation, and graceful fallback to MongoDB for the URL shortener backend. Use when working on redirect performance, caching, or rate limiting.
---
# Redis Cache-Aside Rules
1. Key namespace: `shorturl:<slug>` stores JSON `{ full_url, id, expiresAt, isActive }`.
2. Read path (`GET /:shortUrl`): Check Redis first. On HIT, increment click count asynchronously (non-blocking) and issue `302` redirect immediately. On MISS, query `shortUrl.dao.js`, hydrate Redis with `EX 3600` (or remaining TTL if expiring sooner), and redirect.
3. Write/Update/Delete path: On slug edit, pause, or delete, immediately call `redis.del('shorturl:' + slug)`.
4. Graceful degradation: Wrap all Redis commands in a fail-open helper. If Redis is unreachable, log a warning and fall back directly to MongoDB without failing user redirects.
```

### 3.4 Post-Edit JSON Hook (Automated Quality Gate)

Configure in Antigravity 2.0 Hooks settings so linting runs automatically after agent edits:

```json
{
  "hooks": {
    "postToolUse": [
      {
        "matcher": "write_file|edit_file",
        "command": "npm run lint --if-present",
        "blocking": false
      }
    ]
  }
}
```

---

## 4. Complete Repository Structure

```text
url-shortener-pro/
├── PROJECT_BLUEPRINT.md
├── README.md
├── docker-compose.yml                # MongoDB 7 + Redis 7 (maxmemory-policy allkeys-lfu)
├── .github/
│   └── workflows/
│       └── ci.yml                    # Lint + Vitest + Frontend build on every push/PR
├── .agents/
│   └── skills/
│       └── redis-cache-patterns/
│           └── SKILL.md
├── backend/
│   ├── Dockerfile                    # Multi-stage Node 20 Alpine production build
│   ├── package.json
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

## 5. Exact Data Models & Indexing Strategy

### 5.1 `User` Collection (`user.model.js`)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `name` | `String` | `required: true`, `trim: true` |
| `email` | `String` | `required: true`, `unique: true`, `lowercase: true`, indexed |
| `password` | `String` | `required: true`, `select: false` (bcrypt hash, salt rounds = 10) |
| `avatar` | `String` | Default function generating Gravatar MD5 URL from `this.email` (`?d=mp`) |
| `timestamps` | `Date` | `createdAt`, `updatedAt` |

### 5.2 `ShortUrl` Collection (`shortUrl.model.js`)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `full_url` | `String` | `required: true` (validated `http://` or `https://`) |
| `short_url` | `String` | `required: true`, `unique: true`, **`index: true`** (B-Tree index for O(log n) lookups) |
| `clicks` | `Number` | `required: true`, `default: 0` |
| `user` | `ObjectId` | `ref: "User"`, optional (null for anonymous links), indexed for fast dashboard queries |
| `isActive` | `Boolean` | `default: true` (allows users to pause/resume a link without deleting it) |
| `expiresAt` | `Date` | Optional; add MongoDB TTL index `{ expiresAt: 1 }, { expireAfterSeconds: 0 }` |
| `timestamps` | `Date` | `createdAt`, `updatedAt` |

### 5.3 `ClickEvent` Collection (`clickEvent.model.js` — World-Class Upgrade)
| Field | Type | Constraints / Notes |
| :--- | :--- | :--- |
| `urlId` | `ObjectId` | `ref: "ShortUrl"`, `required: true`, indexed |
| `timestamp` | `Date` | `default: Date.now`, compound index `{ urlId: 1, timestamp: -1 }` |
| `referrer` | `String` | Defaults to `"Direct"` |
| `device` | `String` | Parsed from `user-agent` (`Desktop`, `Mobile`, `Tablet`) |
| `browser` | `String` | Parsed browser family |
| `os` | `String` | Parsed OS family |

---

## 6. Complete REST API Contract

Share this exact contract between parallel Backend and Frontend agents so there is zero integration drift.

| Method | Endpoint | Auth Middleware | Request Body / Params | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public + RateLimit | `{ name, email, password }` | `201` `{ user }` + sets `accessToken` cookie | `400`, `409` (email exists) |
| `POST` | `/api/auth/login` | Public + RateLimit | `{ email, password }` | `200` `{ user }` + sets `accessToken` cookie | `401` (`"Invalid credentials"`) |
| `POST` | `/api/auth/logout` | Public | None | `200` `{ message: "Logged out" }` + clears cookie | — |
| `GET` | `/api/auth/me` | `authMiddleware` | Cookie `accessToken` | `200` `{ user }` | `401` |
| `POST` | `/api/create` | `attachUser` + RateLimit | `{ url, slug?, expiresAt? }` | `201` `{ shortUrl, data }` (`slug` honored ONLY if `req.user` exists) | `400` (bad URL), `409` (slug taken), `429` |
| `GET` | `/:shortUrl` | Public | Path param `shortUrl` | `302` Redirect to `full_url` (Redis LFU first → MongoDB fallback) | `404` (not found / paused / expired) |
| `GET` | `/api/user/urls` | `authMiddleware` | Cookie `accessToken` | `200` `{ message: "success", urls: [...] }` (sorted newest first) | `401` |
| `PATCH` | `/api/urls/:id` | `authMiddleware` | `{ isActive?, expiresAt? }` | `200` `{ url }` (invalidates Redis key) | `401`, `403`, `404` |
| `DELETE` | `/api/urls/:id` | `authMiddleware` | Path param `id` | `200` `{ message: "Deleted" }` (invalidates Redis key) | `401`, `403`, `404` |
| `GET` | `/api/urls/:id/analytics` | `authMiddleware` | Path param `id` | `200` `{ totalClicks, dailyClicks, devices, referrers }` | `401`, `403`, `404` |

### Critical Cookie & CORS Pairing (Video Debugging Lesson)
Both of these MUST match or browsers will silently drop the `accessToken` cookie:
- **Express (`app.js`)**: `cors({ origin: env.FRONTEND_URL, credentials: true })` (never `*`).
- **Axios (`axiosInstance.js`)**: `axios.create({ baseURL: import.meta.env.VITE_API_URL, withCredentials: true })`.

---

## 7. Frontend Architecture Spec (TanStack + Redux)

1. **Bootstrap (`main.jsx`)**:
   - Instantiate `queryClient = new QueryClient()`.
   - Instantiate `router = createRouter({ routeTree, context: { queryClient, store } })`.
   - Wrap app in `<Provider store={store}>` → `<QueryClientProvider client={queryClient}>` → `<RouterProvider router={router} />`.
2. **Code-First Routing (`routing/routeTree.js`)**:
   - `rootRoute`: `createRootRoute({ component: RootLayout })`, where `RootLayout` renders `<Navbar />` + `<Outlet />`.
   - `homeRoute` (`/`): Public URL shortener (`HomePage`).
   - `authRoute` (`/auth`): Login/Register switcher (`AuthPage`).
   - `dashboardRoute` (`/dashboard`): Protected by `beforeLoad: checkAuth` (`DashboardPage`).
   - `analyticsRoute` (`/analytics/$urlId`): Protected by `beforeLoad: checkAuth` (`AnalyticsPage`).
3. **Persistent Authentication (`utils/authHelper.js`)**:
   - Inside `checkAuth({ context })`:
     1. Extract `{ queryClient, store }` from `context`.
     2. Call `const user = await queryClient.ensureQueryData({ queryKey: ['currentUser'], queryFn: getCurrentUser })`.
     3. If `!user`, return `redirect({ to: '/auth' })`.
     4. Dispatch `store.dispatch(login(user))` and verify `store.getState().auth.isAuthenticated`.
     5. Wrap in `try/catch` and return `redirect({ to: '/auth' })` on 401/network failure.
4. **Live Dashboard Sync (`UrlForm.jsx` + `UserUrlsTable.jsx`)**:
   - `UserUrlsTable` calls `useQuery({ queryKey: ['userUrls'], queryFn: getAllUserUrls, refetchInterval: 30000 })`.
   - `UrlForm` calls `queryClient.invalidateQueries({ queryKey: ['userUrls'] })` immediately after `createShortUrl` resolves so new links appear at the top of the table with zero page reload.

---

## 8. Complete 15-Day Step-by-Step Execution Guide (Dec 11 – Dec 25, 2026)

Run each day by giving Antigravity 2.0 the daily objective, reviewing its **Implementation Plan Artifact**, and passing the Verification Gate before moving on.

### Phase 1: Foundation & Modular Backend (Days 1–5)

| Day | Date | Agent Focus | Step-by-Step Tasks | Verification Gate (Definition of Done) |
| :--- | :--- | :--- | :--- | :--- |
| **Day 1** | Dec 11 | Setup & Infra Agent | Initialize monorepo; create `docker-compose.yml` (MongoDB 7 + Redis 7 with `--maxmemory 256mb --maxmemory-policy allkeys-lfu`); add Antigravity Workspace Rules, Workflows, JSON Hook, and `.agents/skills/redis-cache-patterns/SKILL.md`; bootstrap Express + Zod `env.js` + MongoDB connection. | `docker compose up -d` starts Mongo + Redis cleanly; `GET /health` returns `200 OK`. |
| **Day 2** | Dec 12 | Backend Agent | Run `/new-endpoint` to build `ShortUrl` model (with `short_url` B-Tree index), `generateNanoId`, `wrapAsync`, `AppError` hierarchy (`ConflictError` on `11000`), `shortUrl.dao.js`, `shortUrl.service.js`, `POST /api/create`, and `GET /:shortUrl` (with atomic `$inc: { clicks: 1 }`). | Supertest verifies link creation, `302` redirect, click increment, and `404` on unknown slug. |
| **Day 3** | Dec 13 | Backend Agent | Run `/new-endpoint` for Authentication: `User` model (bcrypt hashing + Gravatar avatar default), `user.dao.js`, `jwt.js` (`signToken`/`verifyToken`), `cookie.config.js`, and `/api/auth/register`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`. Enforce generic `"Invalid credentials"` on login failure. | Integration tests confirm `httpOnly` cookie set on register/login, cleared on logout, and email enumeration blocked. |
| **Day 4** | Dec 14 | Backend Agent | Implement `auth.middleware.js` (strict) and `attachUser.js` (optional). Upgrade `POST /api/create` so `slug` is only honored when `req.user` is present, checking duplicates via `getCustomSlug` and throwing `409 ConflictError`. Build `GET /api/user/urls` returning only the logged-in user's links. | Authenticated custom slug succeeds; duplicate returns `409`; unauthenticated custom slug request ignores `slug` and generates random NanoID. |
| **Day 5** | Dec 15 | Backend Agent | Add Zod validation middleware (`shortUrl.validator.js`, `auth.validator.js`) and `urlValidator.js` (allow only `http:`/`https:`, block `javascript:` and self-domain loops). Run `/security-audit` and fix all findings. | `npm test` passes 100%; `/security-audit` checklist is green. |

### Phase 2: Modern React Frontend (Days 6–8)

| Day | Date | Agent Focus | Step-by-Step Tasks | Verification Gate (Definition of Done) |
| :--- | :--- | :--- | :--- | :--- |
| **Day 6** | Dec 16 | Frontend Agent | Scaffold React + Vite + Tailwind CSS; configure `axiosInstance.js` (`withCredentials: true`) and Express CORS (`origin: http://localhost:5173, credentials: true`); build `HomePage` + `UrlForm` (anonymous shortening + copy-to-clipboard with 2-second green feedback). | User can shorten a URL on `/` and copy it with visual feedback; zero CORS errors. |
| **Day 7** | Dec 17 | Frontend Agent | Set up **TanStack Router** (code-first `routeTree.js`, `RootLayout` + `Navbar`) and **Redux Toolkit** (`store.js`, `authSlice.js`). Build `AuthPage` toggling `LoginForm` and `RegisterForm`, dispatching `login(user)` and navigating to `/dashboard`. | Registration, login, and logout update Navbar and Redux state without full page reloads. |
| **Day 8** | Dec 18 | Frontend + QA Agent | Implement `checkAuth` (`beforeLoad` + `queryClient.ensureQueryData`) on `/dashboard`. Add conditional custom slug input in `UrlForm` (visible when `isAuthenticated`). Build `UserUrlsTable` using `useQuery` (30s refetch, newest first) and `queryClient.invalidateQueries(['userUrls'])` on submit. Run `/verify-ui`. | Reloading `/dashboard` preserves session; deleting `accessToken` cookie redirects to `/auth`; `/verify-ui` passes via `/browser`. |

### Phase 3: World-Class Production Upgrades (Days 9–11)

| Day | Date | Agent Focus | Step-by-Step Tasks | Verification Gate (Definition of Done) |
| :--- | :--- | :--- | :--- | :--- |
| **Day 9** | Dec 19 | Backend Agent | Implement **Redis LFU Cache-Aside** (`cache.service.js`) using the `redis-cache-patterns` skill: `GET /:shortUrl` checks Redis first (Priority 1) and falls back to MongoDB (Priority 2), hydrating Redis with TTL. Add Redis sliding-window `rateLimiter.js` on `/api/create` and `/api/auth/*`. | Cache HIT serves redirect without hitting MongoDB; stopping Redis degrades gracefully to MongoDB; burst requests return `429`. |
| **Day 10** | Dec 20 | Backend + Frontend (Parallel) | **Backend Agent**: Add `ClickEvent` model + `analytics.service.js` (non-blocking async click logging parsing referrer/device/browser/OS), `GET /api/urls/:id/analytics`, and `PATCH`/`DELETE /api/urls/:id` (with Redis invalidation + link expiration TTL). **Frontend Agent**: Build `QrCodeModal.jsx` and pause/delete/expiration controls in `UserUrlsTable.jsx`. | Deleting or pausing a link immediately invalidates Redis and returns `404`; QR codes download cleanly. |
| **Day 11** | Dec 21 | Frontend Agent | Build `AnalyticsPage.jsx` (`/analytics/$urlId`) with Recharts time-series click charts, device/browser breakdown cards, and top referrers table. Polish responsive mobile layout, loading skeletons, and empty states. Run `/verify-ui`. | Clicking any link logs telemetry and updates charts on `/analytics/$urlId`; `/browser` confirms clean mobile + desktop UI. |

### Phase 4: QA, Benchmarking, CI/CD & Launch (Days 12–15)

| Day | Date | Agent Focus | Step-by-Step Tasks | Verification Gate (Definition of Done) |
| :--- | :--- | :--- | :--- | :--- |
| **Day 12** | Dec 22 | 3 Parallel Agents | **Agent A (Backend QA)**: Expand Vitest + Supertest suite to ≥80% coverage across DAOs, services, auth, cache, and rate limits. **Agent B (Frontend QA)**: Run full `/browser` E2E regression across every route, error state, and viewport. **Agent C (Perf)**: Build `backend/tests/load/benchmark.js` using `autocannon`. | All automated tests pass; zero console/network errors in `/browser`. |
| **Day 13** | Dec 23 | Perf + Security Agent | Run `autocannon` load tests against `GET /:shortUrl` comparing **MongoDB-only (cache disabled)** vs. **Redis LFU cached** (e.g., 100 concurrent connections for 30s). Record actual req/sec, average latency, and p95/p99 latency. Run final `/security-audit`. | Real benchmark numbers captured for README; zero open security issues. |
| **Day 14** | Dec 24 | DevOps Agent | Create multi-stage `backend/Dockerfile` and `frontend/Dockerfile` (Nginx SPA config with `try_files`). Add `.github/workflows/ci.yml` running lint, backend tests, and frontend production build on every push/PR. Verify full stack locally via Docker Compose. | `docker compose up --build` runs full production stack cleanly; GitHub Actions CI passes green. |
| **Day 15** | Dec 25 | Docs & Launch Agent | Deploy MongoDB Atlas, managed Redis (e.g., Upstash/Redis Cloud), backend service, and frontend. Write an engineering-grade `README.md` with architecture diagrams, API docs, Redis vs. MongoDB benchmark table, security decisions, and live demo link. Run `/browser` smoke test on production URLs. | Live production app passes end-to-end smoke test (register → custom slug → QR → redirect → analytics). |

---

## 9. Multi-Agent Coordination Rules (Avoid Conflicts)

- **Always approve the Plan Artifact first**: Before Antigravity edits files on any day, inspect its Implementation Plan Artifact and verify it respects the `Routes → Controllers → Services → DAO` boundary.
- **Keep parallel agents in separate directories**: On Days 10 and 12 when running agents asynchronously in parallel, assign one strictly to `backend/` and another strictly to `frontend/` using Section 6 as their shared API contract.
- **Verify real behavior, never just static diffs**: Every backend feature ends with `npm test`, and every frontend milestone ends with `/verify-ui` using `/browser`.
