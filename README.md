<div align="center">
  <img src="frontend/public/brand/snapedge-logo.png" alt="SnapEdge Logo" width="120" />
  <h1>SnapEdge — URL Shortener Pro</h1>
  <p>
    A containerized MERN URL shortener with Redis <code>allkeys-lfu</code> cache-aside redirects,
    sliding-window rate limiting, stateless JWT <code>httpOnly</code> cookies, polled click telemetry,
    downloadable QR codes, and non-root, read-only Docker containers (multi-stage Nginx build for the frontend).
  </p>

  <p>
    <img src="https://img.shields.io/badge/Node.js-20_LTS-339933?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 20" />
    <img src="https://img.shields.io/badge/React-Vite-646CFF?style=flat-square&logo=vite&logoColor=white" alt="React + Vite" />
    <img src="https://img.shields.io/badge/MongoDB-7-47A248?style=flat-square&logo=mongodb&logoColor=white" alt="MongoDB 7" />
    <img src="https://img.shields.io/badge/Redis-7_LFU-DC382D?style=flat-square&logo=redis&logoColor=white" alt="Redis 7 LFU" />
    <img src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white" alt="Docker Compose" />
    <img src="https://img.shields.io/badge/Backend-Render-46E3B7?style=flat-square&logo=render&logoColor=black" alt="Render" />
    <img src="https://img.shields.io/badge/Frontend-Vercel-000000?style=flat-square&logo=vercel&logoColor=white" alt="Vercel" />
    <img src="https://img.shields.io/badge/License-MIT-blue?style=flat-square" alt="MIT License" />
  </p>

  <table>
    <thead>
      <tr>
        <th align="left">Service</th>
        <th align="left">Platform</th>
        <th align="left">Live Endpoint</th>
        <th align="left">Status</th>
      </tr>
    </thead>
    <tbody>
      <tr>
        <td><strong>Frontend Web App</strong></td>
        <td>Vercel (Vite SPA)</td>
        <td><a href="https://snapedge-rho.vercel.app">https://snapedge-rho.vercel.app</a></td>
        <td><img src="https://img.shields.io/badge/Live-Online-22c55e?style=flat-square" alt="Live" /></td>
      </tr>
      <tr>
        <td><strong>Backend API &amp; Redirects</strong></td>
        <td>Render (Node.js 20)</td>
        <td><a href="https://snapedge-backend.onrender.com/health">https://snapedge-backend.onrender.com</a></td>
        <td><img src="https://img.shields.io/badge/Health-OK-22c55e?style=flat-square" alt="Healthy" /></td>
      </tr>
    </tbody>
  </table>
</div>

---

## System Interface

<div align="center">
  <img src="docs/system-interface.png" alt="SnapEdge System Interface" width="100%" />
  <p><em>SnapEdge web interface: link shortening, custom aliases, QR code export, and click analytics.</em></p>
</div>

---

## Key Capabilities

- **Layered Backend**: `Routes -> Middleware -> Controllers (wrapAsync) -> Services -> DAO -> Models` with typed `AppError` handling (`11000 -> 409 Conflict`, `URIError -> 400`).
- **Redis `allkeys-lfu` Cache-Aside**: Caches active redirect targets in Redis with TTL clamped to `expiresAt` and fail-open fallback to MongoDB when Redis is unreachable.
- **Sliding-Window Rate Limiting**: Redis `ZSET` rate limiters on `POST /api/create` (`30` req/min) and `POST /api/auth/register` / `POST /api/auth/login` (`20` req/15min), returning `429` with `Retry-After` and `X-RateLimit-*` headers.
- **Security Controls**: Stateless JWT (`HS256`) in `httpOnly` cookies, explicit CORS allowlist, `Origin`/`Referer`/`Sec-Fetch-Site` CSRF guard, dummy-hash login timing equalization, `http:`/`https:` protocol enforcement, and self-redirect loop blocking (including loopback host aliases when `APP_URL` is local) on both creation and redirect.
- **Click Telemetry & Lifecycle Controls**: Recharts daily click trends (polled every `10s`), Device/Browser/OS/Referrer breakdowns, link pause/resume (`PATCH`), deletion (`DELETE` + Redis invalidation), and PNG/SVG QR code downloads.
- **Container Isolation**: Non-root Node 20 backend, unprivileged Nginx (`nginxinc/nginx-unprivileged:1.27-alpine` on port `8080`), `cap_drop: [ALL]`, `no-new-privileges:true`, read-only root filesystems, and `127.0.0.1`-bound database ports.
- **Split Cloud Deployment**: Preconfigured [`render.yaml`](render.yaml) Blueprint (auto-wired `RENDER_EXTERNAL_URL` + TLS `COOKIE_SECURE=true`) and [`frontend/vercel.json`](frontend/vercel.json) (Vite SPA rewrites + security headers), with comma-separated `FRONTEND_URL` allowlisting.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React, Vite, TanStack Router, TanStack Query, Redux Toolkit, Axios, Recharts, `qrcode` |
| **Backend** | Node.js 20, Express, Mongoose, `ioredis`, Zod, `jsonwebtoken`, `bcryptjs`, `nanoid` |
| **Data & Cache** | MongoDB 7 / Atlas (B-Tree unique index on `short_url`, TTL index on `expiresAt`), Redis 7 / Upstash (`allkeys-lfu`; `256mb` in local Docker) |
| **Testing & QA** | Vitest, Supertest, `@vitest/coverage-v8`, `autocannon`, ESLint |
| **Containers & CI** | Docker, Docker Compose, Nginx Unprivileged, GitHub Actions (`.github/workflows/ci.yml`) |
| **Cloud Hosting** | Render (`render.yaml` Node Web Service) & Vercel (`frontend/vercel.json` Vite SPA) |

