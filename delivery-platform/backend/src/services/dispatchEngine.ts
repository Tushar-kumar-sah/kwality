import crypto from "crypto";
import { DISPATCH_CONFIG, type BranchId } from "../config/dispatchConfig";
import { env } from "../config/env";
import { pool } from "../db/pool";
import {
  clearOfferTimer,
  isOfferTimerAlive,
  setOfferTimer,
} from "../db/redis";
import type {
  CostBreakdown,
  DispatchDebugSnapshot,
  OrderRecord,
  RiderRecord,
} from "../types/domain";
import { getBakersfieldNow, isBranchOpen } from "../utils/geo";
import { findEligibleBatches } from "./batching";
import {
  canRiderCarryOrderTemp,
  computeMeltRiskPenalty,
} from "./coldChain";
import { solveHungarian } from "./hungarian";
import { getOrderById, hydrateOrders, listBranches, mapRiderRow } from "./orderRepo";
import {
  predictAcceptanceProbability,
  predictTravelTime,
  predictTravelTimeSync,
} from "./prediction";
import { calculateRiderPayout } from "./settlement";
import { assertOrderTransition, DISPATCHABLE_ORDER_STATUSES } from "./stateMachine";
import { computeBranchSurge } from "./supply";

// Socket emitter hook (registered by server.ts to avoid circular imports)
export interface DispatchEventEmitter {
  emitOfferNew: (riderId: string, payload: Record<string, unknown>) => void;
  emitOfferExpired: (riderId: string, payload: Record<string, unknown>) => void;
  emitOrderStatus: (order: OrderRecord) => void;
  emitAdminDebugUpdate: (snapshot: DispatchDebugSnapshot) => void;
}

let emitter: DispatchEventEmitter = {
  emitOfferNew: () => {},
  emitOfferExpired: () => {},
  emitOrderStatus: () => {},
  emitAdminDebugUpdate: () => {},
};

export function registerDispatchEmitter(next: DispatchEventEmitter): void {
  emitter = next;
}

export function emitOrderStatusUpdate(order: OrderRecord): void {
  emitter.emitOrderStatus(order);
}

let latestDebugSnapshot: DispatchDebugSnapshot | null = null;
let tickInFlight = false;

