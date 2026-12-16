import crypto from "crypto";
import { env } from "../config/env.js";
import { ensureConnected, getRedisClient, logRedisWarning } from "../config/redis.config.js";
import { AppError } from "../utils/appError.js";

const RATE_LIMIT_PREFIX = env.NODE_ENV === "test" ? "test:rl:" : "rl:";

/**
 * Creates a Redis sliding-window rate limiter middleware (ZSET-based).
 * Fails open if Redis is unreachable so legitimate traffic is never blocked.
 */
export function createRateLimiter({
  prefix = "global",
  windowMs = 60_000,
  maxRequests = 30,
  message = "Too many requests, please try again later",
} = {}) {
  return async function rateLimiter(req, res, next) {
    if (env.NODE_ENV === "test" && req.headers["x-enable-rate-limit"] !== "true") {
      return next();
    }

    let effectiveMax = maxRequests;
    const rawTestMax = req.headers["x-test-rate-limit-max"];
    if (env.NODE_ENV === "test" && typeof rawTestMax === "string" && rawTestMax.trim() !== "") {
      const parsedMax = Number(rawTestMax);
      if (Number.isFinite(parsedMax)) {
        effectiveMax = Math.max(1, Math.floor(parsedMax));
      }
    }

    try {
      const client = getRedisClient();
      if (!(await ensureConnected(client))) {
        return next();
      }

      const clientIp = req.ip || req.socket?.remoteAddress || "unknown";
      const key = `${RATE_LIMIT_PREFIX}${prefix}:${clientIp}`;
      const now = Date.now();
      const windowStart = now - windowMs;
      const member = `${now}:${crypto.randomUUID()}`;

      const results = await client
        .multi()
        .zremrangebyscore(key, 0, windowStart)
        .zadd(key, now, member)
        .zcard(key)
        .zrange(key, 0, 0, "WITHSCORES")
        .pexpire(key, windowMs)
        .exec();

      if (!results || results.some(([err]) => Boolean(err))) {
        const pipelineErr = results?.find(([err]) => Boolean(err))?.[0];
        logRedisWarning("rateLimiter", pipelineErr || new Error("Redis multi() aborted"));
        return next();
      }

      const count = Number(results[2]?.[1] ?? 0);
      const remaining = Math.max(0, effectiveMax - count);
      const oldestScore = Number(results[3]?.[1]?.[1]);
      const resetSeconds = Number.isFinite(oldestScore)
        ? Math.max(1, Math.ceil((oldestScore + windowMs - now) / 1000))
        : Math.max(1, Math.ceil(windowMs / 1000));

      res.setHeader("X-RateLimit-Limit", String(effectiveMax));
      res.setHeader("X-RateLimit-Remaining", String(remaining));
      res.setHeader("X-RateLimit-Reset", String(resetSeconds));

      if (count > effectiveMax) {
        // Remove the rejected request's timestamp so blocked retries don't extend the window unfairly.
        await client.zrem(key, member).catch((err) => logRedisWarning("rateLimiter-zrem", err));
        res.setHeader("Retry-After", String(resetSeconds));
        return next(new AppError(message, 429));
      }

      return next();
    } catch (err) {
      logRedisWarning("rateLimiter", err);
      return next();
    }
  };
}

export const createUrlRateLimiter = createRateLimiter({
  prefix: "create",
  windowMs: 60_000,
  maxRequests: 30,
  message: "Too many URL creation requests, please slow down",
});

export const authRateLimiter = createRateLimiter({
  prefix: "auth",
  windowMs: 15 * 60_000,
  maxRequests: 20,
  message: "Too many authentication attempts, please try again later",
});
