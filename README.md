# URL Shortener Pro

A scalable, production-grade URL Shortener built with the MERN stack, featuring strict backend layering, stateless JWT authentication via `httpOnly` cookies, Redis `allkeys-lfu` cache-aside redirects, sliding-window rate limiting, click telemetry with Recharts, downloadable QR codes, automated Vitest/Supertest tests, `autocannon` benchmarks, and Docker + GitHub Actions CI/CD.

---

## Architecture Overview

- **Backend Layering**: `Routes -> Middleware -> Controllers (wrapAsync) -> Services -> DAO -> Models`
- **Database & Cache**: MongoDB 7 (B-Tree index on `short_url` and TTL index on `expiresAt`) + Redis 7 (`maxmemory 256mb`, `allkeys-lfu` eviction policy, fail-open fallback)
- **Authentication**: Stateless JWT stored in `httpOnly` cookie (`accessToken`), paired with explicit CORS `credentials: true` and Axios `withCredentials: true`
- **Frontend Stack**: React + Vite + Tailwind CSS, code-first TanStack Router (`beforeLoad` persistent auth via `ensureQueryData`), TanStack Query (30s background refetch + cache invalidation), and Redux Toolkit (global auth state)

---

## Project Structure

```text
url-shortener-pro/
├── README.md
├── .gitignore
├── docker-compose.yml                # MongoDB 7 + Redis 7 (maxmemory-policy allkeys-lfu)
├── .github/
│   └── workflows/
│       └── ci.yml                    # Lint + Vitest + Frontend build on every push/PR
├── .agents/
│   ├── hooks.json                    # Post-edit JSON lint hook
│   ├── rules/
│   │   └── workspace-rules.md        # Architecture & security guardrails
│   ├── workflows/
│   │   ├── new-endpoint.md           # /new-endpoint workflow
│   │   ├── verify-ui.md              # /verify-ui workflow
│   │   └── security-audit.md         # /security-audit workflow
│   └── skills/
│       └── redis-cache-patterns/
│           └── SKILL.md              # Redis LFU cache-aside & fail-open skill
├── .md/                              # Internal planning docs & build checklist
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

## REST API Reference

| Method | Endpoint | Auth Middleware | Request Body / Params | Success Response | Error Codes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | None | `200` `{ status, environment, mongo, timestamp }` | — |
| `POST` | `/api/auth/register` | Public + RateLimit | `{ name, email, password }` | `201` `{ user }` + sets `accessToken` cookie | `400`, `409` |
| `POST` | `/api/auth/login` | Public + RateLimit | `{ email, password }` | `200` `{ user }` + sets `accessToken` cookie | `401` |
| `POST` | `/api/auth/logout` | Public | None | `200` `{ message: "Logged out" }` + clears cookie | — |
| `GET` | `/api/auth/me` | `authMiddleware` | Cookie `accessToken` | `200` `{ user }` | `401` |
| `POST` | `/api/create` | `attachUser` + RateLimit | `{ url, slug?, expiresAt? }` | `201` `{ shortUrl, data }` | `400`, `409`, `429` |
| `GET` | `/:shortUrl` | Public | Path param `shortUrl` | `302` Redirect to `full_url` | `404` |
| `GET` | `/api/user/urls` | `authMiddleware` | Cookie `accessToken` | `200` `{ message: "success", urls: [...] }` | `401` |
| `PATCH` | `/api/urls/:id` | `authMiddleware` | `{ isActive?, expiresAt? }` | `200` `{ url }` | `401`, `403`, `404` |
| `DELETE` | `/api/urls/:id` | `authMiddleware` | Path param `id` | `200` `{ message: "Deleted" }` | `401`, `403`, `404` |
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
3. Install and run the backend:
   ```bash
   cd backend
   npm install
   npm run dev
   ```
4. Run tests and linting:
   ```bash
   cd backend
   npm test
   npm run lint
   ```

---

## Performance Benchmarks

| Scenario (100 concurrent connections, 30s) | Requests/sec | Avg Latency (ms) | p95 Latency (ms) | p99 Latency (ms) |
| :--- | :--- | :--- | :--- | :--- |
| MongoDB-only redirect (cache disabled) | _Pending_ | _Pending_ | _Pending_ | _Pending_ |
| Redis LFU cached redirect | _Pending_ | _Pending_ | _Pending_ | _Pending_ |