export function getLatestDebugSnapshot(): DispatchDebugSnapshot | null {
  return latestDebugSnapshot;
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/**
 * Pure cost calculation for a single (rider, order) pair.
 * Formula:
 *   cost = w1*riderToBranchTime
 *        + w2*max(0, foodReady - riderArrival)           // rider idle wait
 *        + w3(orderType)*max(0, riderArrival - foodReady)// hot food wait (~0 for cold)
 *        + w4*predictedTotalDeliveryTime
 *        + w5*(1 - acceptanceProbability)
 *        + meltRiskPenalty (cold/mixed, if branch->drop > limit)
 *        + slaBreachPenalty + overloadPenalty + bagPenalty
 */
export function computePairCost(params: {
  rider: RiderRecord;
  order: OrderRecord;
  branchCoords: { lat: number; lng: number };
  now: Date;
  hour: number;
  riderToBranchMiles?: number;
  riderToBranchMin?: number;
  branchToDropMiles?: number;
  branchToDropMin?: number;
}): CostBreakdown {
  const { rider, order, branchCoords, now, hour } = params;
  const w = DISPATCH_CONFIG.weights;

  const isExcluded = order.excludedRiderIds.includes(rider.id);

  const pickupLeg =
    params.riderToBranchMiles !== undefined && params.riderToBranchMin !== undefined
      ? { distanceMiles: params.riderToBranchMiles, durationMinutes: params.riderToBranchMin }
      : predictTravelTimeSync(
          { lat: rider.lat, lng: rider.lng },
          branchCoords,
          hour
        );

  const dropLeg =
    params.branchToDropMiles !== undefined && params.branchToDropMin !== undefined
      ? { distanceMiles: params.branchToDropMiles, durationMinutes: params.branchToDropMin }
      : predictTravelTimeSync(
          branchCoords,
          { lat: order.dropLat, lng: order.dropLng },
          hour
        );

  const foodReadyInMin = Math.max(
    0,
    (new Date(order.predictedReadyAt).getTime() - now.getTime()) / 60_000
  );

  // Rider idle wait vs hot food waiting on counter
  const riderIdleWaitMin = Math.max(0, foodReadyInMin - pickupLeg.durationMinutes);
  const foodWaitingMin = Math.max(0, pickupLeg.durationMinutes - foodReadyInMin);
  const totalDeliveryMin =
    Math.max(pickupLeg.durationMinutes, foodReadyInMin) + dropLeg.durationMinutes;

  const acceptanceProbability = predictAcceptanceProbability(
    rider,
    order,
    pickupLeg.distanceMiles
  );

  const w1Cost = w.w1RiderToBranchTime * pickupLeg.durationMinutes;
  const w2Cost = w.w2RiderIdleWait * riderIdleWaitMin;
  const w3Weight = w.w3FoodWaitingByType[order.orderTempType] ?? 2.0;
  const w3Cost = w3Weight * foodWaitingMin;
  const w4Cost = w.w4TotalDeliveryTime * totalDeliveryMin;
  const w5Cost = w.w5RejectionRisk * (1 - acceptanceProbability);

  const meltRiskPenalty = computeMeltRiskPenalty(
    order.orderTempType,
    dropLeg.durationMinutes
  );

  let slaBreachPenalty = 0;
  if (order.promisedSlaAt) {
    const projectedDeliveryMs = now.getTime() + totalDeliveryMin * 60_000;
    const breachMin =
      (projectedDeliveryMs - new Date(order.promisedSlaAt).getTime()) / 60_000;
    if (breachMin > 0) {
      slaBreachPenalty = breachMin * w.slaBreachPenaltyPerMin;
    }
  }

  const overloadPenalty =
    rider.activeOrderCount > 0 ? rider.activeOrderCount * w.riderOverloadPenalty : 0;

  const hasRequiredBags = canRiderCarryOrderTemp(
    order.orderTempType,
    rider.hasHotBag,
    rider.hasColdBag
  );
  const bagPenalty = hasRequiredBags ? 0 : w.missingThermalBagPenalty;

  const feasible = !isExcluded && rider.activeOrderCount < 2;
  const infeasibleReason = isExcluded
    ? "Rider previously rejected/expired this order"
    : rider.activeOrderCount >= 2
    ? "Rider already at max batch capacity"
    : undefined;

  const rawTotal =
    w1Cost +
    w2Cost +
    w3Cost +
    w4Cost +
    w5Cost +
    meltRiskPenalty +
    slaBreachPenalty +
    overloadPenalty +
    bagPenalty;

  return {
    riderId: rider.id,
    riderName: rider.fullName,
    orderId: order.id,
    orderNumber: order.orderNumber,
    orderTempType: order.orderTempType,
    branchId: order.branchId,
    feasible,
    infeasibleReason,
    riderToBranchMiles: round2(pickupLeg.distanceMiles),
    riderToBranchMin: round2(pickupLeg.durationMinutes),
    branchToDropMiles: round2(dropLeg.distanceMiles),
    branchToDropMin: round2(dropLeg.durationMinutes),
    foodReadyInMin: round2(foodReadyInMin),
    riderIdleWaitMin: round2(riderIdleWaitMin),
    foodWaitingMin: round2(foodWaitingMin),
    totalDeliveryMin: round2(totalDeliveryMin),
    acceptanceProbability,
    w1Cost: round2(w1Cost),
    w2Cost: round2(w2Cost),
    w3Cost: round2(w3Cost),
    w4Cost: round2(w4Cost),
    w5Cost: round2(w5Cost),
    meltRiskPenalty: round2(meltRiskPenalty),
    slaBreachPenalty: round2(slaBreachPenalty),
    overloadPenalty: round2(overloadPenalty),
    bagPenalty: round2(bagPenalty),
    totalCost: feasible ? round2(rawTotal) : w.infeasibleCost,
  };
}

/**
 * Pure matching planner — executes cost matrix build, batching checks, and Hungarian solver.
 * Used directly by both the live dispatch engine AND src/scripts/testDispatch.ts.
 */
export async function computeDispatchPlan(params: {
  riders: RiderRecord[];
  orders: OrderRecord[];
  branchCoordsById: Record<BranchId, { lat: number; lng: number }>;
  now?: Date;
  allowNetworkRouting?: boolean;
}) {
  const now = params.now ?? new Date();
  const { hour } = getBakersfieldNow(now);
  const { evaluations: batchEvaluations, selectedBatches } = findEligibleBatches(
    params.orders,
    params.branchCoordsById,
    hour
  );

  // Build cost matrix (rows = riders, cols = orders)
  const costMatrix: CostBreakdown[][] = [];
  const numericMatrix: number[][] = [];

  for (const rider of params.riders) {
    const rowBreakdowns: CostBreakdown[] = [];
    const rowNums: number[] = [];

    for (const order of params.orders) {
      const branchCoords = params.branchCoordsById[order.branchId];
      if (!branchCoords) {
        throw new Error(`Missing branch coordinates for ${order.branchId}`);
      }

      const pickupTravel = await predictTravelTime(
        { lat: rider.lat, lng: rider.lng },
        branchCoords,
        hour,
        { allowNetwork: params.allowNetworkRouting ?? false }
      );
      const dropTravel = await predictTravelTime(
        branchCoords,
        { lat: order.dropLat, lng: order.dropLng },
        hour,
        { allowNetwork: params.allowNetworkRouting ?? false }
      );

      const bd = computePairCost({
        rider,
        order,
        branchCoords,
        now,
        hour,
        riderToBranchMiles: pickupTravel.distanceMiles,
        riderToBranchMin: pickupTravel.durationMinutes,
        branchToDropMiles: dropTravel.distanceMiles,
        branchToDropMin: dropTravel.durationMinutes,
      });

      rowBreakdowns.push(bd);
      rowNums.push(bd.totalCost);
    }

    costMatrix.push(rowBreakdowns);
    numericMatrix.push(rowNums);
  }

  const hungarian = solveHungarian(numericMatrix, {
    dummyCost: DISPATCH_CONFIG.weights.dummyOrderCost,
    infeasibleThreshold: DISPATCH_CONFIG.weights.infeasibleCost,
  });

  return {
    costMatrix,
    numericMatrix,
    batchEvaluations,
    selectedBatches,
    hungarian,
  };
}

/**
 * Checks expired Redis offer TTLs (and DB expires_at safety net),
 * excludes the rider, bumps payout, and returns the order for re-dispatch.
 */
export async function expireStaleOffers(): Promise<number> {
  const { rows: pending } = await pool.query(
    `SELECT id, order_id, rider_id, expires_at
       FROM offers
      WHERE status = 'PENDING'`
  );

  let expiredCount = 0;
  for (const offer of pending) {
    const aliveInRedis = await isOfferTimerAlive(String(offer.id));
    const dbExpired = new Date(offer.expires_at).getTime() <= Date.now();
    if (aliveInRedis && !dbExpired) continue;

    await handleOfferExpiry(
      String(offer.id),
      String(offer.order_id),
      String(offer.rider_id),
      "EXPIRED"
    );
    expiredCount++;
  }
  return expiredCount;
}

async function handleOfferExpiry(
  offerId: string,
  orderId: string,
  riderId: string,
  outcome: "REJECTED" | "EXPIRED"
): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const offerRes = await client.query(
      `UPDATE offers
          SET status = $2, responded_at = NOW()
        WHERE id = $1 AND status = 'PENDING'
        RETURNING id`,
      [offerId, outcome]
    );
    if (offerRes.rowCount === 0) {
      await client.query("COMMIT");
      return;
    }

    const orderRes = await client.query(
      `SELECT status, payout_bump_usd FROM orders WHERE id = $1 FOR UPDATE`,
      [orderId]
    );
    const currentStatus = orderRes.rows[0]?.status;
    const targetStatus =
      outcome === "REJECTED" ? "OFFER_REJECTED" : "OFFER_EXPIRED";

    if (currentStatus === "ASSIGNED") {
      assertOrderTransition(currentStatus, targetStatus);
      const nextBump = Math.min(
        DISPATCH_CONFIG.maxOfferRetryBumpUsd,
        Number(orderRes.rows[0]?.payout_bump_usd || 0) +
          DISPATCH_CONFIG.offerRetryPayoutBumpUsd
      );

      await client.query(
        `UPDATE orders
            SET status = $2,
                assigned_rider_id = NULL,
                payout_bump_usd = $3,
                excluded_rider_ids = CASE
                  WHEN NOT ($4::uuid = ANY(excluded_rider_ids))
                    THEN array_append(excluded_rider_ids, $4::uuid)
                  ELSE excluded_rider_ids
                END
          WHERE id = $1`,
        [orderId, targetStatus, nextBump, riderId]
      );
    }

    // Return rider to ONLINE_IDLE if they have no active orders and update accept rate
    await client.query(
      `UPDATE riders
          SET status = CASE WHEN active_order_count = 0 THEN 'ONLINE_IDLE'::rider_status ELSE 'BUSY'::rider_status END,
              recent_offers = recent_offers + 1,
              accept_rate = GREATEST(0.25, (recent_accepts::float + 1) / (recent_offers::float + 2))
        WHERE id = $1`,
      [riderId]
    );

    await client.query("COMMIT");
    await clearOfferTimer(offerId, orderId);

    emitter.emitOfferExpired(riderId, { offerId, orderId, reason: outcome });
    const updatedOrder = await getOrderById(orderId);
    if (updatedOrder) emitter.emitOrderStatus(updatedOrder);
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("[Dispatch] handleOfferExpiry error:", err);
  } finally {
    client.release();
  }
}

