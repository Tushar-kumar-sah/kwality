"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.adminRouter = void 0;
const express_1 = require("express");
const pool_1 = require("../db/pool");
const dispatchEngine_1 = require("../services/dispatchEngine");
const orderCreator_1 = require("../services/orderCreator");
const orderRepo_1 = require("../services/orderRepo");
const auth_1 = require("../utils/auth");
exports.adminRouter = (0, express_1.Router)();
exports.adminRouter.use(auth_1.requireAdminKey);
/**
 * POST /admin/orders — Creates a fake order for dispatch & cold-chain testing
 */
exports.adminRouter.post("/orders", async (req, res) => {
    try {
        const parsed = orderCreator_1.createOrderSchema.safeParse(req.body);
        if (!parsed.success) {
            res.status(400).json({
                error: "Invalid order payload",
                details: parsed.error.flatten(),
            });
            return;
        }
        const order = await (0, orderCreator_1.createInboundOrder)(parsed.data);
        const snapshot = await (0, dispatchEngine_1.runDispatchTick)();
        res.status(201).json({
            ok: true,
            order,
            dispatchSnapshot: snapshot,
        });
    }
    catch (err) {
        console.error("[Admin] POST /orders error:", err);
        res.status(500).json({
            error: err instanceof Error ? err.message : "Failed to create test order",
        });
    }
});
/**
 * POST /admin/dispatch/run — Force an immediate dispatch cycle
 */
exports.adminRouter.post("/dispatch/run", async (_req, res) => {
    try {
        const snapshot = await (0, dispatchEngine_1.runDispatchTick)();
        res.json({ ok: true, snapshot });
    }
    catch (err) {
        console.error("[Admin] POST /dispatch/run error:", err);
        res.status(500).json({ error: "Dispatch tick failed" });
    }
});
/**
 * GET /admin/dispatch/debug — Full Hungarian cost matrix, batch checks & assignments
 */
exports.adminRouter.get("/dispatch/debug", async (_req, res) => {
    try {
        const snapshot = (0, dispatchEngine_1.getLatestDebugSnapshot)() ?? (await (0, dispatchEngine_1.runDispatchTick)());
        res.json({ ok: true, snapshot });
    }
    catch (err) {
        console.error("[Admin] GET /dispatch/debug error:", err);
        res.status(500).json({ error: "Failed to read dispatch debug state" });
    }
});
/**
 * GET /admin/riders/live — Owner live map view (branches, riders, active orders)
 */
exports.adminRouter.get("/riders/live", async (_req, res) => {
    try {
        const [branches, riderRes, orderRes, anomalyRes] = await Promise.all([
            (0, orderRepo_1.listBranches)(),
            pool_1.pool.query(`SELECT * FROM riders WHERE is_active = TRUE ORDER BY employee_code ASC`),
            pool_1.pool.query(`SELECT o.*,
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
          WHERE o.status <> 'CANCELLED'
          ORDER BY o.placed_at DESC
          LIMIT 40`),
            pool_1.pool.query(`SELECT id, rider_id, lat, lng, speed_mph, rejection_reason, recorded_at
           FROM rider_locations_log
          WHERE accepted = FALSE
          ORDER BY recorded_at DESC
          LIMIT 15`),
        ]);
        const orders = await (0, orderRepo_1.hydrateOrders)(orderRes.rows);
        res.json({
            branches,
            riders: riderRes.rows.map(orderRepo_1.mapRiderRow),
            orders,
            locationAnomalies: anomalyRes.rows,
        });
    }
    catch (err) {
        console.error("[Admin] GET /riders/live error:", err);
        res.status(500).json({ error: "Failed to load live fleet view" });
    }
});
//# sourceMappingURL=admin.js.map