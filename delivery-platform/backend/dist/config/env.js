"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.env = void 0;
const dotenv_1 = __importDefault(require("dotenv"));
dotenv_1.default.config();
const corsOrigins = (process.env.CORS_ORIGINS ||
    "http://localhost:3001,http://localhost:3000,capacitor://localhost,http://localhost")
    .split(",")
    .map((o) => o.trim())
    .filter(Boolean);
exports.env = {
    port: Number(process.env.PORT || 4000),
    nodeEnv: process.env.NODE_ENV || "development",
    isDev: (process.env.NODE_ENV || "development") !== "production",
    corsOrigins,
    databaseUrl: process.env.DATABASE_URL ||
        "postgres://kwality:kwality_dev_password@localhost:5432/kwality_dispatch",
    redisUrl: process.env.REDIS_URL || "redis://localhost:6379",
    jwtSecret: process.env.JWT_SECRET || "kwality-dev-jwt-secret-change-in-prod",
    jwtExpiresIn: process.env.JWT_EXPIRES_IN || "7d",
    integrationApiKey: process.env.INTEGRATION_API_KEY || "kwality-web-integration-dev-key",
    adminApiKey: process.env.ADMIN_API_KEY || "kwality-admin-dev-key",
    devMockOtp: process.env.DEV_MOCK_OTP || "123456",
    allowOffHoursDev: process.env.ALLOW_OFF_HOURS_DEV === "true",
    osrmBaseUrl: (process.env.OSRM_BASE_URL || "https://router.project-osrm.org").replace(/\/$/, ""),
    osrmTimeoutMs: Number(process.env.OSRM_TIMEOUT_MS || 2500),
    nominatimBaseUrl: (process.env.NOMINATIM_BASE_URL || "https://nominatim.openstreetmap.org").replace(/\/$/, ""),
    nominatimUserAgent: process.env.NOMINATIM_USER_AGENT ||
        "KwalityBakersfieldDispatch/1.0 (dispatch@kwalitybakersfield.com)",
    dispatchIntervalMs: Number(process.env.DISPATCH_INTERVAL_MS || 10000),
    offerTtlSeconds: Number(process.env.OFFER_TTL_SECONDS || 30),
};
//# sourceMappingURL=env.js.map