---

## System Architecture

```mermaid
flowchart TD
    User["Client"] -->|HTTPS or Local :5173| Frontend["Frontend<br/>Vercel SPA or Nginx (:8080)"]
    User -->|API & Redirects<br/>HTTPS or Local :3005| Express["Backend API<br/>Render Node 20 or Express (:3000)"]

    Express --> Global

    subgraph SecurityLayer["Security & Middleware Layer"]
        Global["Security Headers + Multi-Origin CORS + CSRF Guard"] --> RateLimit["Redis Rate Limiter<br/>POST /api/create, /register, /login"]
        Global --> Auth["JWT Auth / attachUser<br/>Protected & User Routes"]
        Global --> Redirect["GET /:shortUrl<br/>Public Redirect"]
        RateLimit --> Zod["Zod Request & URL Sanitizer"]
        Auth --> Zod
    end

    Zod --> Service
    Redirect --> Service

    subgraph DataLayer["Service & Data Layer"]
        Service["ShortUrl / Auth / Analytics Services"] -->|Cache HIT / Set / Invalidate| Redis[("Redis 7 / Upstash<br/>allkeys-lfu")]
        Service -->|Cache MISS / Writes / Telemetry| Mongo[("MongoDB 7 / Atlas<br/>Primary Store")]
    end
```

---

## Project Structure

```text
url-shortener-pro/
├── LICENSE
├── README.md
├── docker-compose.yml         # Local full-stack containers (MongoDB 7 + Redis 7 + Backend + Frontend)
├── render.yaml                # Render Blueprint for backend web service
├── .gitignore
├── .github/
│   └── workflows/
│       └── ci.yml
├── .agents/
│   ├── hooks.json
│   ├── rules/workspace-rules.md
│   ├── skills/redis-cache-patterns/SKILL.md
│   └── workflows/
│       ├── new-endpoint.md
│       ├── security-audit.md
│       └── verify-ui.md
├── docs/
│   └── system-interface.png
├── backend/
│   ├── Dockerfile
│   ├── .dockerignore
│   ├── .env.example
│   ├── eslint.config.js
│   ├── package-lock.json
│   ├── package.json
│   ├── vitest.config.js
│   ├── src/
│   │   ├── app.js
│   │   ├── server.js
│   │   ├── config/          # env.js, mongo.config.js, redis.config.js, cookie.config.js
│   │   ├── controllers/     # auth.controller.js, shortUrl.controller.js, user.controller.js
│   │   ├── dao/             # analytics.dao.js, shortUrl.dao.js, user.dao.js
│   │   ├── middleware/      # attachUser.js, auth.middleware.js, errorHandler.js, rateLimiter.js, validate.js
│   │   ├── models/          # clickEvent.model.js, shortUrl.model.js, user.model.js
│   │   ├── routes/          # auth.route.js, shortUrl.route.js, user.route.js
│   │   ├── services/        # analytics.service.js, auth.service.js, cache.service.js, shortUrl.service.js, user.service.js
│   │   ├── utils/           # appError.js, generateNanoId.js, jwt.js, urlValidator.js, wrapAsync.js
│   │   └── validators/      # auth.validator.js, shortUrl.validator.js
│   └── tests/
│       ├── setup.js
│       ├── analytics.test.js
│       ├── auth.test.js
│       ├── cache.test.js
│       ├── edgeCases.test.js
│       ├── health.test.js
│       ├── shortUrl.test.js
│       ├── user.test.js
│       ├── validation.test.js
│       └── load/benchmark.js
└── frontend/
    ├── Dockerfile
    ├── .dockerignore
    ├── .env.example
    ├── index.html
    ├── nginx.conf             # Unprivileged Nginx config (port 8080, SPA try_files, headers)
    ├── vercel.json            # Vercel Vite SPA rewrites & security headers
    ├── package-lock.json
    ├── package.json
    ├── vite.config.js
    ├── public/
    │   ├── manifest.webmanifest
    │   └── brand/           # Logos, favicons, PWA icons, OG image
    └── src/
        ├── globals.css
        ├── main.jsx
        ├── api/             # axiosInstance.js, shortUrl.api.js, user.api.js
        ├── components/      # ChunkErrorBoundary.jsx, ClickChart.jsx, Icons.jsx, QrCodeModal.jsx, SnapedgeApp.jsx
        ├── pages/           # AnalyticsPage.jsx, AuthPage.jsx
        ├── routing/         # routeTree.js
        ├── store/           # store.js, slice/authSlice.js
        └── utils/           # authHelper.js
```

