---
description: Run live end-to-end UI verification using Antigravity's /browser tool.
---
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
