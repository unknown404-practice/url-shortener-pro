import crypto from "crypto";
import { describe, it, expect, beforeAll, beforeEach, afterAll, vi } from "vitest";
import request from "supertest";

let app;
let connectMongo;
let disconnectMongo;
let User;
let signToken;

beforeAll(async () => {
  process.env.NODE_ENV = "test";
  process.env.MONGO_URI = process.env.MONGO_URI || "mongodb://localhost:27017/url_shortener_test";
  process.env.JWT_SECRET = process.env.JWT_SECRET || "test_secret_key_16_chars_min";

  const mongoMod = await import("../src/config/mongo.config.js");
  connectMongo = mongoMod.connectMongo;
  disconnectMongo = mongoMod.disconnectMongo;
  await connectMongo();

  const userMod = await import("../src/models/user.model.js");
  User = userMod.User;

  const jwtMod = await import("../src/utils/jwt.js");
  signToken = jwtMod.signToken;

  const appMod = await import("../src/app.js");
  app = appMod.default;
});

beforeEach(async () => {
  await User.deleteMany({});
});

afterAll(async () => {
  if (User) {
    await User.deleteMany({});
  }
  if (disconnectMongo) {
    await disconnectMongo();
  }
});

describe("Auth API", () => {
  it("POST /api/auth/register creates user, hashes password, sets Gravatar and httpOnly cookie", async () => {
    const res = await request(app).post("/api/auth/register").send({
      name: "Alice Doe",
      email: "Alice@Example.com",
      password: "password123",
    });

    expect(res.status).toBe(201);
    expect(res.body.user).toBeDefined();
    expect(res.body.user.name).toBe("Alice Doe");
    expect(res.body.user.email).toBe("alice@example.com");
    expect(res.body.user.password).toBeUndefined();

    const expectedHash = crypto.createHash("md5").update("alice@example.com").digest("hex");
    expect(res.body.user.avatar).toBe(`https://www.gravatar.com/avatar/${expectedHash}?d=mp`);

    const setCookie = res.headers["set-cookie"]?.[0] || "";
    expect(setCookie).toContain("accessToken=");
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");

    const dbUser = await User.findOne({ email: "alice@example.com" }).select("+password");
    expect(dbUser).not.toBeNull();
    expect(dbUser.password).not.toBe("password123");
    expect(dbUser.password.startsWith("$2")).toBe(true);
  });

  it("POST /api/auth/register returns 409 for duplicate email (case-insensitive)", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Alice",
      email: "alice@example.com",
      password: "password123",
    });

    const dupRes = await request(app).post("/api/auth/register").send({
      name: "Alice 2",
      email: "  ALICE@example.com ",
      password: "password123",
    });

    expect(dupRes.status).toBe(409);
    expect(dupRes.body.success).toBe(false);
  });

  it("POST /api/auth/register returns 400 on invalid input", async () => {
    const missingName = await request(app).post("/api/auth/register").send({
      email: "a@b.com",
      password: "password123",
    });
    expect(missingName.status).toBe(400);

    const badEmail = await request(app).post("/api/auth/register").send({
      name: "Alice",
      email: "not-an-email",
      password: "password123",
    });
    expect(badEmail.status).toBe(400);

    const shortPw = await request(app).post("/api/auth/register").send({
      name: "Alice",
      email: "alice@example.com",
      password: "123",
    });
    expect(shortPw.status).toBe(400);
  });

  it("POST /api/auth/login sets httpOnly cookie on valid credentials (case-insensitive email)", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Bob",
      email: "bob@example.com",
      password: "secretPassword",
    });

    const res = await request(app).post("/api/auth/login").send({
      email: "BOB@example.com",
      password: "secretPassword",
    });

    expect(res.status).toBe(200);
    expect(res.body.user.email).toBe("bob@example.com");
    expect(res.body.user.password).toBeUndefined();

    const setCookie = res.headers["set-cookie"]?.[0] || "";
    expect(setCookie).toContain("accessToken=");
    expect(setCookie).toContain("HttpOnly");
  });

  it("POST /api/auth/login blocks email enumeration with identical generic 401 message", async () => {
    await request(app).post("/api/auth/register").send({
      name: "Carol",
      email: "carol@example.com",
      password: "correctPassword",
    });

    const missingUserRes = await request(app).post("/api/auth/login").send({
      email: "nobody@example.com",
      password: "anyPassword",
    });

    const wrongPwRes = await request(app).post("/api/auth/login").send({
      email: "carol@example.com",
      password: "wrongPassword",
    });

    const emptyBodyRes = await request(app).post("/api/auth/login").send({});

    expect(missingUserRes.status).toBe(401);
    expect(wrongPwRes.status).toBe(401);
    expect(emptyBodyRes.status).toBe(401);

    expect(missingUserRes.body).toEqual({ success: false, message: "Invalid credentials" });
    expect(wrongPwRes.body).toEqual({ success: false, message: "Invalid credentials" });
    expect(emptyBodyRes.body).toEqual({ success: false, message: "Invalid credentials" });
  });

  it("GET /api/auth/me returns current user when authenticated and 401 when unauthenticated", async () => {
    const unauthRes = await request(app).get("/api/auth/me");
    expect(unauthRes.status).toBe(401);

    const badCookieRes = await request(app)
      .get("/api/auth/me")
      .set("Cookie", ["accessToken=not.a.valid.jwt"]);
    expect(badCookieRes.status).toBe(401);

    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({
      name: "Dave",
      email: "dave@example.com",
      password: "password123",
    });

    const meRes = await agent.get("/api/auth/me");
    expect(meRes.status).toBe(200);
    expect(meRes.body.user.email).toBe("dave@example.com");
    expect(meRes.body.user.password).toBeUndefined();
  });

  it("GET /api/auth/me returns 401 if token belongs to a deleted user", async () => {
    const user = await User.create({
      name: "Ghost",
      email: "ghost@example.com",
      password: "password123",
    });
    const token = signToken({ id: user._id.toString() });
    await User.deleteOne({ _id: user._id });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", [`accessToken=${token}`]);

    expect(res.status).toBe(401);
  });

  it("GET /api/auth/me returns 401 if token payload id is not a valid ObjectId", async () => {
    const token = signToken({ id: "not-a-valid-objectid" });

    const res = await request(app)
      .get("/api/auth/me")
      .set("Cookie", [`accessToken=${token}`]);

    expect(res.status).toBe(401);
  });

  it("POST /api/auth/register handles concurrent duplicate registrations with 201 and 409", async () => {
    await User.init();

    const payload = {
      name: "Concurrent User",
      email: "race@example.com",
      password: "password123",
    };

    const [res1, res2] = await Promise.all([
      request(app).post("/api/auth/register").send(payload),
      request(app).post("/api/auth/register").send(payload),
    ]);

    const statuses = [res1.status, res2.status].sort((a, b) => a - b);
    expect(statuses).toEqual([201, 409]);
  });

  it("POST /api/auth/logout clears accessToken cookie and invalidates subsequent /me requests", async () => {
    const agent = request.agent(app);
    await agent.post("/api/auth/register").send({
      name: "Eve",
      email: "eve@example.com",
      password: "password123",
    });

    const logoutRes = await agent.post("/api/auth/logout");
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.body).toEqual({ message: "Logged out" });

    const setCookie = logoutRes.headers["set-cookie"]?.[0] || "";
    expect(setCookie).toContain("accessToken=;");
    expect(setCookie).toContain("HttpOnly");

    const meAfterLogout = await agent.get("/api/auth/me");
    expect(meAfterLogout.status).toBe(401);
  });

  it("cookie.config.js sets secure: true and sameSite: 'none' when NODE_ENV=production", async () => {
    const prevEnv = process.env.NODE_ENV;
    try {
      process.env.NODE_ENV = "production";
      vi.resetModules();
      const prodCookieMod = await import("../src/config/cookie.config.js");
      expect(prodCookieMod.cookieOptions.httpOnly).toBe(true);
      expect(prodCookieMod.cookieOptions.secure).toBe(true);
      expect(prodCookieMod.cookieOptions.sameSite).toBe("none");
      expect(prodCookieMod.clearCookieOptions.secure).toBe(true);
      expect(prodCookieMod.clearCookieOptions.sameSite).toBe("none");
    } finally {
      process.env.NODE_ENV = prevEnv;
      vi.resetModules();
    }
  });

  it("rejects passwords exceeding 72 characters on register (400) and login (401)", async () => {
    const longPassword = "a".repeat(73);

    const regRes = await request(app).post("/api/auth/register").send({
      name: "Long Pass",
      email: "longpass@example.com",
      password: longPassword,
    });
    expect(regRes.status).toBe(400);

    const loginRes = await request(app).post("/api/auth/login").send({
      email: "longpass@example.com",
      password: longPassword,
    });
    expect(loginRes.status).toBe(401);
    expect(loginRes.body).toEqual({ success: false, message: "Invalid credentials" });
  });

  it("blocks JWT crypto forgery attacks (alg:none, kid=/dev/null, and non-HS256 algorithms)", async () => {
    const user = await User.create({
      name: "Target",
      email: "target-jwt@example.com",
      password: "password123",
    });
    const b64url = (obj) => Buffer.from(JSON.stringify(obj)).toString("base64url");
    const payloadB64 = b64url({ id: user._id.toString() });

    const algNoneToken = `${b64url({ alg: "none", typ: "JWT" })}.${payloadB64}.`;
    const algNoneUpperToken = `${b64url({ alg: "None", typ: "JWT" })}.${payloadB64}.`;

    const cryptoMod = await import("crypto");
    const kidHeaderB64 = b64url({
      alg: "HS256",
      typ: "JWT",
      kid: "../../../../../../../dev/null",
    });
    const kidSig = cryptoMod.default
      .createHmac("sha256", "")
      .update(`${kidHeaderB64}.${payloadB64}`)
      .digest("base64url");
    const kidNullToken = `${kidHeaderB64}.${payloadB64}.${kidSig}`;

    for (const forged of [algNoneToken, algNoneUpperToken, kidNullToken]) {
      const res = await request(app)
        .get("/api/auth/me")
        .set("Cookie", [`accessToken=${forged}`]);
      expect(res.status).toBe(401);
    }
  });

  it("returns 401 Invalid credentials instead of 500 when a user document lacks a password hash", async () => {
    await User.collection.insertOne({
      name: "Shared DB User",
      email: "nopass@example.com",
    });

    const res = await request(app).post("/api/auth/login").send({
      email: "nopass@example.com",
      password: "password123",
    });

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      message: "Invalid credentials",
    });
  });
});
