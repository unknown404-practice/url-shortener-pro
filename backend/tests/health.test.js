import { describe, it, expect, beforeAll } from "vitest";
import request from "supertest";

let app;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/url_shortener_test";
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test_secret_key_16_chars_min";
  const mod = await import("../src/app.js");
  app = mod.default;
});

describe("GET /health", () => {
  it("returns 200 OK with service status", async () => {
    const res = await request(app).get("/health");
    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
    expect(res.body).toHaveProperty("timestamp");
  });
});
