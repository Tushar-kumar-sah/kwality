"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.riderRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const dispatchConfig_1 = require("../config/dispatchConfig");
const env_1 = require("../config/env");
const pool_1 = require("../db/pool");
const locationService_1 = require("../services/locationService");
const orderRepo_1 = require("../services/orderRepo");
const supply_1 = require("../services/supply");
const auth_1 = require("../utils/auth");
const geo_1 = require("../utils/geo");
exports.riderRouter = (0, express_1.Router)();
exports.riderRouter.use(auth_1.requireRiderAuth);
const statusSchema = zod_1.z.object({
    online: zod_1.z.boolean(),
    activeBranchId: zod_1.z.enum(["california-ave", "panama-ln"]).optional(),
});
const locationSchema = zod_1.z.object({
    lat: zod_1.z.number().min(-90).max(90),
    lng: zod_1.z.number().min(-180).max(180),
    accuracyM: zod_1.z.number().min(0).max(5000).optional(),
    speedMph: zod_1.z.number().min(0).max(200).optional(),
});
/**
 * GET /rider/me — Rider profile, branch hours, surge multiplier, today's summary
 */
exports.riderRouter.get("/me", async (req, res) => {
    try {
        const riderId = req.rider.sub;
        const rider = await (0, orderRepo_1.getRiderById)(riderId);
        if (!rider) {
            res.status(404).json({ error: "Rider not found" });
            return;
        }
        const branches = await (0, orderRepo_1.listBranches)();
        const now = new Date();
        const clock = (0, geo_1.getBakersfieldNow)(now);
        const todayRes = await pool_1.pool.query(`SELECT COALESCE(SUM(total_payout_usd), 0) AS total,
              COALESCE(SUM(tip_usd), 0) AS tips,
              COUNT(*)::int AS orders
         FROM earnings
        WHERE rider_id = $1
          AND (settled_at AT TIME ZONE 'America/Los_Angeles')::date =
              (NOW() AT TIME ZONE 'America/Los_Angeles')::date`, [riderId]);
        const activeBranchId = rider.activeBranchId || rider.homeBranchId;
        const demandRes = await pool_1.pool.query(`SELECT branch_id, COUNT(*)::int AS cnt
         FROM orders
        WHERE status IN ('CREATED','ASSIGNED','OFFER_REJECTED','OFFER_EXPIRED','ACCEPTED','REACHED_RESTAURANT')
        GROUP BY branch_id`);
        const supplyRes = await pool_1.pool.query(`SELECT COALESCE(active_branch_id, home_branch_id) AS branch_id, COUNT(*)::int AS cnt
         FROM riders
        WHERE status = 'ONLINE_IDLE' AND is_active = TRUE
        GROUP BY 1`);
        const demandMap = new Map();
        for (const r of demandRes.rows)
            demandMap.set(String(r.branch_id), Number(r.cnt));
        const supplyMap = new Map();
        for (const r of supplyRes.rows)
            supplyMap.set(String(r.branch_id), Number(r.cnt));
        const branchStatuses = branches.map((b) => {
            const surge = (0, supply_1.computeBranchSurge)(b.id, demandMap.get(b.id) ?? 0, supplyMap.get(b.id) ?? 0, now);
            return {
                ...b,
                isOpenNow: (0, geo_1.isBranchOpen)(b.id, now),
                hoursLabel: dispatchConfig_1.BRANCH_OPERATING_HOURS[b.id].label,
                surgeMultiplier: surge.multiplier,
                surgeReasons: surge.reasons,
            };
        });
        res.json({
            rider,
            bakersfieldTime: clock.formattedTime,
            kitchenOpenNow: (0, geo_1.isAnyBranchOpen)(now),
            allowOffHoursDev: env_1.env.isDev && env_1.env.allowOffHoursDev,
            activeBranchId,
            branches: branchStatuses,
            today: {
                totalPayoutUsd: Number(todayRes.rows[0]?.total || 0),
                tipsUsd: Number(todayRes.rows[0]?.tips || 0),
                ordersCount: Number(todayRes.rows[0]?.orders || 0),
            },
        });
    }
    catch (err) {
        console.error("[Rider] /me error:", err);
        res.status(500).json({ error: "Failed to load rider profile" });
    }
});
/**
 * POST /rider/status — Toggle online/offline with hours-aware guard (11 AM - 10:30 PM PT)
 */
