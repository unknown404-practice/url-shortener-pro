import Redis from "ioredis";
import { env } from "./env.js";

const SHORT_URL_PREFIX = env.NODE_ENV === "test" ? "test:shorturl:" : "shorturl:";
const DEFAULT_TTL_SECONDS = 3600;

let redisClient = null;
let connectPromise = null;
let warningLogged = false;

export function logRedisWarning(context, err) {
  if (env.NODE_ENV === "test") return;
  if (!warningLogged) {
    warningLogged = true;
    console.warn(`Redis unavailable (${context}), falling back to MongoDB:`, err?.message || err);
  }
}

export function getRedisClient() {
  if (redisClient) {
    return redisClient;
  }

  const isTest = env.NODE_ENV === "test";
  redisClient = new Redis(env.REDIS_URL, {
    lazyConnect: true,
    enableOfflineQueue: false,
    connectTimeout: isTest ? 300 : 2000,
    maxRetriesPerRequest: 1,
    retryStrategy: isTest
      ? () => null
      : (times) => Math.min(times * 500, 30000),
  });

  redisClient.on("ready", () => {
    warningLogged = false;
  });

  redisClient.on("error", (err) => {
    logRedisWarning("connection", err);
  });

  return redisClient;
}

export async function ensureConnected(client) {
  if (client.status === "ready") {
    return true;
  }
  if (connectPromise) {
    return connectPromise;
  }
  if (client.status === "wait") {
    const pending = client
      .connect()
      .then(() => client.status === "ready")
      .catch((err) => {
        logRedisWarning("connect", err);
        return false;
      })
      .finally(() => {
        if (connectPromise === pending) {
          connectPromise = null;
        }
      });
    connectPromise = pending;
    return pending;
  }
  return false;
}

export async function getCachedShortUrl(slug) {
  try {
    const client = getRedisClient();
    if (!(await ensureConnected(client))) {
      return null;
    }
    const raw = await client.get(`${SHORT_URL_PREFIX}${slug}`);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (err) {
    logRedisWarning("get", err);
    return null;
  }
}

export async function setCachedShortUrl(slug, payload) {
  try {
    const client = getRedisClient();
    if (!(await ensureConnected(client))) {
      return;
    }

    let ttlSeconds = DEFAULT_TTL_SECONDS;
    if (payload.expiresAt) {
      const remainingSeconds = Math.floor((new Date(payload.expiresAt).getTime() - Date.now()) / 1000);
      if (!Number.isFinite(remainingSeconds) || remainingSeconds <= 0) {
        return;
      }
      ttlSeconds = Math.min(DEFAULT_TTL_SECONDS, remainingSeconds);
    }

    await client.set(`${SHORT_URL_PREFIX}${slug}`, JSON.stringify(payload), "EX", ttlSeconds);
  } catch (err) {
    logRedisWarning("set", err);
  }
}

export async function deleteCachedShortUrl(slug) {
  try {
    const client = getRedisClient();
    if (!(await ensureConnected(client))) {
      return;
    }
    await client.del(`${SHORT_URL_PREFIX}${slug}`);
  } catch (err) {
    logRedisWarning("del", err);
  }
}

export async function disconnectRedis() {
  connectPromise = null;
  if (!redisClient) return;
  try {
    if (redisClient.status === "ready" || redisClient.status === "connecting") {
      await redisClient.quit();
    } else {
      redisClient.disconnect();
    }
  } catch {
    redisClient.disconnect();
  } finally {
    redisClient = null;
  }
}
