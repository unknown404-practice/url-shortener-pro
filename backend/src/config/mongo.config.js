import mongoose from "mongoose";
import { env } from "./env.js";

const MAX_RETRIES = 5;
const RETRY_DELAY_MS = 3000;
let listenersAttached = false;

function resolveDefaultDbName(mongoUri) {
  try {
    const pathname = new URL(mongoUri).pathname.replace(/^\/+/, "");
    return pathname ? undefined : "url_shortener";
  } catch {
    return undefined;
  }
}

export async function connectMongo(retries = MAX_RETRIES) {
  if (!listenersAttached) {
    listenersAttached = true;
    mongoose.connection.on("error", (err) => {
      console.error("MongoDB connection error:", err.message);
    });
    mongoose.connection.on("disconnected", () => {
      if (env.NODE_ENV !== "test") {
        console.warn("MongoDB disconnected");
      }
    });
  }

  const dbName = resolveDefaultDbName(env.MONGO_URI);

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const conn = await mongoose.connect(env.MONGO_URI, {
        serverSelectionTimeoutMS: 5000,
        ...(dbName ? { dbName } : {}),
      });
      console.log(`MongoDB connected: ${conn.connection.host}`);
      return conn;
    } catch (error) {
      console.error(`MongoDB connection attempt ${attempt}/${retries} failed:`, error.message);
      if (attempt === retries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
    }
  }
}

export async function disconnectMongo() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