---

## Requirements

| Requirement | Minimum Version | Notes |
| :--- | :--- | :--- |
| **Docker & Docker Compose** | Docker 24+ / Compose v2+ | Runs MongoDB 7, Redis 7, Backend, and Frontend in isolated containers |
| **Node.js & npm** | Node.js 20 LTS (`>= 20.0.0`) | Required only if running local dev servers, tests, or benchmarks on the host |
| **MongoDB** | MongoDB 7 | Provisioned by `docker-compose.yml` (host port `127.0.0.1:27018`, override via `MONGO_HOST_PORT`) |
| **Redis** | Redis 7 (`allkeys-lfu`) | Provisioned by `docker-compose.yml` (host port `127.0.0.1:6379`) |

---

## Installation & Quick Launch

### 1. Clone the Repository

```bash
git clone https://github.com/unknown404-practice/url-shortener-pro.git
cd url-shortener-pro
```

### 2. Platform Setup & Docker Launch (Recommended)

#### macOS

```bash
# Install Docker Desktop via Homebrew (if not installed) and wait for it to finish starting
brew install --cask docker
open -a Docker

# Once Docker Desktop reports Engine running, start the full stack
docker compose up -d --build
docker compose ps
```

#### Linux (Ubuntu / Debian)

```bash
# Install Docker Engine & Compose v2 plugin (use Docker's official docker-ce + docker-compose-plugin repo on older distros)
sudo apt-get update
sudo apt-get install -y docker.io docker-compose-v2
sudo systemctl enable --now docker
sudo usermod -aG docker "$USER"
newgrp docker

# Start the full stack
docker compose up -d --build
docker compose ps
```

#### Windows (PowerShell)

```powershell
# Prerequisite: Docker Desktop with WSL 2 / virtualization enabled and running
# (Install if needed: winget install Docker.DockerDesktop)
docker compose up -d --build
docker compose ps
```

> **Environment & Production Note**: `backend/src/config/env.js` requires `JWT_SECRET` (minimum 16 characters; 32+ recommended). For HTTPS or non-localhost deployments, update `APP_URL`, `FRONTEND_URL`, `COOKIE_SECURE`, `TRUST_PROXY`, and `VITE_API_URL` in `docker-compose.yml` (rebuild the frontend image with `docker compose up -d --build frontend` after changing `VITE_API_URL`, since it is baked in at build time) and pass a strong `JWT_SECRET` via your environment.

### 3. Access the Running Application

| Service | URL | Purpose |
| :--- | :--- | :--- |
| **Frontend UI** | `http://localhost:5173` | SnapEdge web app (shortener, dashboard, QR codes, analytics) |
| **Backend API** | `http://localhost:3005` | REST API & short-link redirect server |
| **Health Check** | `http://localhost:3005/health` | Service & MongoDB connectivity probe |

