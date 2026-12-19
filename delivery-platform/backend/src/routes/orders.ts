import { Router } from "express";
import { z } from "zod";
import { DISPATCH_CONFIG } from "../config/dispatchConfig";
import { pool } from "../db/pool";
import { getRiderLiveLocation } from "../db/redis";
import { buildPackingSummary } from "../services/coldChain";
import {
  acceptOffer,
  emitOrderStatusUpdate,
  rejectOffer,
} from "../services/dispatchEngine";
import { getBranchById, getOrderById } from "../services/orderRepo";
import { settleDeliveredOrder } from "../services/settlement";
import {
  assertOrderTransition,
  InvalidOrderTransitionError,
} from "../services/stateMachine";
import { requireRiderAuth, type AuthedRequest } from "../utils/auth";
import { isWithinGeofence } from "../utils/geo";

export const ordersRouter = Router();
ordersRouter.use(requireRiderAuth);

const coordsSchema = z.object({
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

const deliverSchema = z.object({
  otp: z.string().trim().length(4).optional(),
  photoDataUrl: z.string().max(4_000_000).optional(),
  lat: z.number().min(-90).max(90).optional(),
  lng: z.number().min(-180).max(180).optional(),
});

function handleTransitionError(res: import("express").Response, err: unknown): void {
  if (err instanceof InvalidOrderTransitionError) {
    res.status(err.statusCode).json({ error: err.message });
    return;
  }
  console.error("[Orders] route error:", err);
  res.status(500).json({ error: "Order update failed" });
}

function paramStr(val: string | string[] | undefined): string {
  return Array.isArray(val) ? String(val[0] || "") : String(val || "");
}

// REST fallbacks for offer accept/reject (in addition to Socket.io events)
ordersRouter.post("/offers/:offerId/accept", async (req: AuthedRequest, res) => {
  const result = await acceptOffer({
    offerId: paramStr(req.params.offerId),
    riderId: req.rider!.sub,
  });
  res.status(result.ok ? 200 : 409).json(result);
});

ordersRouter.post("/offers/:offerId/reject", async (req: AuthedRequest, res) => {
  const result = await rejectOffer({
    offerId: paramStr(req.params.offerId),
    riderId: req.rider!.sub,
  });
  res.status(result.ok ? 200 : 409).json(result);
});

/**
 * GET /orders/:id — Single order with grouped Hot/Cold/Ambient packing checklist
 */
ordersRouter.get("/:id", async (req: AuthedRequest, res) => {
  try {
    const order = await getOrderById(paramStr(req.params.id));
    if (!order) {
      res.status(404).json({ error: "Order not found" });
      return;
    }
    if (order.assignedRiderId !== req.rider!.sub) {
      res.status(403).json({ error: "Order is not assigned to you" });
      return;
    }
    const packing = buildPackingSummary(order.items, order.orderTempType);
    // Mask delivery OTP so rider cannot read it ahead of customer handover
    const { deliveryOtp: _hiddenOtp, ...safeOrder } = order;
    res.json({ order: safeOrder, packing });
  } catch (err) {
    handleTransitionError(res, err);
  }
});

/**
 * POST /orders/:id/reached-restaurant
 * Enforces 100 m geofence around the assigned Kwality branch.
 */
ordersRouter.post("/:id/reached-restaurant", async (req: AuthedRequest, res) => {
  try {
    const parsed = coordsSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid GPS coordinates" });
      return;
    }

    const order = await getOrderById(paramStr(req.params.id));
    if (!order || order.assignedRiderId !== req.rider!.sub) {
      res.status(404).json({ error: "Assigned order not found" });
      return;
    }
    assertOrderTransition(order.status, "REACHED_RESTAURANT");

    const branch = await getBranchById(order.branchId);
    if (!branch) {
      res.status(500).json({ error: "Branch configuration missing" });
      return;
    }

    // Prefer live Redis GEO point; fall back to request coordinates when provided
    const liveLoc = await getRiderLiveLocation(req.rider!.sub);
    const lat = parsed.data.lat ?? liveLoc?.lat;
    const lng = parsed.data.lng ?? liveLoc?.lng;

    if (lat === undefined || lng === undefined) {
      res.status(400).json({ error: "GPS location required to confirm branch arrival" });
      return;
    }

    const check = isWithinGeofence(
      { lat, lng },
      { lat: branch.lat, lng: branch.lng },
      branch.geofenceRadiusM || DISPATCH_CONFIG.restaurantGeofenceMeters
    );

    if (!check.within) {
      res.status(403).json({
        error: `Move closer to ${branch.shortName}. You are ${check.distanceMeters} m away (must be within ${branch.geofenceRadiusM} m).`,
        distanceMeters: check.distanceMeters,
        requiredMeters: branch.geofenceRadiusM,
      });
      return;
    }

    await pool.query(
      `UPDATE orders
          SET status = 'REACHED_RESTAURANT',
              reached_restaurant_at = NOW(),
              geofence_arrival_verified = TRUE
        WHERE id = $1`,
      [order.id]
    );

    const updated = await getOrderById(order.id);
    if (updated) emitOrderStatusUpdate(updated);
    res.json({ ok: true, distanceMeters: check.distanceMeters, order: updated });
  } catch (err) {
    handleTransitionError(res, err);
  }
});

/**
 * POST /orders/:id/pickup
 */
ordersRouter.post("/:id/pickup", async (req: AuthedRequest, res) => {
  try {
    const order = await getOrderById(paramStr(req.params.id));
    if (!order || order.assignedRiderId !== req.rider!.sub) {
      res.status(404).json({ error: "Assigned order not found" });
      return;
    }
    assertOrderTransition(order.status, "PICKED_UP");

    await pool.query(
      `UPDATE orders SET status = 'PICKED_UP', picked_up_at = NOW() WHERE id = $1`,
      [order.id]
    );

    const updated = await getOrderById(order.id);
    if (updated) emitOrderStatusUpdate(updated);
    res.json({ ok: true, order: updated });
  } catch (err) {
    handleTransitionError(res, err);
  }
});

/**
 * POST /orders/:id/reached-customer
 */
ordersRouter.post("/:id/reached-customer", async (req: AuthedRequest, res) => {
  try {
    const order = await getOrderById(paramStr(req.params.id));
    if (!order || order.assignedRiderId !== req.rider!.sub) {
      res.status(404).json({ error: "Assigned order not found" });
      return;
    }
    assertOrderTransition(order.status, "REACHED_CUSTOMER");

    await pool.query(
      `UPDATE orders SET status = 'REACHED_CUSTOMER', reached_customer_at = NOW() WHERE id = $1`,
      [order.id]
    );

    const updated = await getOrderById(order.id);
    if (updated) emitOrderStatusUpdate(updated);
    res.json({ ok: true, order: updated });
  } catch (err) {
    handleTransitionError(res, err);
  }
});

/**
 * POST /orders/:id/deliver
 * Requires either matching 4-digit customer OTP OR proof photo data URL.
 * Flags delivery_without_geofence if rider never passed restaurant geofence check.
 * Settles earnings row immediately (100% tip to rider; KWALITY10 never reduces payout).
 */
ordersRouter.post("/:id/deliver", async (req: AuthedRequest, res) => {
  try {
    const parsed = deliverSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: "Invalid delivery confirmation payload" });
      return;
    }

    const order = await getOrderById(paramStr(req.params.id));
    if (!order || order.assignedRiderId !== req.rider!.sub) {
      res.status(404).json({ error: "Assigned order not found" });
      return;
    }
    assertOrderTransition(order.status, "DELIVERED");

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
    const liveLoc = await getRiderLiveLocation(req.rider!.sub);
    const lat = parsed.data.lat ?? liveLoc?.lat;
    const lng = parsed.data.lng ?? liveLoc?.lng;
    let flaggedWithoutGeofence = !order.geofenceArrivalVerified;
    if (lat !== undefined && lng !== undefined) {
      const dropCheck = isWithinGeofence(
        { lat, lng },
        { lat: order.dropLat, lng: order.dropLng },
        DISPATCH_CONFIG.customerGeofenceMeters
      );
      if (!dropCheck.within) {
        flaggedWithoutGeofence = true;
      }
    }

    await pool.query(
      `UPDATE orders
          SET status = 'DELIVERED',
              delivered_at = NOW(),
              delivery_photo_url = COALESCE($2, delivery_photo_url),
              delivery_without_geofence = $3
        WHERE id = $1`,
      [order.id, parsed.data.photoDataUrl ?? null, flaggedWithoutGeofence]
    );

    await pool.query(
      `UPDATE riders
          SET active_order_count = GREATEST(0, active_order_count - 1),
              status = CASE
                WHEN GREATEST(0, active_order_count - 1) = 0 THEN 'ONLINE_IDLE'::rider_status
                ELSE 'BUSY'::rider_status
              END
        WHERE id = $1`,
      [req.rider!.sub]
    );

    const payout = await settleDeliveredOrder(order.id);
    const updated = await getOrderById(order.id);
    if (updated) emitOrderStatusUpdate(updated);

    res.json({
      ok: true,
      order: updated,
      payout,
      flaggedWithoutGeofence,
    });
  } catch (err) {
    handleTransitionError(res, err);
  }
});
