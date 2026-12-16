import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { connectMongo, disconnectMongo } from "../src/config/mongo.config.js";
import { disconnectRedis, getRedisClient } from "../src/config/redis.config.js";
import * as shortUrlDao from "../src/dao/shortUrl.dao.js";
import { ShortUrl } from "../src/models/shortUrl.model.js";
import { getCachedUrl, invalidateCachedUrl, setCachedUrl } from "../src/services/cache.service.js";

beforeAll(async () => {
  await connectMongo();
});

beforeEach(async () => {
  await ShortUrl.deleteMany({});
  const redis = getRedisClient();
  if (redis.status === "ready" || redis.status === "wait") {
    try {
      if (redis.status === "wait") await redis.connect();
      const keys = await redis.keys("test:*");
      if (keys.length > 0) {
        await redis.del(...keys);
      }
    } catch {
      /* ignore if Redis is offline during fail-open test */
    }
  }
});

afterAll(async () => {
  await ShortUrl.deleteMany({});
  await disconnectRedis();
  await disconnectMongo();
});

describe("Day 9: Redis LFU Cache-Aside & Sliding-Window Rate Limiter", () => {
  it("hydrates Redis on cache MISS and serves subsequent redirects from cache HIT without querying findActiveAndIncrementClicks", async () => {
    await ShortUrl.create({
      full_url: "https://example.com/cached-target",
      short_url: "cachehit1",
    });

    const spy = vi.spyOn(shortUrlDao, "findActiveAndIncrementClicks");

    // 1st request: Cache MISS -> falls back to MongoDB and hydrates Redis
    const res1 = await request(app).get("/cachehit1");
    expect(res1.status).toBe(302);
    expect(res1.headers.location).toBe("https://example.com/cached-target");
    expect(spy).toHaveBeenCalledTimes(1);

    const cached = await getCachedUrl("cachehit1");
    expect(cached).toMatchObject({
      full_url: "https://example.com/cached-target",
      isActive: true,
    });

    // 2nd request: Cache HIT -> does NOT call findActiveAndIncrementClicks
    const res2 = await request(app).get("/cachehit1");
    expect(res2.status).toBe(302);
    expect(res2.headers.location).toBe("https://example.com/cached-target");
    expect(spy).toHaveBeenCalledTimes(1);

    spy.mockRestore();

    const updated = await ShortUrl.findOne({ short_url: "cachehit1" });
    expect(updated.clicks).toBe(2);
  });

  it("caps Redis TTL to remaining lifetime when expiresAt is sooner than 3600s", async () => {
    const expiresAt = new Date(Date.now() + 120_000);
    await setCachedUrl("shortttl1", {
      id: "507f1f77bcf86cd799439011",
      full_url: "https://example.com/ttl",
      expiresAt,
      isActive: true,
    });

    const redis = getRedisClient();
    const ttl = await redis.ttl("test:shorturl:shortttl1");
    expect(ttl).toBeGreaterThan(0);
    expect(ttl).toBeLessThanOrEqual(120);

    await invalidateCachedUrl("shortttl1");
    expect(await getCachedUrl("shortttl1")).toBeNull();
  });

  it("degrades gracefully to MongoDB when Redis client errors", async () => {
    await ShortUrl.create({
      full_url: "https://example.com/fail-open",
      short_url: "failopen1",
    });

    const redis = getRedisClient();
    const getSpy = vi.spyOn(redis, "get").mockRejectedValueOnce(new Error("Redis down"));
    const setSpy = vi.spyOn(redis, "set").mockRejectedValueOnce(new Error("Redis down"));

    const res = await request(app).get("/failopen1");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("https://example.com/fail-open");

    getSpy.mockRestore();
    setSpy.mockRestore();
  });

  it("enforces sliding-window rate limits on POST /api/create and POST /api/auth/login with 429 and Retry-After", async () => {
    for (let i = 0; i < 2; i++) {
      const okRes = await request(app)
        .post("/api/create")
        .set("x-enable-rate-limit", "true")
        .set("x-test-rate-limit-max", "2")
        .send({ url: `https://example.com/rl-${i}` });
      expect(okRes.status).toBe(201);
      expect(okRes.headers["x-ratelimit-limit"]).toBe("2");
    }

    const blockedCreate = await request(app)
      .post("/api/create")
      .set("x-enable-rate-limit", "true")
      .set("x-test-rate-limit-max", "2")
      .send({ url: "https://example.com/rl-blocked" });

    expect(blockedCreate.status).toBe(429);
    expect(blockedCreate.headers["retry-after"]).toBeDefined();
    expect(blockedCreate.headers["x-ratelimit-remaining"]).toBe("0");

    // Auth route rate limit check
    const authOk = await request(app)
      .post("/api/auth/login")
      .set("x-enable-rate-limit", "true")
      .set("x-test-rate-limit-max", "1")
      .send({ email: "nonexistent@example.com", password: "password123" });
    expect(authOk.status).toBe(401);

    const authBlocked = await request(app)
      .post("/api/auth/login")
      .set("x-enable-rate-limit", "true")
      .set("x-test-rate-limit-max", "1")
      .send({ email: "nonexistent@example.com", password: "password123" });
    expect(authBlocked.status).toBe(429);
    expect(authBlocked.headers["retry-after"]).toBeDefined();
  });
});