export async function acceptOffer(params: {
  offerId: string;
  riderId: string;
}): Promise<{ ok: boolean; error?: string; order?: OrderRecord }> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");

    const offerRes = await client.query(
      `SELECT * FROM offers WHERE id = $1 FOR UPDATE`,
      [params.offerId]
    );
    const offer = offerRes.rows[0];
    if (!offer) {
      await client.query("ROLLBACK");
      return { ok: false, error: "Offer not found" };
    }
    if (String(offer.rider_id) !== params.riderId) {
      await client.query("ROLLBACK");
      return { ok: false, error: "Offer does not belong to this rider" };
    }
    if (offer.status !== "PENDING") {
      await client.query("ROLLBACK");
      return { ok: false, error: `Offer is no longer active (${offer.status})` };
    }
    if (new Date(offer.expires_at).getTime() <= Date.now()) {
      await client.query("ROLLBACK");
      await handleOfferExpiry(params.offerId, String(offer.order_id), params.riderId, "EXPIRED");
      return { ok: false, error: "Offer expired" };
    }

    const orderRes = await client.query(
      `SELECT status FROM orders WHERE id = $1 FOR UPDATE`,
      [offer.order_id]
    );
    const ordStatus = orderRes.rows[0]?.status;
    assertOrderTransition(ordStatus, "ACCEPTED");

    await client.query(
      `UPDATE offers SET status = 'ACCEPTED', responded_at = NOW() WHERE id = $1`,
      [params.offerId]
    );
    await client.query(
      `UPDATE orders
          SET status = 'ACCEPTED',
              accepted_at = NOW(),
              assigned_rider_id = $2,
              predicted_pickup_miles = $3
        WHERE id = $1`,
      [offer.order_id, params.riderId, offer.pickup_miles]
    );
    await client.query(
      `UPDATE riders
          SET status = 'BUSY',
              active_order_count = active_order_count + 1,
              recent_offers = recent_offers + 1,
              recent_accepts = recent_accepts + 1,
              accept_rate = LEAST(0.99, (recent_accepts::float + 2) / (recent_offers::float + 2))
        WHERE id = $1`,
      [params.riderId]
    );

    await client.query("COMMIT");
    await clearOfferTimer(params.offerId, String(offer.order_id));

    const updatedOrder = await getOrderById(String(offer.order_id));
    if (updatedOrder) emitter.emitOrderStatus(updatedOrder);
    return { ok: true, order: updatedOrder ?? undefined };
  } catch (err) {
    await client.query("ROLLBACK");
    return { ok: false, error: err instanceof Error ? err.message : "Accept failed" };
  } finally {
    client.release();
  }
}

