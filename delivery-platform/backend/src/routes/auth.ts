import crypto from "crypto";
import { Router } from "express";
import { z } from "zod";
import { env } from "../config/env";
import { pool } from "../db/pool";
import { redis } from "../db/redis";
import { mapRiderRow } from "../services/orderRepo";
import { signRiderToken } from "../utils/auth";
import { normalizePhoneUS } from "../utils/geo";

export const authRouter = Router();

const sendOtpSchema = z.object({
  phone: z.string().trim().min(7).max(24),
});

const verifyOtpSchema = z.object({
  phone: z.string().trim().min(7).max(24),
  otp: z.string().trim().length(6),
});

const otpKey = (phone: string) => `kwality:rider:otp:${phone}`;

/**
 * POST /auth/otp/send
 * Issues a 6-digit OTP stored in Redis (5-min TTL).
 * In dev mode, OTP is DEV_MOCK_OTP ("123456") so riders can sign in effortlessly.
 */
authRouter.post("/otp/send", async (req, res) => {
  try {
    const parsed = sendOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Enter a valid +1 phone number" });
      return;
    }

    const phone = normalizePhoneUS(parsed.data.phone);
    const { rows } = await pool.query(
      `SELECT id, full_name, is_active FROM riders WHERE phone = $1`,
      [phone]
    );
    if (!rows[0] || !rows[0].is_active) {
      res.status(404).json({
        error: "Phone number not registered. Contact Kwality Bakersfield dispatch.",
      });
      return;
    }

    const code = env.isDev
      ? env.devMockOtp
      : String(crypto.randomInt(100000, 999999));

    await redis.set(otpKey(phone), code, "EX", 300);

    // In production, integrate Twilio SMS here instead of returning devHint.
    res.json({
      ok: true,
      phone,
      expiresInSeconds: 300,
      ...(env.isDev ? { devOtpHint: code } : {}),
    });
  } catch (err) {
    console.error("[Auth] otp/send error:", err);
    res.status(500).json({ error: "Failed to send OTP" });
  }
});

/**
 * POST /auth/otp/verify
 * Verifies the 6-digit OTP and returns a signed JWT + rider profile.
 */
authRouter.post("/otp/verify", async (req, res) => {
  try {
    const parsed = verifyOtpSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: "Phone and 6-digit OTP are required" });
      return;
    }

    const phone = normalizePhoneUS(parsed.data.phone);
    const provided = parsed.data.otp;

    const stored = await redis.get(otpKey(phone));
    const isValid =
      (stored && stored === provided) || (env.isDev && provided === env.devMockOtp);

    if (!isValid) {
      res.status(401).json({ error: "Invalid or expired OTP" });
      return;
    }

    const { rows } = await pool.query(
      `SELECT * FROM riders WHERE phone = $1 AND is_active = TRUE`,
      [phone]
    );
    if (!rows[0]) {
      res.status(404).json({ error: "Rider account not found or disabled" });
      return;
    }

    await redis.del(otpKey(phone));

    const rider = mapRiderRow(rows[0]);
    const token = signRiderToken({
      sub: rider.id,
      phone: rider.phone,
      name: rider.fullName,
    });

    res.json({ ok: true, token, rider });
  } catch (err) {
    console.error("[Auth] otp/verify error:", err);
    res.status(500).json({ error: "OTP verification failed" });
  }
});
