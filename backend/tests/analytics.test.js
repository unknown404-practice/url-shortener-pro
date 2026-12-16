import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { connectMongo, disconnectMongo } from "../src/config/mongo.config.js";
import { disconnectRedis, getRedisClient } from "../src/config/redis.config.js";
import { ClickEvent } from "../src/models/clickEvent.model.js";
import { ShortUrl } from "../src/models/shortUrl.model.js";
import { User } from "../src/models/user.model.js";
import { getCachedUrl } from "../src/services/cache.service.js";
import { parseUserAgent } from "../src/services/analytics.service.js";

beforeAll(async () => {
  await connectMongo();
});

beforeEach(async () => {
  await Promise.all([ClickEvent.deleteMany({}), ShortUrl.deleteMany({}), User.deleteMany({})]);
  const redis = getRedisClient();
  if (redis.status === "ready" || redis.status === "wait") {
    try {
      if (redis.status === "wait") await redis.connect();
      const keys = await redis.keys("test:*");
      if (keys.length > 0) await redis.del(...keys);
    } catch {
      /* ignore if Redis is offline */
    }
  }
});

afterAll(async () => {
  await Promise.all([ClickEvent.deleteMany({}), ShortUrl.deleteMany({}), User.deleteMany({})]);
  await disconnectRedis();
  await disconnectMongo();
});

async function registerAgent(name, email) {
  const agent = request.agent(app);
  await agent.post("/api/auth/register").send({
    name,
    email,
    password: "password123",
  });
  return agent;
}

describe("Day 10: Click Telemetry, Lifecycle Controls (PATCH/DELETE) & Analytics", () => {
  it("parseUserAgent classifies Desktop, Mobile, Tablet, browsers, and OS", () => {
    expect(
      parseUserAgent("Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/124.0.0.0 Safari/537.36")
    ).toEqual({ device: "Desktop", browser: "Chrome", os: "Windows" });

    expect(
      parseUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Mobile/15E148 Safari/604.1")
    ).toEqual({ device: "Mobile", browser: "Safari", os: "iOS" });

    expect(
      parseUserAgent("Mozilla/5.0 (iPad; CPU OS 17_0 like Mac OS X) Firefox/125.0")
    ).toEqual({ device: "Tablet", browser: "Firefox", os: "iOS" });
  });

  it("PATCH /api/urls/:id pauses and resumes link while invalidating Redis cache", async () => {
    const agent = await registerAgent("Alice", "alice-life@example.com");
    const created = await agent.post("/api/create").send({
      url: "https://example.com/lifecycle",
      slug: "life-slug",
    });
    const urlId = created.body.data._id;

    // Warm Redis cache
    const firstRedirect = await request(app).get("/life-slug");
    expect(firstRedirect.status).toBe(302);
    expect(await getCachedUrl("life-slug")).not.toBeNull();

    // Pause link -> invalidates Redis and returns 404
    const pauseRes = await agent.patch(`/api/urls/${urlId}`).send({ isActive: false });
    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.url.isActive).toBe(false);
    expect(await getCachedUrl("life-slug")).toBeNull();

    const pausedRedirect = await request(app).get("/life-slug");
    expect(pausedRedirect.status).toBe(404);

    // Resume link -> works again
    const resumeRes = await agent.patch(`/api/urls/${urlId}`).send({ isActive: true });
    expect(resumeRes.status).toBe(200);
    expect(resumeRes.body.url.isActive).toBe(true);

    const resumedRedirect = await request(app).get("/life-slug");
    expect(resumedRedirect.status).toBe(302);
  });

  it("PATCH /api/urls/:id with only isActive preserves existing expiresAt", async () => {
    const agent = await registerAgent("Dana", "dana-exp@example.com");
    const futureIso = new Date(Date.now() + 86_400_000).toISOString();

    const created = await agent.post("/api/create").send({
      url: "https://example.com/keep-exp",
      slug: "keep-exp",
      expiresAt: futureIso,
    });
    const urlId = created.body.data._id;

    const pauseRes = await agent.patch(`/api/urls/${urlId}`).send({ isActive: false });
    expect(pauseRes.status).toBe(200);
    expect(pauseRes.body.url.isActive).toBe(false);
    expect(new Date(pauseRes.body.url.expiresAt).toISOString()).toBe(futureIso);
  });

  it("DELETE /api/urls/:id removes link, deletes ClickEvents, and invalidates Redis", async () => {
    const agent = await registerAgent("Bob", "bob-del@example.com");
    const created = await agent.post("/api/create").send({
      url: "https://example.com/delete-me",
      slug: "del-slug",
    });
    const urlId = created.body.data._id;

    await request(app).get("/del-slug");
    expect(await getCachedUrl("del-slug")).not.toBeNull();

    const delRes = await agent.delete(`/api/urls/${urlId}`);
    expect(delRes.status).toBe(200);
    expect(delRes.body).toEqual({ message: "Deleted" });
    expect(await getCachedUrl("del-slug")).toBeNull();

    const afterDelete = await request(app).get("/del-slug");
    expect(afterDelete.status).toBe(404);
    expect(await ClickEvent.countDocuments({ urlId })).toBe(0);
  });

  it("enforces 403 Forbidden when another user tries to PATCH, DELETE, or view analytics", async () => {
    const owner = await registerAgent("Owner", "owner@example.com");
    const attacker = await registerAgent("Attacker", "attacker@example.com");

    const created = await owner.post("/api/create").send({
      url: "https://example.com/private",
      slug: "priv-slug",
    });
    const urlId = created.body.data._id;

    expect((await attacker.patch(`/api/urls/${urlId}`).send({ isActive: false })).status).toBe(403);
    expect((await attacker.delete(`/api/urls/${urlId}`)).status).toBe(403);
    expect((await attacker.get(`/api/urls/${urlId}/analytics`)).status).toBe(403);
  });

  it("GET /api/urls/:id/analytics returns dailyClicks, devices, browsers, and referrers", async () => {
    const agent = await registerAgent("Carol", "carol-analytics@example.com");
    const created = await agent.post("/api/create").send({
      url: "https://example.com/analytics",
      slug: "ana-slug",
    });
    const urlId = created.body.data._id;

    await request(app)
      .get("/ana-slug")
      .set("User-Agent", "Mozilla/5.0 (Windows NT 10.0) Chrome/124.0")
      .set("Referer", "https://github.com/unknown404-practice");

    await request(app)
      .get("/ana-slug")
      .set("User-Agent", "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Mobile/15E148 Safari/604.1");

    // Allow non-blocking click telemetry promises to flush
    await new Promise((resolve) => setTimeout(resolve, 150));

    const res = await agent.get(`/api/urls/${urlId}/analytics`);
    expect(res.status).toBe(200);
    expect(res.body.totalClicks).toBe(2);
    expect(res.body.dailyClicks.length).toBe(1);
    expect(res.body.dailyClicks[0].clicks).toBe(2);
    expect(res.body.devices.map((d) => d.name).sort()).toEqual(["Desktop", "Mobile"]);
    expect(res.body.referrers.map((r) => r.name).sort()).toEqual(["Direct", "github.com"]);
  });
});