exports.riderRouter.post("/status", async (req, res) => {
    try {
        const parsed = statusSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Invalid status payload" });
            return;
        }
        const riderId = req.rider.sub;
        const rider = await (0, orderRepo_1.getRiderById)(riderId);
        if (!rider) {
            res.status(404).json({ error: "Rider not found" });
            return;
        }
        const nextBranch = parsed.data.activeBranchId ?? rider.activeBranchId ?? rider.homeBranchId;
        if (parsed.data.online) {
            const openNow = (0, geo_1.isAnyBranchOpen)();
            if (!openNow) {
                res.status(409).json({
                    error: "Kitchen closed. You can go online during Kwality Bakersfield hours (11:00 AM - 10:30 PM PT).",
                    kitchenClosed: true,
                });
                return;
            }
            const nextStatus = rider.activeOrderCount > 0 ? "BUSY" : "ONLINE_IDLE";
            await pool_1.pool.query(`UPDATE riders SET status = $2, active_branch_id = $3 WHERE id = $1`, [riderId, nextStatus, nextBranch]);
        }
        else {
            if (rider.activeOrderCount > 0) {
                res.status(409).json({
                    error: "Finish active delivery before going offline.",
                });
                return;
            }
            await pool_1.pool.query(`UPDATE riders SET status = 'OFFLINE', active_branch_id = $2 WHERE id = $1`, [riderId, nextBranch]);
        }
        const updated = await (0, orderRepo_1.getRiderById)(riderId);
        res.json({ ok: true, rider: updated });
    }
    catch (err) {
        console.error("[Rider] /status error:", err);
        res.status(500).json({ error: "Failed to update rider status" });
    }
});
/**
 * POST /rider/location — 5s live GPS ping into Redis GEO + audit log
 */
exports.riderRouter.post("/location", async (req, res) => {
    try {
        const parsed = locationSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({ error: "Invalid GPS payload" });
            return;
        }
        const result = await (0, locationService_1.recordRiderLocationPing)({
            riderId: req.rider.sub,
            lat: parsed.data.lat,
            lng: parsed.data.lng,
            accuracyM: parsed.data.accuracyM,
            reportedSpeedMph: parsed.data.speedMph,
        });
        res.status(result.accepted ? 200 : 422).json(result);
    }
    catch (err) {
        console.error("[Rider] /location error:", err);
        res.status(500).json({ error: "Failed to record location" });
    }
});
/**
 * GET /rider/active — Current pending offer (if any) and active assigned orders
 */
exports.riderRouter.get("/active", async (req, res) => {
    try {
        const riderId = req.rider.sub;
        const offerRes = await pool_1.pool.query(`SELECT f.*, o.order_number, o.branch_id, o.order_temp_type,
              o.cold_melt_limit_minutes, o.drop_address, o.tip_usd AS ord_tip,
              o.payout_bump_usd AS ord_bump,
              b.short_name AS branch_short_name,
              (SELECT COALESCE(SUM(oi.quantity), 0)::int FROM order_items oi WHERE oi.order_id = o.id) AS items_count
         FROM offers f
         JOIN orders o ON o.id = f.order_id
         JOIN branches b ON b.id = o.branch_id
        WHERE f.rider_id = $1 AND f.status = 'PENDING' AND f.expires_at > NOW()
        ORDER BY f.created_at DESC
        LIMIT 1`, [riderId]);
        const activeRes = await pool_1.pool.query(`SELECT o.*,
              c.full_name AS customer_name,
              c.phone AS customer_phone,
              b.name AS branch_name,
              b.short_name AS branch_short_name,
              b.address AS branch_address,
              b.phone AS branch_phone,
              b.lat AS branch_lat,
              b.lng AS branch_lng
         FROM orders o
         JOIN customers c ON c.id = o.customer_id
         JOIN branches b ON b.id = o.branch_id
        WHERE o.assigned_rider_id = $1
          AND o.status IN ('ACCEPTED','REACHED_RESTAURANT','PICKED_UP','REACHED_CUSTOMER')
        ORDER BY o.accepted_at ASC NULLS LAST`, [riderId]);
        const activeOrders = await (0, orderRepo_1.hydrateOrders)(activeRes.rows);
        const rawOffer = offerRes.rows[0];
        const pendingOffer = rawOffer
            ? {
                offerId: String(rawOffer.id),
                orderId: String(rawOffer.order_id),
                orderNumber: String(rawOffer.order_number),
                branchId: rawOffer.branch_id,
                branchName: String(rawOffer.branch_short_name),
                orderTempType: rawOffer.order_temp_type,
                coldMeltLimitMinutes: rawOffer.cold_melt_limit_minutes
                    ? Number(rawOffer.cold_melt_limit_minutes)
                    : null,
                itemsCount: Number(rawOffer.items_count || 0),
                pickupMiles: Number(rawOffer.pickup_miles),
                dropMiles: Number(rawOffer.drop_miles),
                dropAddress: String(rawOffer.drop_address),
                estimatedPayoutUsd: Number(rawOffer.estimated_payout_usd),
                tipUsd: Number(rawOffer.tip_usd),
                retryBumpUsd: Number(rawOffer.payout_bump_usd),
                expiresAt: new Date(rawOffer.expires_at).toISOString(),
            }
            : null;
        res.json({ pendingOffer, activeOrders });
    }
    catch (err) {
        console.error("[Rider] /active error:", err);
        res.status(500).json({ error: "Failed to load active assignments" });
    }
});
/**
 * GET /rider/earnings?range=day|week — Per-order payout breakdown & totals
 */
