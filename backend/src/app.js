import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import mongoose from "mongoose";
import { env } from "./config/env.js";
import { errorHandler } from "./middleware/errorHandler.js";
import authRoutes from "./routes/auth.route.js";
import shortUrlRoutes from "./routes/shortUrl.route.js";
import userRoutes from "./routes/user.route.js";
import { ForbiddenError, NotFoundError } from "./utils/appError.js";

const STATE_CHANGING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const ALLOWED_ORIGINS = new Set([...env.FRONTEND_URLS, env.APP_URL]);

function verifyOrigin(req, _res, next) {
  if (!STATE_CHANGING_METHODS.has(req.method)) {
    return next();
  }

  const origin = req.get("origin");
  if (origin) {
    if (!ALLOWED_ORIGINS.has(origin)) {
      return next(new ForbiddenError("Cross-origin request blocked"));
    }
    return next();
  }

  const referer = req.get("referer");
  if (referer) {
    try {
      const refererOrigin = new URL(referer).origin;
      if (!ALLOWED_ORIGINS.has(refererOrigin)) {
        return next(new ForbiddenError("Cross-origin request blocked"));
      }
      return next();
    } catch {
      return next(new ForbiddenError("Cross-origin request blocked"));
    }
  }

  if (req.get("sec-fetch-site") === "cross-site") {
    return next(new ForbiddenError("Cross-origin request blocked"));
  }

  return next();
}

export function createApp() {
  const app = express();

  app.set("trust proxy", env.TRUST_PROXY);
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });

  app.use(
    cors({
      origin: env.FRONTEND_URLS,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "16kb" }));
  app.use(express.urlencoded({ extended: true, limit: "16kb" }));
  app.use(cookieParser());
  app.use(verifyOrigin);

  app.get("/", (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(200).json({
      service: "url-shortener-pro-api",
      status: "ok",
      mongo: dbReady ? "connected" : "disconnected",
      health: dbReady ? "Healthy" : "Degraded",
    });
  });

  app.get("/health", (_req, res) => {
    const dbReady = mongoose.connection.readyState === 1;
    res.status(200).json({
      status: "ok",
      environment: env.NODE_ENV,
      mongo: dbReady ? "connected" : "disconnected",
      timestamp: new Date().toISOString(),
    });
  });

  app.use("/api/auth", authRoutes);
  app.use("/api/user", userRoutes);
  app.use("/api", (req, _res, next) => {
    const normalizedPath = req.path.replace(/\/+$/, "");
    if (
      (req.method === "POST" && normalizedPath === "/create") ||
      normalizedPath.startsWith("/urls/")
    ) {
      return next();
    }
    return next(new NotFoundError("Route not found"));
  });
  app.use("/", shortUrlRoutes);

  app.use((_req, _res, next) => {
    next(new NotFoundError("Route not found"));
  });

  app.use(errorHandler);

  return app;
}

const app = createApp();
export default app;
