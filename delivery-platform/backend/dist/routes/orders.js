"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.ordersRouter = void 0;
const express_1 = require("express");
const zod_1 = require("zod");
const dispatchConfig_1 = require("../config/dispatchConfig");
const pool_1 = require("../db/pool");
const redis_1 = require("../db/redis");
const coldChain_1 = require("../services/coldChain");
const dispatchEngine_1 = require("../services/dispatchEngine");
const orderRepo_1 = require("../services/orderRepo");
const settlement_1 = require("../services/settlement");
const stateMachine_1 = require("../services/stateMachine");
const auth_1 = require("../utils/auth");
const geo_1 = require("../utils/geo");
exports.ordersRouter = (0, express_1.Router)();
exports.ordersRouter.use(auth_1.requireRiderAuth);
const coordsSchema = zod_1.z.object({
    lat: zod_1.z.number().min(-90).max(90).optional(),
    lng: zod_1.z.number().min(-180).max(180).optional(),
});
const deliverSchema = zod_1.z.object({
    otp: zod_1.z.string().trim().length(4).optional(),
    photoDataUrl: zod_1.z.string().max(4_000_000).optional(),
    lat: zod_1.z.number().min(-90).max(90).optional(),
    lng: zod_1.z.number().min(-180).max(180).optional(),
});
function handleTransitionError(res, err) {
    if (err instanceof stateMachine_1.InvalidOrderTransitionError) {
        res.status(err.statusCode).json({ error: err.message });
        return;
    }
    console.error("[Orders] route error:", err);
    res.status(500).json({ error: "Order update failed" });
}
function paramStr(val) {
    return Array.isArray(val) ? String(val[0] || "") : String(val || "");
}
// REST fallbacks for offer accept/reject (in addition to Socket.io events)
exports.ordersRouter.post("/offers/:offerId/accept", async (req, res) => {
    const result = await (0, dispatchEngine_1.acceptOffer)({
        offerId: paramStr(req.params.offerId),
        riderId: req.rider.sub,
    });
    res.status(result.ok ? 200 : 409).json(result);
});
exports.ordersRouter.post("/offers/:offerId/reject", async (req, res) => {
    const result = await (0, dispatchEngine_1.rejectOffer)({
        offerId: paramStr(req.params.offerId),
        riderId: req.rider.sub,
    });
    res.status(result.ok ? 200 : 409).json(result);
});
/**
 * GET /orders/:id — Single order with grouped Hot/Cold/Ambient packing checklist
 */
exports.ordersRouter.get("/:id", async (req, res) => {
    try {
        const order = await (0, orderRepo_1.getOrderById)(paramStr(req.params.id));
        if (!order) {
            res.status(404).json({ error: "Order not found" });
            return;
        }
        if (order.assignedRiderId !== req.rider.sub) {
            res.status(403).json({ error: "Order is not assigned to you" });
            return;
        }
        const packing = (0, coldChain_1.buildPackingSummary)(order.items, order.orderTempType);
        // Mask delivery OTP so rider cannot read it ahead of customer handover
        const { deliveryOtp: _hiddenOtp, ...safeOrder } = order;
        res.json({ order: safeOrder, packing });
    }
    catch (err) {
        handleTransitionError(res, err);
    }
});
/**
 * POST /orders/:id/reached-restaurant
 * Enforces 100 m geofence around the assigned Kwality branch.
 */
exports.ordersRouter.post("/:id/reached-restaurant", async (req, res) => {
    try {
        const parsed = coordsSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            res.status(400).json({ error: "Invalid GPS coordinates" });
            return;
        }
        const order = await (0, orderRepo_1.getOrderById)(paramStr(req.params.id));
        if (!order || order.assignedRiderId !== req.rider.sub) {
            res.status(404).json({ error: "Assigned order not found" });
            return;
        }
        (0, stateMachine_1.assertOrderTransition)(order.status, "REACHED_RESTAURANT");
        const branch = await (0, orderRepo_1.getBranchById)(order.branchId);
        if (!branch) {
            res.status(500).json({ error: "Branch configuration missing" });
            return;
        }
        // Prefer live Redis GEO point; fall back to request coordinates when provided
        const liveLoc = await (0, redis_1.getRiderLiveLocation)(req.rider.sub);
        const lat = parsed.data.lat ?? liveLoc?.lat;
        const lng = parsed.data.lng ?? liveLoc?.lng;
        if (lat === undefined || lng === undefined) {
            res.status(400).json({ error: "GPS location required to confirm branch arrival" });
            return;
        }
        const check = (0, geo_1.isWithinGeofence)({ lat, lng }, { lat: branch.lat, lng: branch.lng }, branch.geofenceRadiusM || dispatchConfig_1.DISPATCH_CONFIG.restaurantGeofenceMeters);
        if (!check.within) {
            res.status(403).json({
                error: `Move closer to ${branch.shortName}. You are ${check.distanceMeters} m away (must be within ${branch.geofenceRadiusM} m).`,
                distanceMeters: check.distanceMeters,
                requiredMeters: branch.geofenceRadiusM,
            });
            return;
        }
        await pool_1.pool.query(`UPDATE orders
          SET status = 'REACHED_RESTAURANT',
              reached_restaurant_at = NOW(),
              geofence_arrival_verified = TRUE
        WHERE id = $1`, [order.id]);
        const updated = await (0, orderRepo_1.getOrderById)(order.id);
        if (updated)
            (0, dispatchEngine_1.emitOrderStatusUpdate)(updated);
        res.json({ ok: true, distanceMeters: check.distanceMeters, order: updated });
    }
    catch (err) {
        handleTransitionError(res, err);
    }
});
/**
 * POST /orders/:id/pickup
 */
