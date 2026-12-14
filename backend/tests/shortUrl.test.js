import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { errorHandler } from "../src/middleware/errorHandler.js";

let app;
let connectMongo;
let disconnectMongo;
let disconnectRedis;
let getCachedShortUrl;
let setCachedShortUrl;
let deleteCachedShortUrl;
let ShortUrl;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/url_shortener_test";
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test_secret_key_16_chars_min";

  const mongoMod = await import("../src/config/mongo.config.js");
  connectMongo = mongoMod.connectMongo;
  disconnectMongo = mongoMod.disconnectMongo;
  await connectMongo();

  const redisMod = await import("../src/config/redis.config.js");
  disconnectRedis = redisMod.disconnectRedis;
  getCachedShortUrl = redisMod.getCachedShortUrl;
  setCachedShortUrl = redisMod.setCachedShortUrl;
  deleteCachedShortUrl = redisMod.deleteCachedShortUrl;

  const modelMod = await import("../src/models/shortUrl.model.js");
  ShortUrl = modelMod.ShortUrl;

  const appMod = await import("../src/app.js");
  app = appMod.default;
});

beforeEach(async () => {
  await ShortUrl.deleteMany({});
  if (deleteCachedShortUrl) {
    await Promise.all(
      ["abc1234", "paused1", "expire1", "stale1"].map((slug) => deleteCachedShortUrl(slug))
    );
  }
});

afterAll(async () => {
  if (ShortUrl) {
    await ShortUrl.deleteMany({});
  }
  if (disconnectRedis) {
    await disconnectRedis();
  }
  if (disconnectMongo) {
    await disconnectMongo();
  }
});