Stop the containers:

```bash
docker compose down
```

### 4. Local Development Mode (Hot Reload)

Run the Express backend and Vite frontend on the host while keeping MongoDB and Redis in Docker. If you started the full Docker stack in Step 2, stop `backend` and `frontend` first (`docker compose stop backend frontend`) so ports `3005` and `5173` are free.

#### macOS / Linux (`bash` / `zsh`)

```bash
docker compose up -d mongo redis

cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
# Update backend/.env -> PORT=3005, APP_URL=http://localhost:3005, MONGO_URI=mongodb://localhost:27018/url_shortener
# Update frontend/.env -> VITE_API_URL=http://localhost:3005

# Terminal 1 — Backend (http://localhost:3005)
cd backend && npm install && PORT=3005 APP_URL=http://localhost:3005 MONGO_URI=mongodb://localhost:27018/url_shortener npm run dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend && npm install && VITE_API_URL=http://localhost:3005 npm run dev
```

#### Windows (`PowerShell`)

```powershell
docker compose up -d mongo redis

Copy-Item backend\.env.example backend\.env
Copy-Item frontend\.env.example frontend\.env
# Update backend\.env -> PORT=3005, APP_URL=http://localhost:3005, MONGO_URI=mongodb://localhost:27018/url_shortener
# Update frontend\.env -> VITE_API_URL=http://localhost:3005

# Terminal 1 — Backend (http://localhost:3005)
npm install --prefix backend
if ($LASTEXITCODE -eq 0) {
  $env:PORT='3005'; $env:APP_URL='http://localhost:3005'; $env:MONGO_URI='mongodb://localhost:27018/url_shortener'
  npm run dev --prefix backend
}

# Terminal 2 — Frontend (http://localhost:5173)
npm install --prefix frontend
if ($LASTEXITCODE -eq 0) {
  $env:VITE_API_URL='http://localhost:3005'
  npm run dev --prefix frontend
}
```

---

## Cloud Deployment (Render + Vercel)

