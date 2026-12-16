import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import app from "../src/app.js";
import { connectMongo, disconnectMongo } from "../src/config/mongo.config.js";
import { disconnectRedis } from "../src/config/redis.config.js";
import { ShortUrl } from "../src/models/shortUrl.model.js";
import { User } from "../src/models/user.model.js";
import { signToken } from "../src/utils/jwt.js";

beforeAll(async () => {
  await connectMongo();
});

beforeEach(async () => {
  await Promise.all([ShortUrl.deleteMany({}), User.deleteMany({})]);
});

afterAll(async () => {
  await Promise.all([ShortUrl.deleteMany({}), User.deleteMany({})]);
  await disconnectRedis();
  await disconnectMongo();
});

async function registerAgent(name, email) {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/register").send({
    name,
    email,
    password: "password123",
  });
  return { agent, user: res.body.user };
}

describe("Day 4: Custom Slugs, attachUser & GET /api/user/urls", () => {
  it("authenticated POST /api/create honors custom slug and associates user", async () => {
    const { agent, user } = await registerAgent("Alice", "alice@example.com");

    const res = await agent.post("/api/create").send({
      url: "https://example.com/custom",
      slug: "my-custom-1",
    });

    expect(res.status).toBe(201);
    expect(res.body.shortUrl).toBe("http://localhost:3000/my-custom-1");
    expect(res.body.data.short_url).toBe("my-custom-1");
    expect(res.body.data.user).toBe(user._id);
  });

  it("authenticated POST /api/create returns 409 when custom slug is already taken", async () => {
    const { agent } = await registerAgent("Bob", "bob@example.com");

    const first = await agent.post("/api/create").send({
      url: "https://example.com/one",
      slug: "taken-slug",
    });
    expect(first.status).toBe(201);

    const duplicate = await agent.post("/api/create").send({
      url: "https://example.com/two",
      slug: "taken-slug",
    });
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.message).toBe("Custom slug already exists");
  });

  it("authenticated POST /api/create rejects invalid, non-string, or reserved custom slugs", async () => {
    const { agent } = await registerAgent("Carol", "carol@example.com");

    const badSlugs = ["ab", "bad slug!", "health", "api", { $ne: null }];
    for (const slug of badSlugs) {
      const res = await agent.post("/api/create").send({
        url: "https://example.com/bad-slug",
        slug,
      });
      expect(res.status).toBe(400);
    }
  });

  it("unauthenticated POST /api/create ignores custom slug and generates random NanoID", async () => {
    const res = await request(app).post("/api/create").send({
      url: "https://example.com/anon",
      slug: "should-be-ignored",
    });

    expect(res.status).toBe(201);
    expect(res.body.data.short_url).not.toBe("should-be-ignored");
    expect(res.body.data.short_url).toMatch(/^[A-Za-z0-9_-]{7}$/);
    expect(res.body.data.user).toBeNull();
  });

  it("POST /api/create with invalid or non-ObjectId accessToken cookie falls back to anonymous", async () => {
    const malformedRes = await request(app)
      .post("/api/create")
      .set("Cookie", ["accessToken=invalid.jwt.token"])
      .send({ url: "https://example.com/fallback1", slug: "ignored-1" });

    expect(malformedRes.status).toBe(201);
    expect(malformedRes.body.data.short_url).not.toBe("ignored-1");
    expect(malformedRes.body.data.user).toBeNull();

    const nonObjectIdToken = signToken({ id: "not-an-objectid" });
    const badIdRes = await request(app)
      .post("/api/create")
      .set("Cookie", [`accessToken=${nonObjectIdToken}`])
      .send({ url: "https://example.com/fallback2", slug: "ignored-2" });

    expect(badIdRes.status).toBe(201);
    expect(badIdRes.body.data.short_url).not.toBe("ignored-2");
    expect(badIdRes.body.data.user).toBeNull();
  });

  it("GET /api/user/urls returns 401 when unauthenticated", async () => {
    const res = await request(app).get("/api/user/urls");
    expect(res.status).toBe(401);
  });

  it("GET /api/user/urls returns only the logged-in user's links sorted newest first", async () => {
    const { agent: aliceAgent } = await registerAgent("Alice", "alice2@example.com");
    const { agent: bobAgent } = await registerAgent("Bob", "bob2@example.com");

    await request(app).post("/api/create").send({ url: "https://example.com/anon-link" });
    await bobAgent.post("/api/create").send({ url: "https://example.com/bob-link", slug: "bob-link" });

    await aliceAgent.post("/api/create").send({ url: "https://example.com/first", slug: "alice-first" });
    await new Promise((resolve) => setTimeout(resolve, 20));
    await aliceAgent.post("/api/create").send({ url: "https://example.com/second", slug: "alice-second" });

    const res = await aliceAgent.get("/api/user/urls");
    expect(res.status).toBe(200);
    expect(res.body.message).toBe("success");
    expect(res.body.urls).toHaveLength(2);
    expect(res.body.urls.map((u) => u.short_url)).toEqual(["alice-second", "alice-first"]);
  });
});