export async function rejectOffer(params: {
  offerId: string;
  riderId: string;
}): Promise<{ ok: boolean; error?: string }> {
  const { rows } = await pool.query(
    `SELECT id, order_id, rider_id, status FROM offers WHERE id = $1`,
    [params.offerId]
  );
  const offer = rows[0];
  if (!offer) return { ok: false, error: "Offer not found" };
  if (String(offer.rider_id) !== params.riderId) {
    return { ok: false, error: "Offer does not belong to this rider" };
  }
  if (offer.status !== "PENDING") {
    return { ok: false, error: `Offer already ${offer.status}` };
  }
  await handleOfferExpiry(params.offerId, String(offer.order_id), params.riderId, "REJECTED");
  // Immediately trigger re-dispatch so customer food doesn't sit waiting
  void runDispatchTick();
  return { ok: true };
}

/**
 * Main 10s dispatch cycle:
 * 1. Expires stale offers (>30s Redis TTL).
 * 2. Computes per-branch open status & demand/supply surge multiplier.
 * 3. Collects unassigned dispatchable orders (only for open branches) & online idle riders.
 * 4. Runs Hungarian minimum-cost matching + batching checks.
 * 5. Creates 30s Redis TTL offers & notifies riders via Socket.io.
 */
export async function runDispatchTick(): Promise<DispatchDebugSnapshot> {
  if (tickInFlight && latestDebugSnapshot) {
    return latestDebugSnapshot;
  }
  tickInFlight = true;

  try {
    await expireStaleOffers();

    const now = new Date();
    const branches = await listBranches();
    const branchCoordsById = {} as Record<BranchId, { lat: number; lng: number }>;
    const branchHoursOpen = {} as Record<BranchId, boolean>;
    const openBranchIds: BranchId[] = [];

    for (const b of branches) {
      branchCoordsById[b.id] = { lat: b.lat, lng: b.lng };
      const open = isBranchOpen(b.id, now);
      branchHoursOpen[b.id] = open;
      if (open) openBranchIds.push(b.id);
    }

    const { rows: riderRows } = await pool.query(
      `SELECT * FROM riders
        WHERE is_active = TRUE
          AND status IN ('ONLINE_IDLE', 'BUSY')
          AND active_order_count < 2
        ORDER BY employee_code ASC`
    );
    const allEligibleRiders = riderRows
      .map(mapRiderRow)
      // Prefer online idle riders; include BUSY (1 active order) only if eligible for batching
      .filter((r) => r.status === "ONLINE_IDLE" || (DISPATCH_CONFIG.batching.enabled && r.activeOrderCount < 2));

    const { rows: orderRows } = openBranchIds.length
      ? await pool.query(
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
            WHERE o.status = ANY($1::order_status[])
              AND o.branch_id = ANY($2::text[])
            ORDER BY o.placed_at ASC`,
          [DISPATCHABLE_ORDER_STATUSES, openBranchIds]
        )
      : { rows: [] };

    const orders = await hydrateOrders(orderRows);

    // Compute per-branch surge / supply snapshot
    const surgeByBranch = {} as DispatchDebugSnapshot["surgeByBranch"];
    for (const b of branches) {
      const openOrdersCount = orders.filter((o) => o.branchId === b.id).length;
      const idleRidersCount = allEligibleRiders.filter(
        (r) =>
          r.status === "ONLINE_IDLE" &&
          (r.activeBranchId === b.id || !r.activeBranchId)
      ).length;
      const s = computeBranchSurge(b.id, openOrdersCount, idleRidersCount, now);
      surgeByBranch[b.id] = {
        openOrders: s.openOrders,
        onlineIdleRiders: s.onlineIdleRiders,
        demandSupplyRatio: s.demandSupplyRatio,
        multiplier: s.multiplier,
        reasons: s.reasons,
      };
    }

    const plan = await computeDispatchPlan({
      riders: allEligibleRiders,
      orders,
      branchCoordsById,
      now,
      allowNetworkRouting: false, // Keep 10s tick fast and deterministic; OSRM used for route views & creation
    });

    const assignments: DispatchDebugSnapshot["assignments"] = [];
    const batchUuidByKey = new Map<string, string>();

    for (const match of plan.hungarian.assignments) {
      const rider = allEligibleRiders[match.row];
      const order = orders[match.col];
      const breakdown = plan.costMatrix[match.row][match.col];
      if (!rider || !order || !breakdown.feasible) continue;

      // Avoid double-offering to a BUSY rider unless we have an allowed same-branch batch
      if (rider.activeOrderCount > 0) {
        const compatibleBatch = plan.selectedBatches.find((b) =>
          b.orderIds.includes(order.id)
        );
        if (!compatibleBatch) continue;
      }

      const branchSurge = surgeByBranch[order.branchId]?.multiplier ?? 1.0;
      const payout = calculateRiderPayout({
        distanceMiles: breakdown.riderToBranchMiles + breakdown.branchToDropMiles,
        waitMinutes: breakdown.riderIdleWaitMin,
        surgeMultiplier: branchSurge,
        retryBumpUsd: order.payoutBumpUsd,
        tipUsd: order.tipUsd,
      });

      const expiresAt = new Date(
        Date.now() + env.offerTtlSeconds * 1000
      );

      const batchHit = plan.selectedBatches.find((b) =>
        b.orderIds.includes(order.id)
      );
      let batchId: string | null = null;
      if (batchHit) {
        const key = `${batchHit.orderIds[0]}:${batchHit.orderIds[1]}`;
        batchId = batchUuidByKey.get(key) ?? crypto.randomUUID();
        batchUuidByKey.set(key, batchId);
      }

      const client = await pool.connect();
      let createdOfferId: string | null = null;
      try {
        await client.query("BEGIN");
        const locked = await client.query(
          `SELECT status FROM orders WHERE id = $1 FOR UPDATE`,
          [order.id]
        );
        const curStatus = locked.rows[0]?.status;
        if (!DISPATCHABLE_ORDER_STATUSES.includes(curStatus)) {
          await client.query("ROLLBACK");
          continue;
        }
        assertOrderTransition(curStatus, "ASSIGNED");

        const insOffer = await client.query(
          `INSERT INTO offers (
             order_id, rider_id, batch_id, attempt_number, status,
             cost_score, cost_breakdown_json, pickup_miles, drop_miles,
             estimated_payout_usd, tip_usd, payout_bump_usd, expires_at
           ) VALUES ($1,$2,$3,$4,'PENDING',$5,$6,$7,$8,$9,$10,$11,$12)
           RETURNING id`,
          [
            order.id,
            rider.id,
            batchId,
            order.offerAttemptCount + 1,
            breakdown.totalCost,
            JSON.stringify(breakdown),
            breakdown.riderToBranchMiles,
            breakdown.branchToDropMiles,
            payout.totalPayoutUsd,
            order.tipUsd,
            order.payoutBumpUsd,
            expiresAt.toISOString(),
          ]
        );
        createdOfferId = String(insOffer.rows[0].id);

        await client.query(
          `UPDATE orders
              SET status = 'ASSIGNED',
                  assigned_rider_id = $2,
                  assigned_at = NOW(),
                  offer_attempt_count = offer_attempt_count + 1,
                  surge_multiplier = $3,
                  predicted_pickup_miles = $4,
                  batch_id = COALESCE(batch_id, $5)
            WHERE id = $1`,
          [
            order.id,
            rider.id,
            branchSurge,
            breakdown.riderToBranchMiles,
            batchId,
          ]
        );

        await client.query(
          `UPDATE riders SET status = 'OFFERED' WHERE id = $1 AND status = 'ONLINE_IDLE'`,
          [rider.id]
        );

        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        console.error("[Dispatch] offer insert error:", err);
        continue;
      } finally {
        client.release();
      }

      if (createdOfferId) {
        await setOfferTimer(
          createdOfferId,
          order.id,
          rider.id,
          env.offerTtlSeconds
        );

        assignments.push({
          riderId: rider.id,
          riderName: rider.fullName,
          orderId: order.id,
          orderNumber: order.orderNumber,
          batchId,
          totalCost: breakdown.totalCost,
          estimatedPayoutUsd: payout.totalPayoutUsd,
          expiresAt: expiresAt.toISOString(),
        });

        emitter.emitOfferNew(rider.id, {
          offerId: createdOfferId,
          orderId: order.id,
          orderNumber: order.orderNumber,
          branchId: order.branchId,
          branchName: order.branchShortName || order.branchName || order.branchId,
          orderTempType: order.orderTempType,
          coldMeltLimitMinutes: order.coldMeltLimitMinutes,
          itemsCount: order.items.reduce((s, i) => s + i.quantity, 0),
          pickupMiles: breakdown.riderToBranchMiles,
          dropMiles: breakdown.branchToDropMiles,
          dropAddress: order.dropAddress,
          estimatedPayoutUsd: payout.totalPayoutUsd,
          payoutBreakdown: payout,
          tipUsd: order.tipUsd,
          retryBumpUsd: order.payoutBumpUsd,
          ttlSeconds: env.offerTtlSeconds,
          expiresAt: expiresAt.toISOString(),
        });

        const updatedOrder = await getOrderById(order.id);
        if (updatedOrder) emitter.emitOrderStatus(updatedOrder);
      }
    }

    const snapshot: DispatchDebugSnapshot = {
      ranAt: now.toISOString(),
      branchHoursOpen,
      surgeByBranch,
      ridersConsidered: allEligibleRiders.map((r) => ({
        id: r.id,
        name: r.fullName,
        status: r.status,
        activeBranchId: r.activeBranchId,
        acceptRate: r.acceptRate,
        activeOrderCount: r.activeOrderCount,
      })),
      ordersConsidered: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        branchId: o.branchId,
        orderTempType: o.orderTempType,
        status: o.status,
        coldMeltLimitMinutes: o.coldMeltLimitMinutes,
        predictedReadyAt: o.predictedReadyAt,
        offerAttemptCount: o.offerAttemptCount,
        payoutBumpUsd: o.payoutBumpUsd,
      })),
      batchEvaluations: plan.batchEvaluations,
      costMatrix: plan.costMatrix,
      assignments,
    };

    latestDebugSnapshot = snapshot;
    emitter.emitAdminDebugUpdate(snapshot);
    return snapshot;
  } finally {
    tickInFlight = false;
  }
}
