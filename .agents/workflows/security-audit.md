---
description: Audit the codebase for production security vulnerabilities.
---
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
