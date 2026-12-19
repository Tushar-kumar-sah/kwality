"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createOrderSchema = void 0;
exports.createInboundOrder = createInboundOrder;
const zod_1 = require("zod");
const dispatchConfig_1 = require("../config/dispatchConfig");
const pool_1 = require("../db/pool");
const geo_1 = require("../utils/geo");
const coldChain_1 = require("./coldChain");
const orderRepo_1 = require("./orderRepo");
const prediction_1 = require("./prediction");
const settlement_1 = require("./settlement");
exports.createOrderSchema = zod_1.z.object({
    externalOrderRef: zod_1.z.string().trim().max(120).optional(),
    branchId: zod_1.z.enum(["california-ave", "panama-ln"]),
    customer: zod_1.z.object({
        fullName: zod_1.z.string().trim().min(1).max(120),
        phone: zod_1.z.string().trim().min(7).max(24),
        email: zod_1.z.string().trim().email().optional(),
    }),
    dropAddress: zod_1.z.string().trim().min(4).max(300),
    dropLat: zod_1.z.number().min(-90).max(90),
    dropLng: zod_1.z.number().min(-180).max(180),
    deliveryNotes: zod_1.z.string().trim().max(300).optional(),
    tipUsd: zod_1.z.number().min(0).max(200).default(0),
    deliveryFeeUsd: zod_1.z.number().min(0).max(50).default(3.99),
    promoCode: zod_1.z.string().trim().max(40).optional().nullable(),
    items: zod_1.z
        .array(zod_1.z.object({
        menuItemId: zod_1.z.string().trim().optional(),
        name: zod_1.z.string().trim().min(1).max(140),
        category: zod_1.z.string().trim().min(1).max(80).default("North Indian"),
        quantity: zod_1.z.number().int().min(1).max(30),
        unitPriceUsd: zod_1.z.number().min(0).max(500),
        tempClass: zod_1.z.enum(["HOT", "COLD", "AMBIENT"]).optional(),
        prepMinutes: zod_1.z.number().int().min(1).max(60).optional(),
        notes: zod_1.z.string().trim().max(200).optional(),
    }))
        .min(1),
});
function generateOrderNumber() {
    const num = Math.floor(1000 + Math.random() * 9000);
    return `KW-${num}`;
}
function generateDeliveryOtp() {
    return String(Math.floor(1000 + Math.random() * 9000));
}
/**
 * Shared ingestion pipeline for both inbound website orders
 * (POST /api/integrations/orders) and admin fake orders (POST /admin/orders).
 */
