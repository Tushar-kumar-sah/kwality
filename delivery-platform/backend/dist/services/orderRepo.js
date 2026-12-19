"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.listBranches = listBranches;
exports.getBranchById = getBranchById;
exports.mapRiderRow = mapRiderRow;
exports.getRiderById = getRiderById;
exports.hydrateOrders = hydrateOrders;
exports.getOrderById = getOrderById;
exports.getOpenOrderCountForBranch = getOpenOrderCountForBranch;
const pool_1 = require("../db/pool");
async function listBranches() {
    const { rows } = await pool_1.pool.query(`SELECT * FROM branches WHERE is_active = TRUE ORDER BY id ASC`);
    return rows.map((r) => ({
        id: r.id,
        name: r.name,
        shortName: r.short_name,
        address: r.address,
        city: r.city,
        state: r.state,
        postalCode: r.postal_code,
        phone: r.phone,
        timezone: r.timezone,
        openTime: String(r.open_time),
        closeTime: String(r.close_time),
        lat: Number(r.lat),
        lng: Number(r.lng),
        geofenceRadiusM: Number(r.geofence_radius_m),
        isActive: Boolean(r.is_active),
    }));
}
async function getBranchById(id) {
    const { rows } = await pool_1.pool.query(`SELECT * FROM branches WHERE id = $1`, [id]);
    if (!rows[0])
        return null;
    const r = rows[0];
    return {
        id: r.id,
        name: r.name,
        shortName: r.short_name,
        address: r.address,
        city: r.city,
        state: r.state,
        postalCode: r.postal_code,
        phone: r.phone,
        timezone: r.timezone,
        openTime: String(r.open_time),
        closeTime: String(r.close_time),
        lat: Number(r.lat),
        lng: Number(r.lng),
        geofenceRadiusM: Number(r.geofence_radius_m),
        isActive: Boolean(r.is_active),
    };
}
function mapRiderRow(r) {
    return {
        id: String(r.id),
        employeeCode: String(r.employee_code),
        fullName: String(r.full_name),
        phone: String(r.phone),
        homeBranchId: r.home_branch_id,
        activeBranchId: r.active_branch_id || null,
        vehicleLabel: String(r.vehicle_label || "Car"),
        hasHotBag: Boolean(r.has_hot_bag),
        hasColdBag: Boolean(r.has_cold_bag),
        status: r.status,
        lat: Number(r.last_lat ?? 35.35),
        lng: Number(r.last_lng ?? -119.05),
        acceptRate: Number(r.accept_rate ?? 0.9),
        recentOffers: Number(r.recent_offers ?? 0),
        recentAccepts: Number(r.recent_accepts ?? 0),
        activeOrderCount: Number(r.active_order_count ?? 0),
        lastLocationAt: r.last_location_at
            ? new Date(String(r.last_location_at)).toISOString()
            : null,
    };
}
async function getRiderById(id) {
    const { rows } = await pool_1.pool.query(`SELECT * FROM riders WHERE id = $1`, [id]);
    return rows[0] ? mapRiderRow(rows[0]) : null;
}
async function hydrateOrders(orderRows) {
    if (orderRows.length === 0)
        return [];
    const ids = orderRows.map((o) => String(o.id));
    const { rows: itemRows } = await pool_1.pool.query(`SELECT * FROM order_items WHERE order_id = ANY($1::uuid[]) ORDER BY id ASC`, [ids]);
    const itemsByOrder = new Map();
    for (const ir of itemRows) {
        const key = String(ir.order_id);
        const list = itemsByOrder.get(key) ?? [];
        list.push({
            menuItemId: ir.menu_item_id ? String(ir.menu_item_id) : undefined,
            name: String(ir.name),
            category: String(ir.category),
            quantity: Number(ir.quantity),
            unitPriceUsd: Number(ir.unit_price_usd),
            tempClass: ir.temp_class,
            prepMinutes: Number(ir.prep_minutes),
            notes: ir.notes ? String(ir.notes) : undefined,
        });
        itemsByOrder.set(key, list);
    }
    return orderRows.map((o) => ({
        id: String(o.id),
        orderNumber: String(o.order_number),
        externalOrderRef: o.external_order_ref ? String(o.external_order_ref) : null,
        branchId: o.branch_id,
        branchName: o.branch_name ? String(o.branch_name) : undefined,
        branchShortName: o.branch_short_name ? String(o.branch_short_name) : undefined,
        branchLat: o.branch_lat !== undefined ? Number(o.branch_lat) : undefined,
        branchLng: o.branch_lng !== undefined ? Number(o.branch_lng) : undefined,
        branchAddress: o.branch_address ? String(o.branch_address) : undefined,
        branchPhone: o.branch_phone ? String(o.branch_phone) : undefined,
        customerId: String(o.customer_id),
        customerName: String(o.customer_name || "Customer"),
        customerPhone: String(o.customer_phone || ""),
        assignedRiderId: o.assigned_rider_id ? String(o.assigned_rider_id) : null,
        batchId: o.batch_id ? String(o.batch_id) : null,
        status: o.status,
        orderTempType: o.order_temp_type,
        dropAddress: String(o.drop_address),
        dropLat: Number(o.drop_lat),
        dropLng: Number(o.drop_lng),
        deliveryNotes: o.delivery_notes ? String(o.delivery_notes) : null,
        deliveryOtp: String(o.delivery_otp),
        deliveryPhotoUrl: o.delivery_photo_url ? String(o.delivery_photo_url) : null,
        geofenceArrivalVerified: Boolean(o.geofence_arrival_verified),
        deliveryWithoutGeofence: Boolean(o.delivery_without_geofence),
        subtotalUsd: Number(o.subtotal_usd),
        promoCode: o.promo_code ? String(o.promo_code) : null,
        promoDiscountUsd: Number(o.promo_discount_usd),
        taxUsd: Number(o.tax_usd),
        deliveryFeeUsd: Number(o.delivery_fee_usd),
        tipUsd: Number(o.tip_usd),
        customerTotalUsd: Number(o.customer_total_usd),
        predictedPrepMinutes: Number(o.predicted_prep_minutes),
        predictedReadyAt: new Date(String(o.predicted_ready_at)).toISOString(),
        predictedPickupMiles: o.predicted_pickup_miles !== null && o.predicted_pickup_miles !== undefined
            ? Number(o.predicted_pickup_miles)
            : null,
        predictedDropMiles: Number(o.predicted_drop_miles),
        predictedBranchToDropMin: Number(o.predicted_branch_to_drop_m),
        coldMeltLimitMinutes: o.cold_melt_limit_minutes !== null && o.cold_melt_limit_minutes !== undefined
            ? Number(o.cold_melt_limit_minutes)
            : null,
        promisedSlaAt: o.promised_sla_at
            ? new Date(String(o.promised_sla_at)).toISOString()
            : null,
        offerAttemptCount: Number(o.offer_attempt_count || 0),
        payoutBumpUsd: Number(o.payout_bump_usd || 0),
        excludedRiderIds: Array.isArray(o.excluded_rider_ids)
            ? o.excluded_rider_ids.map(String)
            : [],
        surgeMultiplier: Number(o.surge_multiplier || 1),
        placedAt: new Date(String(o.placed_at)).toISOString(),
        assignedAt: o.assigned_at ? new Date(String(o.assigned_at)).toISOString() : null,
        acceptedAt: o.accepted_at ? new Date(String(o.accepted_at)).toISOString() : null,
        reachedRestaurantAt: o.reached_restaurant_at
            ? new Date(String(o.reached_restaurant_at)).toISOString()
            : null,
        pickedUpAt: o.picked_up_at ? new Date(String(o.picked_up_at)).toISOString() : null,
        reachedCustomerAt: o.reached_customer_at
            ? new Date(String(o.reached_customer_at)).toISOString()
            : null,
        deliveredAt: o.delivered_at ? new Date(String(o.delivered_at)).toISOString() : null,
        items: itemsByOrder.get(String(o.id)) ?? [],
    }));
}
async function getOrderById(orderId) {
    const { rows } = await pool_1.pool.query(`SELECT o.*,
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
      WHERE o.id = $1`, [orderId]);
    if (!rows[0])
        return null;
    const hydrated = await hydrateOrders(rows);
    return hydrated[0] ?? null;
}
async function getOpenOrderCountForBranch(branchId) {
    const { rows } = await pool_1.pool.query(`SELECT COUNT(*)::int AS cnt
       FROM orders
      WHERE branch_id = $1
        AND status IN ('CREATED','ASSIGNED','OFFER_REJECTED','OFFER_EXPIRED','ACCEPTED','REACHED_RESTAURANT')`, [branchId]);
    return Number(rows[0]?.cnt || 0);
}
//# sourceMappingURL=orderRepo.js.map