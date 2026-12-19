"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.redis = exports.REDIS_KEYS = void 0;
exports.connectRedis = connectRedis;
exports.setRiderLiveLocation = setRiderLiveLocation;
exports.getRiderLiveLocation = getRiderLiveLocation;
exports.getNearbyRiderIds = getNearbyRiderIds;
exports.setOfferTimer = setOfferTimer;
exports.isOfferTimerAlive = isOfferTimerAlive;
exports.clearOfferTimer = clearOfferTimer;
exports.pingRedis = pingRedis;
const ioredis_1 = __importDefault(require("ioredis"));
const env_1 = require("../config/env");
exports.REDIS_KEYS = {
    riderGeo: "kwality:riders:geo",
    riderMeta: (riderId) => `kwality:rider:meta:${riderId}`,
    offerLock: (offerId) => `kwality:offer:ttl:${offerId}`,
    orderActiveOffer: (orderId) => `kwality:order:offer:${orderId}`,
};
exports.redis = new ioredis_1.default(env_1.env.redisUrl, {
    maxRetriesPerRequest: 3,
    enableReadyCheck: true,
    lazyConnect: true,
});
exports.redis.on("error", (err) => {
    console.error("[Redis] Connection error:", err.message);
});
async function connectRedis() {
    if (exports.redis.status === "wait" || exports.redis.status === "close") {
        await exports.redis.connect();
    }
}
async function setRiderLiveLocation(riderId, lat, lng, speedMph, recordedAtIso) {
    const multi = exports.redis.multi();
    // Note: Redis GEO uses (longitude, latitude) order!
    multi.geoadd(exports.REDIS_KEYS.riderGeo, lng, lat, riderId);
    multi.hset(exports.REDIS_KEYS.riderMeta(riderId), {
        lat: String(lat),
        lng: String(lng),
        speedMph: String(speedMph),
        recordedAt: recordedAtIso,
    });
    multi.expire(exports.REDIS_KEYS.riderMeta(riderId), 300);
    await multi.exec();
}
async function getRiderLiveLocation(riderId) {
    const data = await exports.redis.hgetall(exports.REDIS_KEYS.riderMeta(riderId));
    if (!data || !data.lat || !data.lng)
        return null;
    return {
        lat: Number(data.lat),
        lng: Number(data.lng),
        speedMph: Number(data.speedMph || 0),
        recordedAt: data.recordedAt || new Date().toISOString(),
    };
}
async function getNearbyRiderIds(lat, lng, radiusMiles) {
    const results = (await exports.redis.geosearch(exports.REDIS_KEYS.riderGeo, "FROMLONLAT", lng, lat, "BYRADIUS", radiusMiles, "mi", "WITHDIST", "ASC"));
    return results.map(([riderId, dist]) => ({
        riderId,
        distanceMiles: Number(dist),
    }));
}
async function setOfferTimer(offerId, orderId, riderId, ttlSeconds) {
    const multi = exports.redis.multi();
    multi.set(exports.REDIS_KEYS.offerLock(offerId), JSON.stringify({ offerId, orderId, riderId }), "EX", ttlSeconds);
    multi.set(exports.REDIS_KEYS.orderActiveOffer(orderId), offerId, "EX", ttlSeconds + 5);
    await multi.exec();
}
async function isOfferTimerAlive(offerId) {
    const exists = await exports.redis.exists(exports.REDIS_KEYS.offerLock(offerId));
    return exists === 1;
}
async function clearOfferTimer(offerId, orderId) {
    const multi = exports.redis.multi();
    multi.del(exports.REDIS_KEYS.offerLock(offerId));
    multi.del(exports.REDIS_KEYS.orderActiveOffer(orderId));
    await multi.exec();
}
async function pingRedis() {
    try {
        const res = await exports.redis.ping();
        return res === "PONG";
    }
    catch {
        return false;
    }
}
//# sourceMappingURL=redis.js.map