async function createInboundOrder(payload) {
    const branch = await (0, orderRepo_1.getBranchById)(payload.branchId);
    if (!branch) {
        throw new Error(`Unknown branch: ${payload.branchId}`);
    }
    // Enrich items from menu_items table when menuItemId matches
    const enrichedItems = [];
    for (const raw of payload.items) {
        let tempClass = raw.tempClass ?? (0, coldChain_1.defaultTempClassForCategory)(raw.category);
        let prepMinutes = raw.prepMinutes ??
            dispatchConfig_1.DISPATCH_CONFIG.prep.categoryDefaults[raw.category] ??
            12;
        let category = raw.category;
        let unitPriceUsd = raw.unitPriceUsd;
        if (raw.menuItemId) {
            const mRes = await pool_1.pool.query(`SELECT name, category, price_usd, temp_class, prep_minutes FROM menu_items WHERE id = $1`, [raw.menuItemId]);
            if (mRes.rows[0]) {
                category = raw.category || String(mRes.rows[0].category);
                tempClass = (raw.tempClass ?? mRes.rows[0].temp_class);
                prepMinutes = Number(raw.prepMinutes ?? mRes.rows[0].prep_minutes);
                if (!unitPriceUsd)
                    unitPriceUsd = Number(mRes.rows[0].price_usd);
            }
        }
        enrichedItems.push({
            menuItemId: raw.menuItemId,
            name: raw.name,
            category,
            quantity: raw.quantity,
            unitPriceUsd,
            tempClass,
            prepMinutes,
            notes: raw.notes,
        });
    }
    const orderTempType = (0, coldChain_1.classifyOrderTempType)(enrichedItems);
    const coldMeltLimitMinutes = (0, coldChain_1.getColdMeltLimitMinutes)(orderTempType);
    const subtotalUsd = enrichedItems.reduce((sum, item) => sum + item.unitPriceUsd * item.quantity, 0);
    // KWALITY10 reduces customer_total_usd ONLY — never rider payout!
    const totals = (0, settlement_1.computeCustomerOrderTotals)({
        subtotalUsd,
        promoCode: payload.promoCode,
        deliveryFeeUsd: payload.deliveryFeeUsd,
        tipUsd: payload.tipUsd,
    });
    const now = new Date();
    const { hour } = (0, geo_1.getBakersfieldNow)(now);
    const kitchenLoad = await (0, orderRepo_1.getOpenOrderCountForBranch)(branch.id);
    const prep = (0, prediction_1.predictFoodPrepTime)(branch.id, enrichedItems, hour, kitchenLoad, now);
    const dropTravel = await (0, prediction_1.predictTravelTime)({ lat: branch.lat, lng: branch.lng }, { lat: payload.dropLat, lng: payload.dropLng }, hour, { allowNetwork: true });
    // Promised SLA: ready + drive + 10 min buffer (or capped tighter for cold-chain)
    const slaMinutes = prep.prepMinutes + dropTravel.durationMinutes + 10;
    const promisedSlaAt = new Date(now.getTime() + slaMinutes * 60_000);
    const normalizedPhone = (0, geo_1.normalizePhoneUS)(payload.customer.phone);
    const client = await pool_1.pool.connect();
    let orderId;
    try {
        await client.query("BEGIN");
        const custRes = await client.query(`INSERT INTO customers (full_name, phone, email, default_address, default_lat, default_lng)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (phone) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         email = COALESCE(EXCLUDED.email, customers.email),
         default_address = EXCLUDED.default_address,
         default_lat = EXCLUDED.default_lat,
         default_lng = EXCLUDED.default_lng
       RETURNING id`, [
            payload.customer.fullName,
            normalizedPhone,
            payload.customer.email ?? null,
            payload.dropAddress,
            payload.dropLat,
            payload.dropLng,
        ]);
        const customerId = String(custRes.rows[0].id);
        const ordRes = await client.query(`INSERT INTO orders (
         external_order_ref, order_number, branch_id, customer_id, status, order_temp_type,
         drop_address, drop_lat, drop_lng, delivery_notes, delivery_otp,
         subtotal_usd, promo_code, promo_discount_usd, tax_usd, delivery_fee_usd, tip_usd, customer_total_usd,
         predicted_prep_minutes, predicted_ready_at, predicted_drop_miles, predicted_branch_to_drop_m,
         cold_melt_limit_minutes, promised_sla_at
       ) VALUES (
         $1,$2,$3,$4,'CREATED',$5,
         $6,$7,$8,$9,$10,
         $11,$12,$13,$14,$15,$16,$17,
         $18,$19,$20,$21,
         $22,$23
       ) RETURNING id`, [
            payload.externalOrderRef ?? null,
            generateOrderNumber(),
            branch.id,
            customerId,
            orderTempType,
            payload.dropAddress,
            payload.dropLat,
            payload.dropLng,
            payload.deliveryNotes ?? null,
            generateDeliveryOtp(),
            totals.subtotalUsd,
            totals.promoCode,
            totals.promoDiscountUsd,
            totals.taxUsd,
            totals.deliveryFeeUsd,
            totals.tipUsd,
            totals.customerTotalUsd,
            prep.prepMinutes,
            prep.readyAt.toISOString(),
            dropTravel.distanceMiles,
            dropTravel.durationMinutes,
            coldMeltLimitMinutes,
            promisedSlaAt.toISOString(),
        ]);
        orderId = String(ordRes.rows[0].id);
        for (const item of enrichedItems) {
            await client.query(`INSERT INTO order_items (order_id, menu_item_id, name, category, quantity, unit_price_usd, temp_class, prep_minutes, notes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)`, [
                orderId,
                item.menuItemId ?? null,
                item.name,
                item.category,
                item.quantity,
                item.unitPriceUsd,
                item.tempClass,
                item.prepMinutes,
                item.notes ?? null,
            ]);
        }
        await client.query("COMMIT");
    }
    catch (err) {
        await client.query("ROLLBACK");
        throw err;
    }
    finally {
        client.release();
    }
    const hydrated = await (0, orderRepo_1.getOrderById)(orderId);
    if (!hydrated)
        throw new Error("Order created but failed to hydrate");
    return hydrated;
}
//# sourceMappingURL=orderCreator.js.map