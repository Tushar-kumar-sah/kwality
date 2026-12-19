import {
  BRANCH_OPERATING_HOURS,
  TIMEZONE,
  type BranchId,
} from "../config/dispatchConfig";
import { env } from "../config/env";

const EARTH_RADIUS_MILES = 3958.7613;
const METERS_PER_MILE = 1609.344;

function toRad(deg: number): number {
  return (deg * Math.PI) / 180;
}

export interface LatLng {
  lat: number;
  lng: number;
}

/**
 * Great-circle Haversine distance in statute miles.
 */
export function haversineMiles(a: LatLng, b: LatLng): number {
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}

export function haversineMeters(a: LatLng, b: LatLng): number {
  return haversineMiles(a, b) * METERS_PER_MILE;
}

export function isWithinGeofence(
  riderPos: LatLng,
  targetPos: LatLng,
  radiusMeters: number
): { within: boolean; distanceMeters: number } {
  const distanceMeters = haversineMeters(riderPos, targetPos);
  return {
    within: distanceMeters <= radiusMeters,
    distanceMeters: Math.round(distanceMeters),
  };
}

/**
 * Returns local clock details in Bakersfield timezone (America/Los_Angeles).
 */
export function getBakersfieldNow(date: Date = new Date()): {
  hour: number;
  minute: number;
  minutesSinceMidnight: number;
  dayOfWeek: number; // 0 = Sun ... 6 = Sat
  isWeekend: boolean;
  formattedTime: string;
} {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    hour12: false,
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(date);

  const hourRaw = Number(parts.find((p) => p.type === "hour")?.value || 0);
  const hour = hourRaw === 24 ? 0 : hourRaw;
  const minute = Number(parts.find((p) => p.type === "minute")?.value || 0);
  const weekdayStr = parts.find((p) => p.type === "weekday")?.value || "Mon";
  const dayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const dayOfWeek = dayMap[weekdayStr] ?? 1;

  const formattedTime = new Intl.DateTimeFormat("en-US", {
    timeZone: TIMEZONE,
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(date);

  return {
    hour,
    minute,
    minutesSinceMidnight: hour * 60 + minute,
    dayOfWeek,
    isWeekend: dayOfWeek === 0 || dayOfWeek === 5 || dayOfWeek === 6,
    formattedTime,
  };
}

/**
 * Checks whether a specific branch is open right now in America/Los_Angeles.
 * Honors ALLOW_OFF_HOURS_DEV=true only outside production.
 */
export function isBranchOpen(
  branchId: BranchId,
  at: Date = new Date()
): boolean {
  if (env.isDev && env.allowOffHoursDev) return true;
  const cfg = BRANCH_OPERATING_HOURS[branchId];
  if (!cfg) return false;
  const { minutesSinceMidnight } = getBakersfieldNow(at);
  return (
    minutesSinceMidnight >= cfg.openMinutes &&
    minutesSinceMidnight < cfg.closeMinutes
  );
}

/**
 * Rider can go online if at least ONE Kwality branch is open (11:00 AM - 10:30 PM PT).
 */
export function isAnyBranchOpen(at: Date = new Date()): boolean {
  return (
    isBranchOpen("california-ave", at) || isBranchOpen("panama-ln", at)
  );
}

export function normalizePhoneUS(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (digits.length === 10) return `+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `+${digits}`;
  return raw.startsWith("+") ? raw : `+${digits}`;
}
