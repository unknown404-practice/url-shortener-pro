import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";

let app;
let connectMongo;
let disconnectMongo;
let disconnectRedis;

beforeAll(async () => {
  const mongoMod = await import("../src/config/mongo.config.js");
  const redisMod = await import("../src/config/redis.config.js");
  const appMod = await import("../src/app.js");
  connectMongo = mongoMod.connectMongo;
  disconnectMongo = mongoMod.disconnectMongo;
  disconnectRedis = redisMod.disconnectRedis;
  app = appMod.default;
  await connectMongo();
});

afterAll(async () => {
  await Promise.all([disconnectMongo(), disconnectRedis()]);
});

async function registerAuthenticatedAgent(emailPrefix = "edge") {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/register").send({
    name: "Edge Tester",
    email: `${emailPrefix}_${Date.now()}_${Math.random().toString(16).slice(2)}@example.com`,
    password: "password123",
  });
  expect(res.status).toBe(201);
  return agent;
}

describe("Day 12: Edge Cases, Error Normalization & Coverage", () => {
  it("GET / returns service status with healthy MongoDB indicator", async () => {
    const res = await request(app).get("/");
    expect(res.status).toBe(200);
    expect(res.body.service).toBe("url-shortener-pro-api");
    expect(res.body.status).toBe("ok");
    expect(res.body.mongo).toBe("connected");
    expect(res.body.health).toBe("Healthy");
  });

  it("returns 404 Route not found for unknown API and non-GET routes", async () => {
    const apiRes = await request(app).get("/api/nonexistent");
    expect(apiRes.status).toBe(404);
    expect(apiRes.body.message).toBe("Route not found");

    const postRes = await request(app).post("/unknown/path").send({});
    expect(postRes.status).toBe(404);
    expect(postRes.body.message).toBe("Route not found");
  });

  it("normalizes malformed JSON payloads into 400 Invalid JSON payload", async () => {
    const res = await request(app)
      .post("/api/create")
      .set("Content-Type", "application/json")
      .send('{"url": "https://example.com"');

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.message).toBe("Invalid JSON payload");
  });

  it("validates PATCH /api/urls/:id expiration updates and clears expiresAt when null", async () => {
    const agent = await registerAuthenticatedAgent("patch_exp");
    const created = await agent.post("/api/create").send({
      url: "https://example.com/expiration-test",
    });
    expect(created.status).toBe(201);
    const id = created.body.data._id;

    const emptyRes = await agent.patch(`/api/urls/${id}`).send({});
    expect(emptyRes.status).toBe(400);

    const pastRes = await agent
      .patch(`/api/urls/${id}`)
      .send({ expiresAt: new Date(Date.now() - 60_000).toISOString() });
    expect(pastRes.status).toBe(400);

    const invalidDateRes = await agent
      .patch(`/api/urls/${id}`)
      .send({ expiresAt: "not-a-date" });
    expect(invalidDateRes.status).toBe(400);

    const futureIso = new Date(Date.now() + 3_600_000).toISOString();
    const setRes = await agent.patch(`/api/urls/${id}`).send({ expiresAt: futureIso });
    expect(setRes.status).toBe(200);
    expect(setRes.body.url.expiresAt).toBeTruthy();

    const clearRes = await agent.patch(`/api/urls/${id}`).send({ expiresAt: null });
    expect(clearRes.status).toBe(200);
    expect(clearRes.body.url.expiresAt).toBeNull();
  });

  it("rejects invalid ObjectIds and invalid timezones on analytics endpoint", async () => {
    const agent = await registerAuthenticatedAgent("analytics_edge");
    const created = await agent.post("/api/create").send({
      url: "https://example.com/analytics-edge",
    });
    const id = created.body.data._id;

    const badIdRes = await agent.get("/api/urls/not-an-object-id/analytics");
    expect(badIdRes.status).toBe(400);

    const badTzRes = await agent.get(`/api/urls/${id}/analytics?tz=Mars/Olympus_Mons`);
    expect(badTzRes.status).toBe(400);
  });
});
