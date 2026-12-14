import { env } from "./config/env.js";
import { connectMongo, disconnectMongo } from "./config/mongo.config.js";
import { disconnectRedis } from "./config/redis.config.js";
import app from "./app.js";

let server;
let isShuttingDown = false;

async function startServer() {
  await connectMongo();

  server = app.listen(env.PORT, () => {
    const localUrl = `http://localhost:${env.PORT}`;
    console.log(`Backend ready -> ${localUrl} (${env.NODE_ENV})`);
    console.log(`Health check  -> ${localUrl}/health`);
  });
}

async function shutdown(signal) {
  if (isShuttingDown) return;
  isShuttingDown = true;

  console.log(`Received ${signal}. Shutting down gracefully...`);
  try {
    if (server) {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(resolve));
    }
    await Promise.all([disconnectMongo(), disconnectRedis()]);
  } catch (error) {
    console.error("Error during shutdown:", error);
    process.exit(1);
  }
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