exports.riderRouter.get("/earnings", async (req, res) => {
    try {
        const riderId = req.rider.sub;
        const range = req.query.range === "week" ? "week" : "day";
        const whereTime = range === "day"
            ? `(e.settled_at AT TIME ZONE 'America/Los_Angeles')::date = (NOW() AT TIME ZONE 'America/Los_Angeles')::date`
            : `e.settled_at >= NOW() - INTERVAL '7 days'`;
        const { rows } = await pool_1.pool.query(`SELECT e.*, o.order_number, o.order_temp_type, o.promo_code, o.promo_discount_usd,
              b.short_name AS branch_name
         FROM earnings e
         JOIN orders o ON o.id = e.order_id
         JOIN branches b ON b.id = e.branch_id
        WHERE e.rider_id = $1 AND ${whereTime}
        ORDER BY e.settled_at DESC`, [riderId]);
        const incentivesRes = await pool_1.pool.query(`SELECT id, title, description, branch_id, bonus_type, amount_usd, multiplier, min_orders_target
         FROM incentives
        WHERE is_active = TRUE AND NOW() BETWEEN starts_at AND ends_at
        ORDER BY starts_at ASC`);
        const summary = rows.reduce((acc, r) => {
            acc.totalPayoutUsd += Number(r.total_payout_usd);
            acc.baseFeeUsd += Number(r.base_fee_usd);
            acc.distanceFeeUsd += Number(r.distance_fee_usd);
            acc.waitingFeeUsd += Number(r.waiting_fee_usd);
            acc.surgeBonusUsd += Number(r.surge_bonus_usd);
            acc.incentiveBonusUsd += Number(r.incentive_bonus_usd);
            acc.retryBumpUsd += Number(r.retry_bump_usd);
            acc.tipsUsd += Number(r.tip_usd);
            acc.totalMiles += Number(r.distance_miles);
            acc.ordersCount += 1;
            return acc;
        }, {
            totalPayoutUsd: 0,
            baseFeeUsd: 0,
            distanceFeeUsd: 0,
            waitingFeeUsd: 0,
            surgeBonusUsd: 0,
            incentiveBonusUsd: 0,
            retryBumpUsd: 0,
            tipsUsd: 0,
            totalMiles: 0,
            ordersCount: 0,
        });
        const round2 = (n) => Math.round(n * 100) / 100;
        res.json({
            range,
            summary: {
                totalPayoutUsd: round2(summary.totalPayoutUsd),
                baseFeeUsd: round2(summary.baseFeeUsd),
                distanceFeeUsd: round2(summary.distanceFeeUsd),
                waitingFeeUsd: round2(summary.waitingFeeUsd),
                surgeBonusUsd: round2(summary.surgeBonusUsd),
                incentiveBonusUsd: round2(summary.incentiveBonusUsd),
                retryBumpUsd: round2(summary.retryBumpUsd),
                tipsUsd: round2(summary.tipsUsd),
                totalMiles: round2(summary.totalMiles),
                ordersCount: summary.ordersCount,
            },
            history: rows.map((r) => ({
                id: String(r.id),
                orderId: String(r.order_id),
                orderNumber: String(r.order_number),
                branchId: String(r.branch_id),
                branchName: String(r.branch_name),
                orderTempType: String(r.order_temp_type),
                promoCode: r.promo_code ? String(r.promo_code) : null,
                promoDiscountUsd: Number(r.promo_discount_usd || 0),
                distanceMiles: Number(r.distance_miles),
                waitMinutes: Number(r.wait_minutes),
                baseFeeUsd: Number(r.base_fee_usd),
                distanceFeeUsd: Number(r.distance_fee_usd),
                waitingFeeUsd: Number(r.waiting_fee_usd),
                surgeBonusUsd: Number(r.surge_bonus_usd),
                incentiveBonusUsd: Number(r.incentive_bonus_usd),
                retryBumpUsd: Number(r.retry_bump_usd),
                tipUsd: Number(r.tip_usd),
                totalPayoutUsd: Number(r.total_payout_usd),
                surgeMultiplier: Number(r.surge_multiplier),
                settledAt: new Date(r.settled_at).toISOString(),
            })),
            activeIncentives: incentivesRes.rows,
        });
    }
    catch (err) {
        console.error("[Rider] /earnings error:", err);
        res.status(500).json({ error: "Failed to fetch earnings" });
    }
});
//# sourceMappingURL=rider.js.map