describe("ShortUrl API", () => {
  it("POST /api/create creates a short URL and returns 201", async () => {
    const res = await request(app)
      .post("/api/create")
      .send({ url: "https://example.com/docs" });

    expect(res.status).toBe(201);
    expect(res.body.shortUrl).toMatch(/^http:\/\/localhost:3000\/[A-Za-z0-9_-]{7}$/);
    expect(res.body.data.full_url).toBe("https://example.com/docs");
    expect(res.body.data.clicks).toBe(0);
  });

  it("POST /api/create returns 400 when url is missing", async () => {
    const res = await request(app).post("/api/create").send({});

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("URL is required");
  });

  it("GET /:shortUrl redirects with 302 and atomically increments clicks", async () => {
    const created = await ShortUrl.create({
      full_url: "https://example.com/target",
      short_url: "abc1234",
    });

    const res1 = await request(app).get(`/${created.short_url}`);
    expect(res1.status).toBe(302);
    expect(res1.headers.location).toBe("https://example.com/target");

    const res2 = await request(app).get(`/${created.short_url}`);
    expect(res2.status).toBe(302);

    const updated = await ShortUrl.findById(created._id);
    expect(updated.clicks).toBe(2);
  });

  it("GET /:shortUrl returns 404 for unknown slug", async () => {
    const res = await request(app).get("/missing1");

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it("GET /:shortUrl returns 404 when link is paused or expired", async () => {
    await ShortUrl.create({
      full_url: "https://example.com/paused",
      short_url: "paused1",
      isActive: false,
    });
    await ShortUrl.create({
      full_url: "https://example.com/expired",
      short_url: "expire1",
      expiresAt: new Date(Date.now() - 60_000),
    });

    const pausedRes = await request(app).get("/paused1");
    const expiredRes = await request(app).get("/expire1");

    expect(pausedRes.status).toBe(404);
    expect(expiredRes.status).toBe(404);
  });

  it("errorHandler maps MongoDB duplicate key code 11000 to 409 Conflict", () => {
    const err = { code: 11000, keyPattern: { short_url: 1 } };
    const statusMock = {
      statusCode: null,
      body: null,
      status(code) {
        this.statusCode = code;
        return this;
      },
      json(payload) {
        this.body = payload;
        return this;
      },
    };

    errorHandler(err, {}, statusMock, () => {});
    expect(statusMock.statusCode).toBe(409);
    expect(statusMock.body).toEqual({
      success: false,
      message: "Duplicate value for short_url",
    });
  });

  it("POST /api/create returns 400 for invalid or past expiresAt and missing body", async () => {
    const noBodyRes = await request(app).post("/api/create");
    expect(noBodyRes.status).toBe(400);
    expect(noBodyRes.body.message).toBe("URL is required");

    const invalidDateRes = await request(app)
      .post("/api/create")
      .send({ url: "https://example.com", expiresAt: "not-a-date" });
    expect(invalidDateRes.status).toBe(400);
    expect(invalidDateRes.body.message).toBe("Invalid expiresAt date");

    const pastDateRes = await request(app)
      .post("/api/create")
      .send({ url: "https://example.com", expiresAt: new Date(Date.now() - 60_000).toISOString() });
    expect(pastDateRes.status).toBe(400);
    expect(pastDateRes.body.message).toBe("expiresAt must be in the future");

    for (const badType of [true, 9999999999999, ["2035-01-01"], { date: "2035-01-01" }]) {
      const typeRes = await request(app)
        .post("/api/create")
        .send({ url: "https://example.com", expiresAt: badType });
      expect(typeRes.status).toBe(400);
      expect(typeRes.body.message).toBe("Invalid expiresAt date");
    }
  });

  it("unknown multi-segment routes return JSON 404", async () => {
    const res = await request(app).get("/api/does/not/exist");
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      success: false,
      message: "Route not found",
    });
  });

  it("POST /api/create rejects dangerous protocols, invalid URLs, and self-domain loops", async () => {
    const payloads = [
      { url: "javascript:alert(1)" },
      { url: "data:text/html,<script>alert(1)</script>" },
      { url: "file:///etc/passwd" },
      { url: "not-a-valid-url" },
      { url: "http://localhost:3000/abc1234" },
    ];

    for (const body of payloads) {
      const res = await request(app).post("/api/create").send(body);
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    }
  });

  it("returns 400 on malformed JSON and sets hardened security headers", async () => {
    const res = await request(app)
      .post("/api/create")
      .set("Content-Type", "application/json")
      .send("{bad json");

    expect(res.status).toBe(400);
    expect(res.body).toEqual({
      success: false,
      message: "Invalid JSON payload",
    });
    expect(res.headers["x-powered-by"]).toBeUndefined();
    expect(res.headers["x-content-type-options"]).toBe("nosniff");
    expect(res.headers["x-frame-options"]).toBe("DENY");
  });

  it("POST /api/create/ with trailing slash creates a short URL and Redis helpers fail open", async () => {
    const res = await request(app)
      .post("/api/create/")
      .send({ url: "https://example.com/trailing-slash" });

    expect(res.status).toBe(201);
    expect(res.body.data.full_url).toBe("https://example.com/trailing-slash");

    await expect(setCachedShortUrl("test-slug", { full_url: "https://example.com" })).resolves.toBeUndefined();
    const cached = await getCachedShortUrl("non-existent-key-12345");
    expect(cached).toBeNull();
    await expect(deleteCachedShortUrl("test-slug")).resolves.toBeUndefined();
  });

  it("GET /:shortUrl self-heals stale Redis cache entries and returns 404 when deleted", async () => {
    const created = await ShortUrl.create({
      full_url: "https://example.com/healed",
      short_url: "stale1",
    });

    // Seed Redis with a stale non-existent ObjectId for the same slug
    await setCachedShortUrl("stale1", {
      id: "000000000000000000000000",
      full_url: "https://example.com/old-target",
      expiresAt: null,
      isActive: true,
    });

    const res = await request(app).get("/stale1");
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe("https://example.com/healed");

    const updated = await ShortUrl.findById(created._id);
    expect(updated.clicks).toBe(1);

    // Delete from MongoDB and verify subsequent request returns 404 even if cached
    await ShortUrl.deleteOne({ _id: created._id });
    const missingRes = await request(app).get("/stale1");
    expect(missingRes.status).toBe(404);
  });
});
