---
name: redis-cache-patterns
description: Implements cache-aside Redis LFU lookup, TTL management, cache invalidation, and graceful fallback to MongoDB for the URL shortener backend. Use when working on redirect performance, caching, or rate limiting.
---
# Redis Cache-Aside Rules
1. Key namespace: `shorturl:<slug>` stores JSON `{ full_url, id, expiresAt, isActive }`.
2. Read path (`GET /:shortUrl`): Check Redis first. On HIT, increment click count asynchronously (non-blocking) and issue `302` redirect immediately. On MISS, query `shortUrl.dao.js`, hydrate Redis with `EX 3600` (or remaining TTL if expiring sooner), and redirect.
3. Write/Update/Delete path: On slug edit, pause, or delete, immediately call `redis.del('shorturl:' + slug)`.
4. Graceful degradation: Wrap all Redis commands in a fail-open helper. If Redis is unreachable, log a warning and fall back directly to MongoDB without failing user redirects.