- **Live Frontend (Vercel)**: `https://snapedge-rho.vercel.app`
- **Live Backend API (Render)**: `https://snapedge-backend.onrender.com` ([`/health`](https://snapedge-backend.onrender.com/health))

SnapEdge is preconfigured for split cloud deployment via [`render.yaml`](render.yaml) (Backend on Render) and [`frontend/vercel.json`](frontend/vercel.json) (Frontend on Vercel).

### 1. Provision Databases

1. **MongoDB Atlas**: Create a free M0 cluster, add a database user, allow network access (`0.0.0.0/0` for Render), and copy the `mongodb+srv://...` connection string.
2. **Upstash Redis** (or Render Key Value): Create a Redis database and copy the `rediss://...` (or `redis://...`) URL.

### 2. Deploy Backend on Render

1. Push your repository to GitHub.
2. In Render, choose **New Blueprint** and select your repository (`render.yaml` preconfigures `rootDir: backend`, `npm ci`, `npm start`, `/health`, `NODE_ENV=production`, `JWT_EXPIRES_IN=7d`, `COOKIE_SECURE=true`, `TRUST_PROXY=1`, and auto-generates `JWT_SECRET`).
   - When prompted for the three `sync: false` variables, enter `MONGO_URI` and `REDIS_URL`, and leave `FRONTEND_URL` blank temporarily (do not enter a non-URL placeholder; `backend/src/config/env.js` falls back cleanly until you set the Vercel URL in Step 3). `APP_URL` automatically uses `RENDER_EXTERNAL_URL`.
3. If configuring a **Manual Web Service** instead of a Blueprint, use `rootDir: backend`, `npm ci`, `npm start`, `/health`, and set `NODE_ENV=production`, `MONGO_URI`, `REDIS_URL`, `JWT_SECRET`, `JWT_EXPIRES_IN=7d`, `COOKIE_SECURE=true`, `TRUST_PROXY=1`, and `FRONTEND_URL`.

### 3. Deploy Frontend on Vercel

1. In Vercel, import the same GitHub repository.
2. Set **Root Directory** to `frontend` (Framework Preset: **Vite**).
3. Add the environment variable:
   - `VITE_API_URL=https://<your-render-service>.onrender.com`
4. Deploy. `frontend/vercel.json` handles SPA route rewrites (`/auth`, `/dashboard`, `/analytics/:urlId`) and security headers.
5. Copy your Vercel production URL (e.g., `https://snapedge.vercel.app`), set `FRONTEND_URL` on Render to that exact origin (no trailing slash; comma-separated for multiple origins), and redeploy the Render service so CORS and `httpOnly` cross-site cookies (`SameSite=None; Secure`) work.

---

## REST API Reference

| Method | Endpoint | Auth | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/health` | Public | Returns service status, environment, MongoDB state, and timestamp |
| `POST` | `/api/auth/register` | Public + RateLimit | Creates user, hashes password, sets `accessToken` `httpOnly` cookie |
| `POST` | `/api/auth/login` | Public + RateLimit | Authenticates credentials (`401 "Invalid credentials"` on any failure) |
| `POST` | `/api/auth/logout` | Public | Clears `accessToken` cookie |
| `GET` | `/api/auth/me` | `authMiddleware` | Returns sanitized current user |
| `POST` | `/api/create` | `attachUser` + RateLimit | Shortens URL (custom slug honored when authenticated) |
| `GET` | `/:shortUrl` | Public | Resolves active link via Redis LFU / MongoDB, logs telemetry, `302` redirects |
| `GET` | `/api/user/urls` | `authMiddleware` | Lists authenticated user's URLs sorted newest first |
| `PATCH` | `/api/urls/:id` | `authMiddleware` | Updates `isActive` or `expiresAt` and invalidates Redis cache |
| `DELETE` | `/api/urls/:id` | `authMiddleware` | Deletes link + analytics and invalidates Redis cache |
| `GET` | `/api/urls/:id/analytics` | `authMiddleware` | Returns `totalClicks`, `dailyClicks`, `devices`, `browsers`, `operatingSystems`, `referrers` |

---

## Testing & Performance Benchmarks

Ensure Docker MongoDB (`127.0.0.1:27018`) and Redis (`127.0.0.1:6379`) are running and `backend` dependencies are installed (`npm install --prefix backend`):

### macOS / Linux (`bash` / `zsh`)

```bash
cd backend
npm run lint
MONGO_URI=mongodb://localhost:27018/url_shortener_test npm run test:coverage
NODE_ENV=production MONGO_URI=mongodb://localhost:27018/url_shortener_test REDIS_URL=redis://localhost:6379 JWT_SECRET=benchmark_secret_16chars npm run benchmark -- --connections 100 --duration 30
```

### Windows (`PowerShell` — use a fresh terminal so dev `MONGO_URI` is not inherited)

```powershell
npm run lint --prefix backend
$env:MONGO_URI='mongodb://localhost:27018/url_shortener_test'; npm run test:coverage --prefix backend
$env:NODE_ENV='production'; $env:MONGO_URI='mongodb://localhost:27018/url_shortener_test'; $env:REDIS_URL='redis://localhost:6379'; $env:JWT_SECRET='benchmark_secret_16chars'; npm run benchmark --prefix backend -- --connections 100 --duration 30
```

Sample local Docker run (`8/8` test files, `69/69` tests passing, `91.28%` statement/line coverage; `autocannon` single-slug `302` redirect at `100` concurrent connections for `30s`, with both phases recording MongoDB click counters and `ClickEvent` telemetry; Phase 1 disconnects Redis via `disconnectRedis()` to exercise fail-open fallback):

| Scenario (100 concurrent connections, 30s) | Requests/sec | Avg Latency (ms) | p97.5 Latency (ms) | p99 Latency (ms) | Errors |
| :--- | :--- | :--- | :--- | :--- | :--- |
| MongoDB fallback redirect (Redis disconnected) | 268 | 385.77 | 618 | 664 | 0 |
| Redis LFU cached redirect | 355 | 295.61 | 469 | 531 | 0 |

---

## License

This project is licensed under the [MIT License](LICENSE).

---

<div align="center">
  <p><strong>Built by Ranadeep Saha</strong></p>
  <p><em>"Clean URLs, observable traffic, and container-first reliability."</em></p>
  <p>
    <strong>Email:</strong> <a href="mailto:ranadeep2021saha@gmail.com">ranadeep2021saha@gmail.com</a> &nbsp;|&nbsp;
    <strong>LinkedIn:</strong> <a href="https://www.linkedin.com/in/ranadeep-saha-a03296404">linkedin.com/in/ranadeep-saha-a03296404</a>
  </p>
</div>
