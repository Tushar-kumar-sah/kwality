import { DISPATCH_CONFIG } from "../config/dispatchConfig";
import { pool } from "../db/pool";
import { getRiderLiveLocation, setRiderLiveLocation } from "../db/redis";
import { haversineMiles } from "../utils/geo";

export interface LocationPingResult {
  accepted: boolean;
  reason?: string;
  speedMph: number;
  recordedAt: string;
}

/**
 * Ingests a rider GPS ping (expected every ~5s):
 * 1. Validates bounds and implied speed against previous Redis GEO point.
 * 2. Rejects impossible GPS jumps (> maxValidSpeedMph = 110 mph) while logging the anomaly.
 * 3. Writes accepted points to Redis GEO + rider_locations_log + riders table.
 */
export async function recordRiderLocationPing(params: {
  riderId: string;
  lat: number;
  lng: number;
  accuracyM?: number;
  reportedSpeedMph?: number;
}): Promise<LocationPingResult> {
  const now = new Date();
  const recordedAt = now.toISOString();

  if (
    !Number.isFinite(params.lat) ||
    !Number.isFinite(params.lng) ||
    Math.abs(params.lat) > 90 ||
    Math.abs(params.lng) > 180
  ) {
    return {
      accepted: false,
      reason: "Invalid GPS coordinates",
      speedMph: 0,
      recordedAt,
    };
  }

  let impliedSpeedMph = params.reportedSpeedMph ?? 0;
  let accepted = true;
  let rejectionReason: string | null = null;

  const prev = await getRiderLiveLocation(params.riderId);
  if (prev) {
    const dtHours = Math.max(
      1 / 3600,
      (now.getTime() - new Date(prev.recordedAt).getTime()) / 3_600_000
    );
    const distMiles = haversineMiles(
      { lat: prev.lat, lng: prev.lng },
      { lat: params.lat, lng: params.lng }
    );
    // Ignore tiny jitter (< 0.03 mi / ~50 m) so stationary GPS noise isn't flagged
    if (distMiles > 0.03 && dtHours < 0.25) {
      impliedSpeedMph = distMiles / dtHours;
      if (impliedSpeedMph > DISPATCH_CONFIG.maxValidSpeedMph) {
        accepted = false;
        rejectionReason = `Impossible jump detected: ${Math.round(
          impliedSpeedMph
        )} mph (${distMiles.toFixed(2)} mi in ${Math.round(dtHours * 3600)}s)`;
      }
    }
  }

  // Always audit into rider_locations_log
  await pool.query(
    `INSERT INTO rider_locations_log
       (rider_id, lat, lng, accuracy_m, speed_mph, accepted, rejection_reason, recorded_at)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
    [
      params.riderId,
      params.lat,
      params.lng,
      params.accuracyM ?? null,
      Math.round(impliedSpeedMph * 10) / 10,
      accepted,
      rejectionReason,
      recordedAt,
    ]
  );

  if (accepted) {
    await setRiderLiveLocation(
      params.riderId,
      params.lat,
      params.lng,
      Math.round(impliedSpeedMph * 10) / 10,
      recordedAt
    );

    await pool.query(
      `UPDATE riders
          SET last_lat = $2, last_lng = $3, last_location_at = $4
        WHERE id = $1`,
      [params.riderId, params.lat, params.lng, recordedAt]
    );
  }

  return {
    accepted,
    reason: rejectionReason ?? undefined,
    speedMph: Math.round(impliedSpeedMph * 10) / 10,
    recordedAt,
  };
}
