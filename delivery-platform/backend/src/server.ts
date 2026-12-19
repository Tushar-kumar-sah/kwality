import http from "http";
import cors from "cors";
import express from "express";
import { env } from "./config/env";
import { pingPostgres, pool } from "./db/pool";
import { connectRedis, pingRedis, redis } from "./db/redis";
import { adminRouter } from "./routes/admin";
import { authRouter } from "./routes/auth";
import { integrationsRouter } from "./routes/integrations";
import { ordersRouter } from "./routes/orders";
import { riderRouter } from "./routes/rider";
import { expireStaleOffers, runDispatchTick } from "./services/dispatchEngine";
import { createSocketServer } from "./socket";

const app = express();
const httpServer = http.createServer(app);

app.use(
  cors({
    origin: env.corsOrigins,
    credentials: true,
  })
);
app.use(express.json({ limit: "6mb" }));

// Health check
app.get("/health", async (_req, res) => {
  const [pgOk, redisOk] = await Promise.all([pingPostgres(), pingRedis()]);
  res.status(pgOk && redisOk ? 200 : 503).json({
    ok: pgOk && redisOk,
    service: "kwality-dispatch-backend",
    postgres: pgOk,
    redis: redisOk,
    timestamp: new Date().toISOString(),
  });
});

// Public / Rider / Integration / Admin routes
app.use("/auth", authRouter);
app.use("/rider", riderRouter);
app.use("/orders", ordersRouter);
app.use("/api/integrations", integrationsRouter);
app.use("/admin", adminRouter);

// Fallback error handler
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction
  ) => {
    console.error("[Server] Unhandled error:", err);
    res.status(500).json({ error: "Internal server error" });
  }
);

createSocketServer(httpServer);

async function bootstrap(): Promise<void> {
  try {
    await connectRedis();
    console.log("[Redis] Connected");
  } catch (err) {
    console.warn(
      "[Redis] Initial connection failed (will keep retrying):",
      err instanceof Error ? err.message : err
    );
  }

  httpServer.listen(env.port, () => {
    console.log(
      `[Kwality Dispatch] Listening on http://localhost:${env.port} (${env.nodeEnv})`
    );
    console.log(
      `[Kwality Dispatch] Dispatch loop every ${env.dispatchIntervalMs}ms | Offer TTL ${env.offerTtlSeconds}s`
    );
  });

  // Main dispatch engine loop (10s default)
  const dispatchTimer = setInterval(() => {
    void runDispatchTick().catch((err) =>
      console.error("[Dispatch] Tick failed:", err)
    );
  }, env.dispatchIntervalMs);

  // Fast 2s offer-expiry reaper so 30s countdown feels exact
  const expiryTimer = setInterval(() => {
    void expireStaleOffers().catch((err) =>
      console.error("[Dispatch] Expiry check failed:", err)
    );
  }, 2000);

  const shutdown = async () => {
    clearInterval(dispatchTimer);
    clearInterval(expiryTimer);
    httpServer.close();
    await pool.end().catch(() => {});
    redis.disconnect();
    process.exit(0);
  };

  process.on("SIGINT", () => void shutdown());
  process.on("SIGTERM", () => void shutdown());
}

void bootstrap();
