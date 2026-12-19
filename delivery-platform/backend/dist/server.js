"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const http_1 = __importDefault(require("http"));
const cors_1 = __importDefault(require("cors"));
const express_1 = __importDefault(require("express"));
const env_1 = require("./config/env");
const pool_1 = require("./db/pool");
const redis_1 = require("./db/redis");
const admin_1 = require("./routes/admin");
const auth_1 = require("./routes/auth");
const integrations_1 = require("./routes/integrations");
const orders_1 = require("./routes/orders");
const rider_1 = require("./routes/rider");
const dispatchEngine_1 = require("./services/dispatchEngine");
const socket_1 = require("./socket");
const app = (0, express_1.default)();
const httpServer = http_1.default.createServer(app);
app.use((0, cors_1.default)({
    origin: env_1.env.corsOrigins,
    credentials: true,
}));
app.use(express_1.default.json({ limit: "6mb" }));
// Health check
app.get("/health", async (_req, res) => {
    const [pgOk, redisOk] = await Promise.all([(0, pool_1.pingPostgres)(), (0, redis_1.pingRedis)()]);
    res.status(pgOk && redisOk ? 200 : 503).json({
        ok: pgOk && redisOk,
        service: "kwality-dispatch-backend",
        postgres: pgOk,
        redis: redisOk,
        timestamp: new Date().toISOString(),
    });
});
// Public / Rider / Integration / Admin routes
app.use("/auth", auth_1.authRouter);
app.use("/rider", rider_1.riderRouter);
app.use("/orders", orders_1.ordersRouter);
app.use("/api/integrations", integrations_1.integrationsRouter);
app.use("/admin", admin_1.adminRouter);
// Fallback error handler
app.use((err, _req, res, _next) => {
    console.error("[Server] Unhandled error:", err);
    res.status(500).json({ error: "Internal server error" });
});
(0, socket_1.createSocketServer)(httpServer);
async function bootstrap() {
    try {
        await (0, redis_1.connectRedis)();
        console.log("[Redis] Connected");
    }
    catch (err) {
        console.warn("[Redis] Initial connection failed (will keep retrying):", err instanceof Error ? err.message : err);
    }
    httpServer.listen(env_1.env.port, () => {
        console.log(`[Kwality Dispatch] Listening on http://localhost:${env_1.env.port} (${env_1.env.nodeEnv})`);
        console.log(`[Kwality Dispatch] Dispatch loop every ${env_1.env.dispatchIntervalMs}ms | Offer TTL ${env_1.env.offerTtlSeconds}s`);
    });
    // Main dispatch engine loop (10s default)
    const dispatchTimer = setInterval(() => {
        void (0, dispatchEngine_1.runDispatchTick)().catch((err) => console.error("[Dispatch] Tick failed:", err));
    }, env_1.env.dispatchIntervalMs);
    // Fast 2s offer-expiry reaper so 30s countdown feels exact
    const expiryTimer = setInterval(() => {
        void (0, dispatchEngine_1.expireStaleOffers)().catch((err) => console.error("[Dispatch] Expiry check failed:", err));
    }, 2000);
    const shutdown = async () => {
        clearInterval(dispatchTimer);
        clearInterval(expiryTimer);
        httpServer.close();
        await pool_1.pool.end().catch(() => { });
        redis_1.redis.disconnect();
        process.exit(0);
    };
    process.on("SIGINT", () => void shutdown());
    process.on("SIGTERM", () => void shutdown());
}
void bootstrap();
//# sourceMappingURL=server.js.map