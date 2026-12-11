import { env } from "./config/env.js";
import { connectMongo, disconnectMongo } from "./config/mongo.config.js";
import app from "./app.js";

let server;

async function startServer() {
  await connectMongo();

  server = app.listen(env.PORT, () => {
    console.log(`Server listening on ${env.APP_URL} (env: ${env.NODE_ENV})`);
  });
}

async function shutdown(signal) {
  console.log(`Received ${signal}. Shutting down gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectMongo();
  process.exit(0);
}

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));

startServer().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
