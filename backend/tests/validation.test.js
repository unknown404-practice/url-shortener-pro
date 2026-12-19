import { describe, it, expect, beforeAll, beforeEach, afterAll } from "vitest";
import request from "supertest";
import { z } from "zod";
import app from "../src/app.js";
import { connectMongo, disconnectMongo } from "../src/config/mongo.config.js";
import { disconnectRedis } from "../src/config/redis.config.js";
import { ShortUrl } from "../src/models/shortUrl.model.js";
import { User } from "../src/models/user.model.js";
import { validate } from "../src/middleware/validate.js";
import { isSafeRedirectTarget, validateTargetUrl } from "../src/utils/urlValidator.js";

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

describe("Day 5: Zod Validation, URL Sanitization & Security Audit", () => {
  describe("validate middleware unit tests", () => {
    it("strips unknown fields and attaches parsed data to req.body, req.params, req.query", () => {
      const middleware = validate({
        params: z.object({ id: z.string().trim().min(1) }),
        query: z.object({ page: z.coerce.number().int().positive().default(1) }),
        body: z.object({ name: z.string().trim() }),
      });

      const req = {
        params: { id: " 42 ", extraParam: "drop" },
        query: { page: "3", extraQuery: "drop" },
        body: { name: " Alice ", __proto__: {}, extraBody: "drop" },
      };

      let nextErr = "not-called";
      middleware(req, {}, (err) => {
        nextErr = err;
      });

      expect(nextErr).toBeUndefined();
      expect(req.params).toEqual({ id: "42" });
      expect(req.query).toEqual({ page: 3 });
      expect(req.body).toEqual({ name: "Alice" });
    });

    it("forwards BadRequestError (400) on schema failure and UnauthorizedError (401) when configured", () => {
      const badReqMw = validate(z.object({ name: z.string().min(2, "Too short") }));
      let err400;
      badReqMw({ body: { name: "a" } }, {}, (err) => {
        err400 = err;
      });
      expect(err400.statusCode).toBe(400);
      expect(err400.message).toBe("Too short");

      const authMw = validate(z.object({ email: z.string().email() }), {
        statusCode: 401,
        message: "Invalid credentials",
      });
      let err401;
      authMw({ body: { email: "bad" } }, {}, (err) => {
        err401 = err;
      });
      expect(err401.statusCode).toBe(401);
      expect(err401.message).toBe("Invalid credentials");
    });
  });

  describe("validateTargetUrl & POST /api/create sanitization", () => {
    it("rejects dangerous protocols, oversized URLs, non-strings, and self-domain redirect loops", async () => {
      const dangerousPayloads = [
        "javascript:alert(1)",
        "JAVASCRIPT:alert(1)",
        "data:text/html,<script>alert(1)</script>",
        "vbscript:msgbox(1)",
        "file:///etc/passwd",
        "ftp://example.com/file",
        "http://localhost:3000/abc1234",
        "http://LOCALHOST:3000/xyz",
        "http://localhost.:3000/trailing-dot",
        "http://127.0.0.1:3000/ipv4-loop",
        "http://127.0.0.2:3000/ipv4-subnet-loop",
        "http://0.0.0.0:3000/zero-loop",
        "http://[::]:3000/ipv6-zero",
        "http://[::1]:3000/ipv6-loop",
        "http://[::ffff:127.0.0.1]:3000/ipv6-mapped-loop",
        "http://user@localhost:3000/loop",
        "https://trusted.com@evil.com/phish",
        "https://user:pass@example.com/creds",
        "//evil.com",
        "/\\evil.com",
        "%2Fevil.com",
        "https://example.com/path\r\nLocation: https://evil.com",
        "https://example.com/\tpath",
        "https://example.com/path\u0000",
        `https://example.com/${"a".repeat(2040)}`,
        { $ne: null },
        12345,
      ];

      for (const url of dangerousPayloads) {
        const res = await request(app).post("/api/create").send({ url });
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
      }
    });

    it("normalizes valid http/https URLs and accepts future expiresAt and empty slug", async () => {
      expect(validateTargetUrl("  https://Example.COM/path?a=1#frag  ")).toBe(
        "https://example.com/path?a=1#frag"
      );
      expect(validateTargetUrl("http://localhost:8080/different-port")).toBe(
        "http://localhost:8080/different-port"
      );

      const futureDate = new Date(Date.now() + 86_400_000).toISOString();
      const res = await request(app).post("/api/create").send({
        url: "https://example.com/valid?x=1",
        slug: "   ",
        expiresAt: futureDate,
      });

      expect(res.status).toBe(201);
      expect(res.body.data.full_url).toBe("https://example.com/valid?x=1");
      expect(res.body.data.short_url).toMatch(/^[A-Za-z0-9_-]{7}$/);
      expect(new Date(res.body.data.expiresAt).toISOString()).toBe(futureDate);
    });

    it("rejects reserved slugs case-insensitively and overly long slugs", async () => {
      const agent = request.agent(app);
      await agent.post("/api/auth/register").send({
        name: "Validator User",
        email: "validator@example.com",
        password: "password123",
      });

      for (const slug of [
        "API",
        "Health",
        "Auth",
        "Dashboard",
        "Analytics",
        "Login",
        "Register",
        "Logout",
        "a".repeat(33),
      ]) {
        const res = await agent.post("/api/create").send({
          url: "https://example.com/test",
          slug,
        });
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
      }
    });
  });

  describe("Auth Zod validation & NoSQL injection protection", () => {
    it("rejects NoSQL injection objects and invalid fields on /api/auth/register with 400", async () => {
      const badPayloads = [
        { name: { $gt: "" }, email: "a@b.com", password: "password123" },
        { name: "Alice", email: { $ne: null }, password: "password123" },
        { name: "Alice", email: "a@b.com", password: { $ne: "" } },
        { name: "   ", email: "a@b.com", password: "password123" },
        { name: "A".repeat(101), email: "a@b.com", password: "password123" },
      ];

      for (const payload of badPayloads) {
        const res = await request(app).post("/api/auth/register").send(payload);
        expect(res.status).toBe(400);
        expect(res.body.success).toBe(false);
      }
    });

    it("rejects NoSQL injection objects and malformed credentials on /api/auth/login with generic 401", async () => {
      const badLogins = [
        { email: { $ne: null }, password: { $ne: null } },
        { email: "not-an-email", password: "password123" },
        { email: "alice@example.com", password: "" },
        { email: "alice@example.com", password: 123456 },
      ];

      for (const payload of badLogins) {
        const res = await request(app).post("/api/auth/login").send(payload);
        expect(res.status).toBe(401);
        expect(res.body).toEqual({
          success: false,
          message: "Invalid credentials",
        });
      }
    });
  });

  describe("CORS & Security Headers", () => {
    it("allows configured FRONTEND_URL with credentials and blocks untrusted origins", async () => {
      const allowedRes = await request(app)
        .get("/health")
        .set("Origin", "http://localhost:5173");

      expect(allowedRes.status).toBe(200);
      expect(allowedRes.headers["access-control-allow-origin"]).toBe("http://localhost:5173");
      expect(allowedRes.headers["access-control-allow-credentials"]).toBe("true");
      expect(allowedRes.headers["referrer-policy"]).toBe("no-referrer");

      const blockedRes = await request(app)
        .get("/health")
        .set("Origin", "https://evil.example.com");

      expect(blockedRes.headers["access-control-allow-origin"]).toBeUndefined();
    });

    it("blocks state-changing requests from untrusted Origin or Referer with 403 (CSRF protection)", async () => {
      const badOriginRes = await request(app)
        .post("/api/create")
        .set("Origin", "https://evil.example.com")
        .send({ url: "https://example.com/csrf-test" });

      expect(badOriginRes.status).toBe(403);
      expect(badOriginRes.body).toEqual({
        success: false,
        message: "Cross-origin request blocked",
      });

      const badRefererRes = await request(app)
        .post("/api/auth/logout")
        .set("Referer", "https://evil.example.com/attack.html");

      expect(badRefererRes.status).toBe(403);
      expect(badRefererRes.body.message).toBe("Cross-origin request blocked");

      const malformedRefererRes = await request(app)
        .post("/api/auth/logout")
        .set("Referer", "not-a-valid-url");

      expect(malformedRefererRes.status).toBe(403);

      const secFetchCrossSiteRes = await request(app)
        .post("/api/auth/logout")
        .set("Sec-Fetch-Site", "cross-site");

      expect(secFetchCrossSiteRes.status).toBe(403);
      expect(secFetchCrossSiteRes.body.message).toBe("Cross-origin request blocked");

      const allowedOriginRes = await request(app)
        .post("/api/create")
        .set("Origin", "http://localhost:5173")
        .send({ url: "https://example.com/allowed-origin" });

      expect(allowedOriginRes.status).toBe(201);
    });

    it("returns 404 JSON on /api root and /api/create GET without hitting /:shortUrl", async () => {
      const apiRootRes = await request(app).get("/api");
      expect(apiRootRes.status).toBe(404);
      expect(apiRootRes.body).toEqual({
        success: false,
        message: "Route not found",
      });

      const getCreateRes = await request(app).get("/api/create");
      expect(getCreateRes.status).toBe(404);
      expect(getCreateRes.body).toEqual({
        success: false,
        message: "Route not found",
      });
    });
  });

  describe("Open Redirect Defense-in-Depth", () => {
    it("isSafeRedirectTarget blocks protocol-relative, backslash, credential, control-char, and non-HTTP(S) URLs", () => {
      expect(isSafeRedirectTarget("https://example.com/path")).toBe(true);
      expect(isSafeRedirectTarget("http://example.com:8080/path")).toBe(true);
      expect(isSafeRedirectTarget("//evil.com")).toBe(false);
      expect(isSafeRedirectTarget("/\\evil.com")).toBe(false);
      expect(isSafeRedirectTarget("javascript:alert(1)")).toBe(false);
      expect(isSafeRedirectTarget("data:text/html,<script>alert(1)</script>")).toBe(false);
      expect(isSafeRedirectTarget("https://user:pass@evil.com")).toBe(false);
      expect(isSafeRedirectTarget("https://example.com\r\n")).toBe(false);
      expect(isSafeRedirectTarget(" https://example.com")).toBe(false);
      expect(isSafeRedirectTarget("http://localhost:3000/loop")).toBe(false);
    });

    it("returns 400 instead of 500 on malformed percent-encoded redirect paths", async () => {
      const res = await request(app).get("/%c0%af");
      expect(res.status).toBe(400);
      expect(res.body.success).toBe(false);
    });

    it("refuses to redirect if stored MongoDB document has an unsafe full_url", async () => {
      await ShortUrl.create({
        full_url: "//evil.com/phish",
        short_url: "badredir1",
      });

      const res = await request(app).get("/badredir1");
      expect(res.status).toBe(404);
      expect(res.headers.location).toBeUndefined();
    });
  });
});
