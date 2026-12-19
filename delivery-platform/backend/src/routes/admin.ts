import { Router } from "express";
import { pool } from "../db/pool";
import {
  getLatestDebugSnapshot,
  runDispatchTick,
} from "../services/dispatchEngine";
import { createInboundOrder, createOrderSchema } from "../services/orderCreator";
import { hydrateOrders, listBranches, mapRiderRow } from "../services/orderRepo";
import { requireAdminKey } from "../utils/auth";

export const adminRouter = Router();
adminRouter.use(requireAdminKey);

/**
 * POST /admin/orders — Creates a fake order for dispatch & cold-chain testing
 */
adminRouter.post("/orders", async (req, res) => {
  try {
    const parsed = createOrderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({
        error: "Invalid order payload",
        details: parsed.error.flatten(),
      });
      return;
    }

    const order = await createInboundOrder(parsed.data);
    const snapshot = await runDispatchTick();

    res.status(201).json({
      ok: true,
      order,
      dispatchSnapshot: snapshot,
    });
  } catch (err) {
    console.error("[Admin] POST /orders error:", err);
    res.status(500).json({
      error: err instanceof Error ? err.message : "Failed to create test order",
    });
  }
});

/**
 * POST /admin/dispatch/run — Force an immediate dispatch cycle
 */
adminRouter.post("/dispatch/run", async (_req, res) => {
  try {
    const snapshot = await runDispatchTick();
    res.json({ ok: true, snapshot });
  } catch (err) {
    console.error("[Admin] POST /dispatch/run error:", err);
    res.status(500).json({ error: "Dispatch tick failed" });
  }
});

/**
 * GET /admin/dispatch/debug — Full Hungarian cost matrix, batch checks & assignments
 */
adminRouter.get("/dispatch/debug", async (_req, res) => {
  try {
    const snapshot = getLatestDebugSnapshot() ?? (await runDispatchTick());
    res.json({ ok: true, snapshot });
  } catch (err) {
    console.error("[Admin] GET /dispatch/debug error:", err);
    res.status(500).json({ error: "Failed to read dispatch debug state" });
  }
});

/**
 * GET /admin/riders/live — Owner live map view (branches, riders, active orders)
 */
adminRouter.get("/riders/live", async (_req, res) => {
  try {
    const [branches, riderRes, orderRes, anomalyRes] = await Promise.all([
      listBranches(),
      pool.query(`SELECT * FROM riders WHERE is_active = TRUE ORDER BY employee_code ASC`),
      pool.query(
        `SELECT o.*,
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
          LIMIT 40`
      ),
      pool.query(
        `SELECT id, rider_id, lat, lng, speed_mph, rejection_reason, recorded_at
           FROM rider_locations_log
          WHERE accepted = FALSE
          ORDER BY recorded_at DESC
          LIMIT 15`
      ),
    ]);

    const orders = await hydrateOrders(orderRes.rows);
    res.json({
      branches,
      riders: riderRes.rows.map(mapRiderRow),
      orders,
      locationAnomalies: anomalyRes.rows,
    });
  } catch (err) {
    console.error("[Admin] GET /riders/live error:", err);
    res.status(500).json({ error: "Failed to load live fleet view" });
  }
});
