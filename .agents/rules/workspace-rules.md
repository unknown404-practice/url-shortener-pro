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
- Always `.trim()` URL/URI environment variables (`import.meta.env.VITE_API_URL` in `axiosInstance.js`, `MONGO_URI`/`REDIS_URL`/`APP_URL`/`FRONTEND_URL` in `env.js`) before constructing `URL` instances or HTTP clients, to prevent `cmd.exe` trailing-space `Invalid URL` failures.

## Verification Discipline
- After creating or modifying any backend module, run `npm test` in `backend/`.
- After completing any frontend milestone, run `/verify-ui` using `/browser` to verify zero console errors, valid cookie persistence, and working redirects.
