"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const crypto_1 = __importDefault(require("crypto"));
const env_1 = require("../config/env");
const pool_1 = require("../db/pool");
const coldChain_1 = require("../services/coldChain");
const prediction_1 = require("../services/prediction");
const settlement_1 = require("../services/settlement");
const geo_1 = require("../utils/geo");
// =============================================================================
// Nominatim Geocoder — NO hardcoded guessed branch coordinates!
// Respects OSM usage policy (descriptive User-Agent + >=1.1s spacing).
// =============================================================================
async function sleep(ms) {
    await new Promise((r) => setTimeout(r, ms));
}
async function geocodeWithNominatim(query) {
    const url = `${env_1.env.nominatimBaseUrl}/search?format=jsonv2&limit=1&countrycodes=us&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
        headers: {
            "User-Agent": env_1.env.nominatimUserAgent,
            Accept: "application/json",
        },
    });
    if (!res.ok) {
        throw new Error(`Nominatim HTTP ${res.status} for "${query}"`);
    }
    const hits = (await res.json());
    if (!hits[0]) {
        throw new Error(`Nominatim returned no coordinates for "${query}". Verify connectivity or address formatting.`);
    }
    return {
        lat: Number(hits[0].lat),
        lng: Number(hits[0].lon),
        displayName: hits[0].display_name,
    };
}
// -----------------------------------------------------------------------------
// Branch metadata (street addresses ONLY — coordinates fetched via Nominatim)
// -----------------------------------------------------------------------------
const BRANCH_SPECS = [
    {
        id: "california-ave",
        name: "Kwality Indian Cuisine & Ice Cream — California Ave",
        shortName: "California Ave",
        address: "5625 California Ave, Suite 200",
        postalCode: "93309",
        phone: "+1 661-447-4088",
        openTime: "11:00:00",
        closeTime: "22:00:00",
        geocodeQuery: "5625 California Ave, Bakersfield, CA 93309",
    },
    {
        id: "panama-ln",
        name: "Kwality Indian Cuisine & Ice Cream — Panama Lane",
        shortName: "Panama Ln",
        address: "3541 Panama Ln #100",
        postalCode: "93313",
        phone: "+1 661-501-1317",
        openTime: "11:00:00",
        closeTime: "22:30:00",
        geocodeQuery: "3541 Panama Ln, Bakersfield, CA 93313",
    },
];
// -----------------------------------------------------------------------------
// 30 Menu Items tagged HOT / COLD / AMBIENT with prep_minutes
// Includes all exact prompt examples: Shahi Paneer $16.99, Masala Dosa $13.99,
// Dal Makhani $14.99, Samosa Chaat $8.99, Badshah Falooda $9.99.
// -----------------------------------------------------------------------------
const MENU_ITEMS = [
    // North Indian (12 items — curries, tandoori, biryani, naan)
    { id: "shahi-paneer", name: "Shahi Paneer", category: "North Indian", priceUsd: 16.99, tempClass: "HOT", prepMinutes: 14 },
    { id: "dal-makhani", name: "Dal Makhani", category: "North Indian", priceUsd: 14.99, tempClass: "HOT", prepMinutes: 12 },
    { id: "butter-chicken", name: "Butter Chicken", category: "North Indian", priceUsd: 17.99, tempClass: "HOT", prepMinutes: 15 },
    { id: "chicken-tikka-masala", name: "Chicken Tikka Masala", category: "North Indian", priceUsd: 17.99, tempClass: "HOT", prepMinutes: 16 },
    { id: "chana-masala", name: "Chana Masala", category: "North Indian", priceUsd: 13.99, tempClass: "HOT", prepMinutes: 11 },
    { id: "palak-paneer", name: "Palak Paneer", category: "North Indian", priceUsd: 15.99, tempClass: "HOT", prepMinutes: 13 },
    { id: "tandoori-chicken", name: "Tandoori Chicken", category: "North Indian", priceUsd: 18.99, tempClass: "HOT", prepMinutes: 20 },
    { id: "paneer-tikka", name: "Paneer Tikka", category: "North Indian", priceUsd: 15.49, tempClass: "HOT", prepMinutes: 17 },
    { id: "chicken-biryani", name: "Chicken Biryani", category: "North Indian", priceUsd: 17.49, tempClass: "HOT", prepMinutes: 18 },
    { id: "veg-biryani", name: "Vegetable Biryani", category: "North Indian", priceUsd: 15.49, tempClass: "HOT", prepMinutes: 16 },
    { id: "garlic-naan", name: "Garlic Naan", category: "North Indian", priceUsd: 3.99, tempClass: "HOT", prepMinutes: 7 },
    { id: "butter-naan", name: "Butter Naan", category: "North Indian", priceUsd: 3.49, tempClass: "HOT", prepMinutes: 6 },
    // South Indian (5 items — dosas, idli, vada)
    { id: "masala-dosa", name: "Masala Dosa", category: "South Indian", priceUsd: 13.99, tempClass: "HOT", prepMinutes: 12 },
    { id: "mysore-masala-dosa", name: "Mysore Masala Dosa", category: "South Indian", priceUsd: 14.99, tempClass: "HOT", prepMinutes: 13 },
    { id: "paneer-dosa", name: "Paneer Dosa", category: "South Indian", priceUsd: 15.49, tempClass: "HOT", prepMinutes: 14 },
    { id: "idli-sambhar", name: "Idli Sambhar", category: "South Indian", priceUsd: 10.99, tempClass: "HOT", prepMinutes: 9 },
    { id: "medu-vada", name: "Medu Vada Sambhar", category: "South Indian", priceUsd: 11.49, tempClass: "HOT", prepMinutes: 10 },
    // Snacks & Chaats (6 items — mix of HOT and AMBIENT)
    { id: "samosa-chaat", name: "Samosa Chaat", category: "Snacks & Chaats", priceUsd: 8.99, tempClass: "HOT", prepMinutes: 7 },
    { id: "punjabi-samosa", name: "Punjabi Samosa (2pc)", category: "Snacks & Chaats", priceUsd: 5.99, tempClass: "AMBIENT", prepMinutes: 4 },
    { id: "papdi-chaat", name: "Papdi Chaat", category: "Snacks & Chaats", priceUsd: 8.49, tempClass: "AMBIENT", prepMinutes: 5 },
    { id: "pani-puri", name: "Pani Puri (6pc)", category: "Snacks & Chaats", priceUsd: 7.49, tempClass: "AMBIENT", prepMinutes: 4 },
    { id: "bhel-puri", name: "Bhel Puri", category: "Snacks & Chaats", priceUsd: 7.99, tempClass: "AMBIENT", prepMinutes: 5 },
    { id: "pav-bhaji", name: "Pav Bhaji", category: "Snacks & Chaats", priceUsd: 11.99, tempClass: "HOT", prepMinutes: 10 },
    // Ice Creams, Kulfi & Falooda (7 items — COLD)
    { id: "badshah-falooda", name: "Badshah Falooda", category: "Ice Creams, Kulfi & Falooda", priceUsd: 9.99, tempClass: "COLD", prepMinutes: 2 },
    { id: "royal-mango-falooda", name: "Royal Mango Falooda", category: "Ice Creams, Kulfi & Falooda", priceUsd: 9.99, tempClass: "COLD", prepMinutes: 2 },
    { id: "malai-kulfi", name: "Malai Kulfi", category: "Ice Creams, Kulfi & Falooda", priceUsd: 5.99, tempClass: "COLD", prepMinutes: 1 },
    { id: "pistachio-kulfi", name: "Pistachio Kulfi", category: "Ice Creams, Kulfi & Falooda", priceUsd: 6.49, tempClass: "COLD", prepMinutes: 1 },
    { id: "kesar-pista-ice-cream", name: "Kesar Pista Ice Cream (Pint)", category: "Ice Creams, Kulfi & Falooda", priceUsd: 8.99, tempClass: "COLD", prepMinutes: 1 },
    { id: "mango-ice-cream-pint", name: "Alphonso Mango Ice Cream (Pint)", category: "Ice Creams, Kulfi & Falooda", priceUsd: 8.99, tempClass: "COLD", prepMinutes: 1 },
    { id: "rose-kulfi-falooda", name: "Rose Kulfi Falooda", category: "Ice Creams, Kulfi & Falooda", priceUsd: 10.49, tempClass: "COLD", prepMinutes: 2 },
];
// -----------------------------------------------------------------------------
// 10 Pre-created Riders across both Bakersfield branches
// -----------------------------------------------------------------------------
const RIDERS = [
    { code: "KW-R01", name: "Arjun Patel", phone: "+16615550101", homeBranch: "california-ave", vehicle: "Honda Civic (Silver)", hasHotBag: true, hasColdBag: true, status: "ONLINE_IDLE", acceptRate: 0.94, dLat: 0.008, dLng: -0.009 },
    { code: "KW-R02", name: "Priya Gill", phone: "+16615550102", homeBranch: "california-ave", vehicle: "Toyota Corolla (White)", hasHotBag: true, hasColdBag: true, status: "ONLINE_IDLE", acceptRate: 0.91, dLat: -0.011, dLng: 0.012 },
    { code: "KW-R03", name: "Marcus Hernandez", phone: "+16615550103", homeBranch: "california-ave", vehicle: "Hyundai Elantra (Blue)", hasHotBag: true, hasColdBag: false, status: "ONLINE_IDLE", acceptRate: 0.87, dLat: 0.004, dLng: 0.007 },
    { code: "KW-R04", name: "Simran Kaur", phone: "+16615550104", homeBranch: "california-ave", vehicle: "Toyota Prius (Gray)", hasHotBag: true, hasColdBag: true, status: "OFFLINE", acceptRate: 0.96, dLat: 0.015, dLng: -0.014 },
    { code: "KW-R05", name: "Devon Brooks", phone: "+16615550105", homeBranch: "california-ave", vehicle: "Nissan Sentra (Black)", hasHotBag: true, hasColdBag: true, status: "OFFLINE", acceptRate: 0.82, dLat: -0.016, dLng: -0.005 },
    { code: "KW-R06", name: "Gurpreet Singh", phone: "+16615550106", homeBranch: "panama-ln", vehicle: "Toyota Camry (Silver)", hasHotBag: true, hasColdBag: true, status: "ONLINE_IDLE", acceptRate: 0.95, dLat: 0.007, dLng: 0.006 },
    { code: "KW-R07", name: "Sofia Morales", phone: "+16615550107", homeBranch: "panama-ln", vehicle: "Honda Accord (Red)", hasHotBag: true, hasColdBag: true, status: "ONLINE_IDLE", acceptRate: 0.89, dLat: -0.012, dLng: -0.011 },
    { code: "KW-R08", name: "Harjot Brar", phone: "+16615550108", homeBranch: "panama-ln", vehicle: "Kia Forte (White)", hasHotBag: false, hasColdBag: true, status: "ONLINE_IDLE", acceptRate: 0.90, dLat: 0.005, dLng: -0.004 },
    { code: "KW-R09", name: "Vikram Sharma", phone: "+16615550109", homeBranch: "panama-ln", vehicle: "Mazda 3 (Dark Gray)", hasHotBag: true, hasColdBag: true, status: "OFFLINE", acceptRate: 0.93, dLat: 0.018, dLng: 0.009 },
    { code: "KW-R10", name: "Elena Navarro", phone: "+16615550110", homeBranch: "panama-ln", vehicle: "Honda Fit (Blue)", hasHotBag: true, hasColdBag: true, status: "OFFLINE", acceptRate: 0.85, dLat: -0.009, dLng: 0.017 },
];
// Deterministic local offsets (miles ≈ 0.5–4.5 mi) anchored to Nominatim-geocoded branches
const SAMPLE_OFFSETS = [
    { dLat: 0.010, dLng: -0.012, area: "Stockdale Hwy" },
    { dLat: 0.018, dLng: 0.008, area: "Truxtun Ave" },
    { dLat: -0.009, dLng: 0.014, area: "Ming Ave" },
    { dLat: 0.022, dLng: -0.016, area: "Brimhall Rd" },
    { dLat: -0.014, dLng: -0.008, area: "White Ln" },
    { dLat: 0.007, dLng: 0.019, area: "Wible Rd" },
    { dLat: -0.021, dLng: 0.005, area: "Ashe Rd" },
    { dLat: 0.013, dLng: -0.021, area: "Gosford Rd" },
    { dLat: 0.026, dLng: 0.014, area: "Rosedale Hwy" },
    { dLat: -0.012, dLng: 0.022, area: "Stine Rd" },
];
async function seed() {
    console.log("[Seed] Geocoding Kwality Bakersfield branches via Nominatim...");
    const branchCoords = {};
    for (let i = 0; i < BRANCH_SPECS.length; i++) {
        const b = BRANCH_SPECS[i];
        if (i > 0)
            await sleep(1200); // Respect Nominatim 1 req/sec rate limit
        const geo = await geocodeWithNominatim(b.geocodeQuery);
        branchCoords[b.id] = { lat: geo.lat, lng: geo.lng };
        console.log(`[Seed] Geocoded ${b.shortName}: (${geo.lat}, ${geo.lng}) — ${geo.displayName}`);
        await pool_1.pool.query(`INSERT INTO branches (id, name, short_name, address, city, state, postal_code, phone, timezone, open_time, close_time, lat, lng, geofence_radius_m)
       VALUES ($1,$2,$3,$4,'Bakersfield','CA',$5,$6,'America/Los_Angeles',$7,$8,$9,$10,100)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         short_name = EXCLUDED.short_name,
         address = EXCLUDED.address,
         postal_code = EXCLUDED.postal_code,
         phone = EXCLUDED.phone,
         open_time = EXCLUDED.open_time,
         close_time = EXCLUDED.close_time,
         lat = EXCLUDED.lat,
         lng = EXCLUDED.lng`, [b.id, b.name, b.shortName, b.address, b.postalCode, b.phone, b.openTime, b.closeTime, geo.lat, geo.lng]);
    }
    console.log("[Seed] Upserting 30 tagged menu items...");
    for (const item of MENU_ITEMS) {
        await pool_1.pool.query(`INSERT INTO menu_items (id, name, category, price_usd, temp_class, prep_minutes, is_available)
       VALUES ($1,$2,$3,$4,$5,$6,TRUE)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         category = EXCLUDED.category,
         price_usd = EXCLUDED.price_usd,
         temp_class = EXCLUDED.temp_class,
         prep_minutes = EXCLUDED.prep_minutes`, [item.id, item.name, item.category, item.priceUsd, item.tempClass, item.prepMinutes]);
    }
    console.log("[Seed] Upserting 10 pre-created riders...");
    const riderIds = [];
    for (const r of RIDERS) {
        const base = branchCoords[r.homeBranch];
        const res = await pool_1.pool.query(`INSERT INTO riders (employee_code, full_name, phone, home_branch_id, active_branch_id, vehicle_label, has_hot_bag, has_cold_bag, status, last_lat, last_lng, last_location_at, accept_rate)
       VALUES ($1,$2,$3,$4,$4,$5,$6,$7,$8,$9,$10,NOW(),$11)
       ON CONFLICT (phone) DO UPDATE SET
         full_name = EXCLUDED.full_name,
         home_branch_id = EXCLUDED.home_branch_id,
         vehicle_label = EXCLUDED.vehicle_label,
         has_hot_bag = EXCLUDED.has_hot_bag,
         has_cold_bag = EXCLUDED.has_cold_bag,
         last_lat = EXCLUDED.last_lat,
         last_lng = EXCLUDED.last_lng,
         last_location_at = NOW()
       RETURNING id`, [
            r.code,
            r.name,
            r.phone,
            r.homeBranch,
            r.vehicle,
            r.hasHotBag,
            r.hasColdBag,
            r.status,
            base.lat + r.dLat,
            base.lng + r.dLng,
            r.acceptRate,
        ]);
        riderIds.push(String(res.rows[0].id));
    }
    console.log("[Seed] Inserting active Bakersfield incentives...");
    await pool_1.pool.query(`DELETE FROM incentives WHERE title LIKE 'Kwality%'`);
    await pool_1.pool.query(`INSERT INTO incentives (title, description, branch_id, bonus_type, amount_usd, multiplier, starts_at, ends_at, is_active)
     VALUES
       ('Kwality Dinner Peak Bonus', 'Extra +$2.00 per delivered order during evening dinner rush (5:00-8:30 PM PT).', NULL, 'PER_ORDER_FLAT', 2.00, 1.00, NOW() - INTERVAL '1 day', NOW() + INTERVAL '30 days', TRUE),
       ('Kwality Cold-Chain Champion', 'Flat +$1.50 incentive on Panama Lane late-evening ice cream & falooda runs.', 'panama-ln', 'PER_ORDER_FLAT', 1.50, 1.00, NOW() - INTERVAL '1 day', NOW() + INTERVAL '30 days', TRUE)`);
    console.log("[Seed] Creating 20 sample Bakersfield orders (HOT_ONLY, COLD_ONLY, MIXED)...");
    const { hour } = (0, geo_1.getBakersfieldNow)();
    const orderTemplates = [
        { itemIds: ["shahi-paneer", "garlic-naan"], promo: "KWALITY10", tipUsd: 5.0, delivered: true },
        { itemIds: ["badshah-falooda", "malai-kulfi"], tipUsd: 3.5, delivered: true },
        { itemIds: ["butter-chicken", "garlic-naan", "royal-mango-falooda"], promo: "KWALITY10", tipUsd: 6.0, delivered: false },
        { itemIds: ["masala-dosa", "idli-sambhar"], tipUsd: 4.0, delivered: false },
        { itemIds: ["kesar-pista-ice-cream", "pistachio-kulfi"], tipUsd: 3.0, delivered: false },
        { itemIds: ["samosa-chaat", "dal-makhani", "badshah-falooda"], promo: "KWALITY10", tipUsd: 7.0, delivered: false },
        { itemIds: ["tandoori-chicken", "chicken-biryani"], promo: "KWALITY10", tipUsd: 6.5, delivered: true },
        { itemIds: ["mango-ice-cream-pint", "rose-kulfi-falooda"], tipUsd: 4.0, delivered: false },
        { itemIds: ["palak-paneer", "butter-naan"], tipUsd: 3.5, delivered: true },
        { itemIds: ["pav-bhaji", "papdi-chaat", "badshah-falooda"], tipUsd: 5.5, delivered: false },
    ];
    for (let idx = 0; idx < 20; idx++) {
        const orderNumber = `KW-SEED-${String(idx + 1).padStart(2, "0")}`;
        const existing = await pool_1.pool.query(`SELECT id FROM orders WHERE order_number = $1`, [orderNumber]);
        if (existing.rowCount && existing.rowCount > 0)
            continue;
        const branchId = idx % 2 === 0 ? "california-ave" : "panama-ln";
        const tpl = orderTemplates[idx % orderTemplates.length];
        const offset = SAMPLE_OFFSETS[idx % SAMPLE_OFFSETS.length];
        const branchBase = branchCoords[branchId];
        const dropLat = branchBase.lat + offset.dLat;
        const dropLng = branchBase.lng + offset.dLng;
        const dropAddress = `${1200 + idx * 115} ${offset.area}, Bakersfield, CA ${branchId === "california-ave" ? "93309" : "93313"}`;
        const custPhone = `+16615559${String(idx + 10).padStart(3, "0")}`;
        const custRes = await pool_1.pool.query(`INSERT INTO customers (full_name, phone, email, default_address, default_lat, default_lng)
       VALUES ($1,$2,$3,$4,$5,$6)
       ON CONFLICT (phone) DO UPDATE SET default_address = EXCLUDED.default_address
       RETURNING id`, [
            `Bakersfield Guest ${idx + 1}`,
            custPhone,
            `guest${idx + 1}@example.com`,
            dropAddress,
            dropLat,
            dropLng,
        ]);
        const customerId = String(custRes.rows[0].id);
        const selectedItems = tpl.itemIds
            .map((id) => MENU_ITEMS.find((m) => m.id === id))
            .map((m) => ({
            menuItemId: m.id,
            name: m.name,
            category: m.category,
            quantity: 1,
            unitPriceUsd: m.priceUsd,
            tempClass: m.tempClass,
            prepMinutes: m.prepMinutes,
        }));
        const orderTempType = (0, coldChain_1.classifyOrderTempType)(selectedItems);
        const meltLimit = (0, coldChain_1.getColdMeltLimitMinutes)(orderTempType);
        const subtotal = selectedItems.reduce((s, i) => s + i.unitPriceUsd * i.quantity, 0);
        const totals = (0, settlement_1.computeCustomerOrderTotals)({
            subtotalUsd: subtotal,
            promoCode: tpl.promo,
            deliveryFeeUsd: 3.99,
            tipUsd: tpl.tipUsd,
        });
        const prep = (0, prediction_1.predictFoodPrepTime)(branchId, selectedItems, hour, 2);
        const travel = (0, prediction_1.predictTravelTimeSync)(branchBase, { lat: dropLat, lng: dropLng }, hour);
        const assignedRiderId = tpl.delivered
            ? riderIds[branchId === "california-ave" ? 0 : 5]
            : null;
        const status = tpl.delivered ? "DELIVERED" : "CREATED";
        const ordId = crypto_1.default.randomUUID();
        const placedAt = new Date(Date.now() - (tpl.delivered ? (idx + 2) * 35 : idx * 2) * 60_000);
        await pool_1.pool.query(`INSERT INTO orders (
         id, order_number, branch_id, customer_id, assigned_rider_id, status, order_temp_type,
         drop_address, drop_lat, drop_lng, delivery_notes, delivery_otp,
         subtotal_usd, promo_code, promo_discount_usd, tax_usd, delivery_fee_usd, tip_usd, customer_total_usd,
         predicted_prep_minutes, predicted_ready_at, predicted_pickup_miles, predicted_drop_miles, predicted_branch_to_drop_m,
         cold_melt_limit_minutes, promised_sla_at, geofence_arrival_verified, placed_at, delivered_at
       ) VALUES (
         $1,$2,$3,$4,$5,$6,$7,
         $8,$9,$10,$11,'4821',
         $12,$13,$14,$15,$16,$17,$18,
         $19,$20,$21,$22,$23,
         $24,$25,$26,$27,$28
       )`, [
            ordId,
            orderNumber,
            branchId,
            customerId,
            assignedRiderId,
            status,
            orderTempType,
            dropAddress,
            dropLat,
            dropLng,
            orderTempType !== "HOT_ONLY" ? "Keep insulated cold bag upright" : "Leave at front porch",
            totals.subtotalUsd,
            totals.promoCode,
            totals.promoDiscountUsd,
            totals.taxUsd,
            totals.deliveryFeeUsd,
            totals.tipUsd,
            totals.customerTotalUsd,
            prep.prepMinutes,
            prep.readyAt.toISOString(),
            1.1,
            travel.distanceMiles,
            travel.durationMinutes,
            meltLimit,
            new Date(placedAt.getTime() + 40 * 60_000).toISOString(),
            tpl.delivered,
            placedAt.toISOString(),
            tpl.delivered ? new Date(placedAt.getTime() + 28 * 60_000).toISOString() : null,
        ]);
        for (const it of selectedItems) {
            await pool_1.pool.query(`INSERT INTO order_items (order_id, menu_item_id, name, category, quantity, unit_price_usd, temp_class, prep_minutes)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`, [ordId, it.menuItemId, it.name, it.category, it.quantity, it.unitPriceUsd, it.tempClass, it.prepMinutes]);
        }
        if (tpl.delivered && assignedRiderId) {
            const payout = (0, settlement_1.calculateRiderPayout)({
                distanceMiles: 1.1 + travel.distanceMiles,
                waitMinutes: 6.5,
                surgeMultiplier: 1.15,
                retryBumpUsd: 0,
                tipUsd: totals.tipUsd,
                incentiveBonusUsd: 2.0,
            });
            await pool_1.pool.query(`INSERT INTO earnings (
           rider_id, order_id, branch_id, distance_miles, wait_minutes,
           base_fee_usd, distance_fee_usd, waiting_fee_usd, surge_bonus_usd,
           incentive_bonus_usd, retry_bump_usd, tip_usd, total_payout_usd, surge_multiplier, settled_at
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)
         ON CONFLICT (order_id) DO NOTHING`, [
                assignedRiderId,
                ordId,
                branchId,
                payout.distanceMiles,
                payout.waitMinutes,
                payout.baseFeeUsd,
                payout.distanceFeeUsd,
                payout.waitingFeeUsd,
                payout.surgeBonusUsd,
                payout.incentiveBonusUsd,
                payout.retryBumpUsd,
                payout.tipUsd,
                payout.totalPayoutUsd,
                payout.surgeMultiplier,
                new Date(placedAt.getTime() + 28 * 60_000).toISOString(),
            ]);
        }
    }
    console.log("[Seed] Complete: 2 branches (Nominatim geocoded), 30 menu items, 10 riders, 20 orders.");
    await pool_1.pool.end();
}
seed().catch((err) => {
    console.error("[Seed] Failed:", err);
    process.exit(1);
});
//# sourceMappingURL=seed.js.map