exports.ordersRouter.post("/:id/pickup", async (req, res) => {
    try {
        const order = await (0, orderRepo_1.getOrderById)(paramStr(req.params.id));
        if (!order || order.assignedRiderId !== req.rider.sub) {
            res.status(404).json({ error: "Assigned order not found" });
            return;
        }
        (0, stateMachine_1.assertOrderTransition)(order.status, "PICKED_UP");
        await pool_1.pool.query(`UPDATE orders SET status = 'PICKED_UP', picked_up_at = NOW() WHERE id = $1`, [order.id]);
        const updated = await (0, orderRepo_1.getOrderById)(order.id);
        if (updated)
            (0, dispatchEngine_1.emitOrderStatusUpdate)(updated);
        res.json({ ok: true, order: updated });
    }
    catch (err) {
        handleTransitionError(res, err);
    }
});
/**
 * POST /orders/:id/reached-customer
 */
exports.ordersRouter.post("/:id/reached-customer", async (req, res) => {
    try {
        const order = await (0, orderRepo_1.getOrderById)(paramStr(req.params.id));
        if (!order || order.assignedRiderId !== req.rider.sub) {
            res.status(404).json({ error: "Assigned order not found" });
            return;
        }
        (0, stateMachine_1.assertOrderTransition)(order.status, "REACHED_CUSTOMER");
        await pool_1.pool.query(`UPDATE orders SET status = 'REACHED_CUSTOMER', reached_customer_at = NOW() WHERE id = $1`, [order.id]);
        const updated = await (0, orderRepo_1.getOrderById)(order.id);
        if (updated)
            (0, dispatchEngine_1.emitOrderStatusUpdate)(updated);
        res.json({ ok: true, order: updated });
    }
    catch (err) {
        handleTransitionError(res, err);
    }
});
/**
 * POST /orders/:id/deliver
 * Requires either matching 4-digit customer OTP OR proof photo data URL.
 * Flags delivery_without_geofence if rider never passed restaurant geofence check.
 * Settles earnings row immediately (100% tip to rider; KWALITY10 never reduces payout).
 */
exports.ordersRouter.post("/:id/deliver", async (req, res) => {
    try {
        const parsed = deliverSchema.safeParse(req.body ?? {});
        if (!parsed.success) {
            res.status(400).json({ error: "Invalid delivery confirmation payload" });
            return;
        }
        const order = await (0, orderRepo_1.getOrderById)(paramStr(req.params.id));
        if (!order || order.assignedRiderId !== req.rider.sub) {
            res.status(404).json({ error: "Assigned order not found" });
            return;
        }
        (0, stateMachine_1.assertOrderTransition)(order.status, "DELIVERED");
        const hasPhoto = Boolean(parsed.data.photoDataUrl && parsed.data.photoDataUrl.length > 30);
        const hasOtp = Boolean(parsed.data.otp);
        if (!hasPhoto && !hasOtp) {
            res.status(400).json({
                error: "Provide customer 4-digit OTP or proof-of-delivery photo.",
            });
            return;
        }
        if (hasOtp && !hasPhoto && parsed.data.otp !== order.deliveryOtp) {
            res.status(401).json({ error: "Incorrect customer delivery OTP." });
            return;
        }
        // Check customer geofence flag for anti-fraud audit
        const liveLoc = await (0, redis_1.getRiderLiveLocation)(req.rider.sub);
        const lat = parsed.data.lat ?? liveLoc?.lat;
        const lng = parsed.data.lng ?? liveLoc?.lng;
        let flaggedWithoutGeofence = !order.geofenceArrivalVerified;
        if (lat !== undefined && lng !== undefined) {
            const dropCheck = (0, geo_1.isWithinGeofence)({ lat, lng }, { lat: order.dropLat, lng: order.dropLng }, dispatchConfig_1.DISPATCH_CONFIG.customerGeofenceMeters);
            if (!dropCheck.within) {
                flaggedWithoutGeofence = true;
            }
        }
        await pool_1.pool.query(`UPDATE orders
          SET status = 'DELIVERED',
              delivered_at = NOW(),
              delivery_photo_url = COALESCE($2, delivery_photo_url),
              delivery_without_geofence = $3
        WHERE id = $1`, [order.id, parsed.data.photoDataUrl ?? null, flaggedWithoutGeofence]);
        await pool_1.pool.query(`UPDATE riders
          SET active_order_count = GREATEST(0, active_order_count - 1),
              status = CASE
                WHEN GREATEST(0, active_order_count - 1) = 0 THEN 'ONLINE_IDLE'::rider_status
                ELSE 'BUSY'::rider_status
              END
        WHERE id = $1`, [req.rider.sub]);
        const payout = await (0, settlement_1.settleDeliveredOrder)(order.id);
        const updated = await (0, orderRepo_1.getOrderById)(order.id);
        if (updated)
            (0, dispatchEngine_1.emitOrderStatusUpdate)(updated);
        res.json({
            ok: true,
            order: updated,
            payout,
            flaggedWithoutGeofence,
        });
    }
    catch (err) {
        handleTransitionError(res, err);
    }
});
//# sourceMappingURL=orders.js.map