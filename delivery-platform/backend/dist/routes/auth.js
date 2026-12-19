"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.authRouter = void 0;
const crypto_1 = __importDefault(require("crypto"));
const express_1 = require("express");
const zod_1 = require("zod");
const env_1 = require("../config/env");
const pool_1 = require("../db/pool");
const redis_1 = require("../db/redis");
const orderRepo_1 = require("../services/orderRepo");
const auth_1 = require("../utils/auth");
const geo_1 = require("../utils/geo");
exports.authRouter = (0, express_1.Router)();
const sendOtpSchema = zod_1.z.object({
    phone: zod_1.z.string().trim().min(7).max(24),
});
const verifyOtpSchema = zod_1.z.object({
    phone: zod_1.z.string().trim().min(7).max(24),
    otp: zod_1.z.string().trim().length(6),
});
const otpKey = (phone) => `kwality:rider:otp:${phone}`;
/**
 * POST /auth/otp/send
 * Issues a 6-digit OTP stored in Redis (5-min TTL).
 * In dev mode, OTP is DEV_MOCK_OTP ("123456") so riders can sign in effortlessly.
 */
exports.authRouter.post("/otp/send", async (req, res) => {
    try {
        const parsed = sendOtpSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Enter a valid +1 phone number" });
            return;
        }
        const phone = (0, geo_1.normalizePhoneUS)(parsed.data.phone);
        const { rows } = await pool_1.pool.query(`SELECT id, full_name, is_active FROM riders WHERE phone = $1`, [phone]);
        if (!rows[0] || !rows[0].is_active) {
            res.status(404).json({
                error: "Phone number not registered. Contact Kwality Bakersfield dispatch.",
            });
            return;
        }
        const code = env_1.env.isDev
            ? env_1.env.devMockOtp
            : String(crypto_1.default.randomInt(100000, 999999));
        await redis_1.redis.set(otpKey(phone), code, "EX", 300);
        // In production, integrate Twilio SMS here instead of returning devHint.
        res.json({
            ok: true,
            phone,
            expiresInSeconds: 300,
            ...(env_1.env.isDev ? { devOtpHint: code } : {}),
        });
    }
    catch (err) {
        console.error("[Auth] otp/send error:", err);
        res.status(500).json({ error: "Failed to send OTP" });
    }
});
/**
 * POST /auth/otp/verify
 * Verifies the 6-digit OTP and returns a signed JWT + rider profile.
 */
exports.authRouter.post("/otp/verify", async (req, res) => {
    try {
        const parsed = verifyOtpSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Phone and 6-digit OTP are required" });
            return;
        }
        const phone = (0, geo_1.normalizePhoneUS)(parsed.data.phone);
        const provided = parsed.data.otp;
        const stored = await redis_1.redis.get(otpKey(phone));
        const isValid = (stored && stored === provided) || (env_1.env.isDev && provided === env_1.env.devMockOtp);
        if (!isValid) {
            res.status(401).json({ error: "Invalid or expired OTP" });
            return;
        }
        const { rows } = await pool_1.pool.query(`SELECT * FROM riders WHERE phone = $1 AND is_active = TRUE`, [phone]);
        if (!rows[0]) {
            res.status(404).json({ error: "Rider account not found or disabled" });
            return;
        }
        await redis_1.redis.del(otpKey(phone));
        const rider = (0, orderRepo_1.mapRiderRow)(rows[0]);
        const token = (0, auth_1.signRiderToken)({
            sub: rider.id,
            phone: rider.phone,
            name: rider.fullName,
        });
        res.json({ ok: true, token, rider });
    }
    catch (err) {
        console.error("[Auth] otp/verify error:", err);
        res.status(500).json({ error: "OTP verification failed" });
    }
});
//# sourceMappingURL=auth.js.map