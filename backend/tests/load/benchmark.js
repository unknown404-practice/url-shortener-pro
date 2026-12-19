import autocannon from "autocannon";
import { env } from "../../src/config/env.js";
import { connectMongo, disconnectMongo } from "../../src/config/mongo.config.js";
import { disconnectRedis, ensureConnected, getRedisClient } from "../../src/config/redis.config.js";
import app from "../../src/app.js";
import { invalidateCachedUrl } from "../../src/services/cache.service.js";
import { createShortUrlWithoutUser } from "../../src/services/shortUrl.service.js";

function parseArgs(argv) {
  const args = {
    connections: 100,
    duration: 30,
    quick: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--quick") {
      args.quick = true;
      args.duration = 5;
    } else if (token === "--connections" && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (Number.isFinite(n) && n > 0) args.connections = Math.floor(n);
    } else if (token === "--duration" && argv[i + 1]) {
      const n = Number(argv[++i]);
      if (Number.isFinite(n) && n > 0) args.duration = Math.floor(n);
    }
  }

  return args;
}

function runAutocannon({ title, url, connections, duration }) {
  return new Promise((resolve, reject) => {
    const instance = autocannon(
      {
        title,
        url,
        connections,
        duration,
        pipelining: 1,
        headers: {
          "user-agent": "autocannon-benchmark/1.0",
        },
      },
      (err, result) => {
        if (err) return reject(err);
        return resolve(result);
      }
    );

    autocannon.track(instance, { renderProgressBar: true });
  });
}

function formatResultRow(label, result) {
  const p95 = result.latency.p97_5 ?? result.latency.p99;
  return {
    Scenario: label,
    "Req/sec (avg)": Math.round(result.requests.average),
    "Latency Avg (ms)": Number(result.latency.average.toFixed(2)),
    "Latency p97.5 (ms)": Number(p95.toFixed(2)),
    "Latency p99 (ms)": Number(result.latency.p99.toFixed(2)),
    "2xx/3xx": result["2xx"] + result["3xx"],
    Errors: result.errors + result.timeouts,
  };
}

async function main() {
  const options = parseArgs(process.argv.slice(2));
  await connectMongo();

  const server = await new Promise((resolve) => {
    const s = app.listen(0, "127.0.0.1", () => resolve(s));
  });

  const { port } = server.address();
  const baseUrl = `http://127.0.0.1:${port}`;
  const created = await createShortUrlWithoutUser("https://example.com/benchmark-target");
  const slug = created.short_url;
  const targetUrl = `${baseUrl}/${slug}`;

  console.log(`\nBenchmarking ${targetUrl}`);
  console.log(`Connections: ${options.connections}, Duration: ${options.duration}s per phase (ENV: ${env.NODE_ENV})\n`);

  // Phase 1: Uncached MongoDB-only redirect (Redis disconnected/bypassed)
  await invalidateCachedUrl(slug);
  await disconnectRedis();

  // Temporarily make Redis client refuse reconnection by disconnecting; ensureConnected fails open to MongoDB.
  const mongoOnlyResult = await runAutocannon({
    title: "MongoDB-only Redirect (Uncached)",
    url: targetUrl,
    connections: options.connections,
    duration: options.duration,
  });

  // Phase 2: Redis LFU Cache-Aside redirect (warm cache first)
  const redisClient = getRedisClient();
  const redisReady = await ensureConnected(redisClient);
  if (!redisReady) {
    console.warn("Redis is not reachable; skipping Redis LFU cached benchmark phase.");
  }

  let redisCachedResult = null;
  if (redisReady) {
    // Trigger one cache-miss redirect to populate Redis LFU cache
    await fetch(targetUrl, { redirect: "manual" });
    redisCachedResult = await runAutocannon({
      title: "Redis LFU Cache-Aside Redirect (Cached)",
      url: targetUrl,
      connections: options.connections,
      duration: options.duration,
    });
  }

  const rows = [formatResultRow("MongoDB-only (Uncached)", mongoOnlyResult)];
  if (redisCachedResult) {
    rows.push(formatResultRow("Redis LFU Cache-Aside", redisCachedResult));
  }

  console.log("\n=== Benchmark Summary ===");
  console.table(rows);

  await new Promise((resolve) => server.close(resolve));
  await new Promise((resolve) => setTimeout(resolve, 250));
  await Promise.all([disconnectMongo(), disconnectRedis()]);
}

main().catch((err) => {
  console.error("Benchmark failed:", err);
  process.exit(1);
});
