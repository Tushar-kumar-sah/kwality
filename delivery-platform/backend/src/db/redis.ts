import Redis from "ioredis";
import { env } from "../config/env";

export const REDIS_KEYS = {
  riderGeo: "kwality:riders:geo",
  riderMeta: (riderId: string) => `kwality:rider:meta:${riderId}`,
  offerLock: (offerId: string) => `kwality:offer:ttl:${offerId}`,
  orderActiveOffer: (orderId: string) => `kwality:order:offer:${orderId}`,
};

export const redis = new Redis(env.redisUrl, {
  maxRetriesPerRequest: 3,
  enableReadyCheck: true,
  lazyConnect: true,
});

redis.on("error", (err) => {
  console.error("[Redis] Connection error:", err.message);
});

export async function connectRedis(): Promise<void> {
  if (redis.status === "wait" || redis.status === "close") {
    await redis.connect();
  }
}

export async function setRiderLiveLocation(
  riderId: string,
  lat: number,
  lng: number,
  speedMph: number,
  recordedAtIso: string
): Promise<void> {
  const multi = redis.multi();
  // Note: Redis GEO uses (longitude, latitude) order!
  multi.geoadd(REDIS_KEYS.riderGeo, lng, lat, riderId);
  multi.hset(REDIS_KEYS.riderMeta(riderId), {
    lat: String(lat),
    lng: String(lng),
    speedMph: String(speedMph),
    recordedAt: recordedAtIso,
  });
  multi.expire(REDIS_KEYS.riderMeta(riderId), 300);
  await multi.exec();
}

export async function getRiderLiveLocation(
  riderId: string
): Promise<{ lat: number; lng: number; speedMph: number; recordedAt: string } | null> {
  const data = await redis.hgetall(REDIS_KEYS.riderMeta(riderId));
  if (!data || !data.lat || !data.lng) return null;
  return {
    lat: Number(data.lat),
    lng: Number(data.lng),
    speedMph: Number(data.speedMph || 0),
    recordedAt: data.recordedAt || new Date().toISOString(),
  };
}

export async function getNearbyRiderIds(
  lat: number,
  lng: number,
  radiusMiles: number
): Promise<Array<{ riderId: string; distanceMiles: number }>> {
  const results = (await redis.geosearch(
    REDIS_KEYS.riderGeo,
    "FROMLONLAT",
    lng,
    lat,
    "BYRADIUS",
    radiusMiles,
    "mi",
    "WITHDIST",
    "ASC"
  )) as Array<[string, string]>;

  return results.map(([riderId, dist]) => ({
    riderId,
    distanceMiles: Number(dist),
  }));
}

export async function setOfferTimer(
  offerId: string,
  orderId: string,
  riderId: string,
  ttlSeconds: number
): Promise<void> {
  const multi = redis.multi();
  multi.set(
    REDIS_KEYS.offerLock(offerId),
    JSON.stringify({ offerId, orderId, riderId }),
    "EX",
    ttlSeconds
  );
  multi.set(REDIS_KEYS.orderActiveOffer(orderId), offerId, "EX", ttlSeconds + 5);
  await multi.exec();
}

export async function isOfferTimerAlive(offerId: string): Promise<boolean> {
  const exists = await redis.exists(REDIS_KEYS.offerLock(offerId));
  return exists === 1;
}

export async function clearOfferTimer(
  offerId: string,
  orderId: string
): Promise<void> {
  const multi = redis.multi();
  multi.del(REDIS_KEYS.offerLock(offerId));
  multi.del(REDIS_KEYS.orderActiveOffer(orderId));
  await multi.exec();
}

export async function pingRedis(): Promise<boolean> {
  try {
    const res = await redis.ping();
    return res === "PONG";
  } catch {
    return false;
  }
}
