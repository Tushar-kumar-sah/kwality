"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.haversineMiles = haversineMiles;
exports.haversineMeters = haversineMeters;
exports.isWithinGeofence = isWithinGeofence;
exports.getBakersfieldNow = getBakersfieldNow;
exports.isBranchOpen = isBranchOpen;
exports.isAnyBranchOpen = isAnyBranchOpen;
exports.normalizePhoneUS = normalizePhoneUS;
const dispatchConfig_1 = require("../config/dispatchConfig");
const env_1 = require("../config/env");
const EARTH_RADIUS_MILES = 3958.7613;
const METERS_PER_MILE = 1609.344;
function toRad(deg) {
    return (deg * Math.PI) / 180;
}
/**
 * Great-circle Haversine distance in statute miles.
 */
function haversineMiles(a, b) {
    const dLat = toRad(b.lat - a.lat);
    const dLng = toRad(b.lng - a.lng);
    const sinLat = Math.sin(dLat / 2);
    const sinLng = Math.sin(dLng / 2);
    const h = sinLat * sinLat +
        Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
    return 2 * EARTH_RADIUS_MILES * Math.asin(Math.min(1, Math.sqrt(h)));
}
function haversineMeters(a, b) {
    return haversineMiles(a, b) * METERS_PER_MILE;
}
function isWithinGeofence(riderPos, targetPos, radiusMeters) {
    const distanceMeters = haversineMeters(riderPos, targetPos);
    return {
        within: distanceMeters <= radiusMeters,
        distanceMeters: Math.round(distanceMeters),
    };
}
/**
 * Returns local clock details in Bakersfield timezone (America/Los_Angeles).
 */
function getBakersfieldNow(date = new Date()) {
    const parts = new Intl.DateTimeFormat("en-US", {
        timeZone: dispatchConfig_1.TIMEZONE,
        hour12: false,
        weekday: "short",
        hour: "2-digit",
        minute: "2-digit",
    }).formatToParts(date);
    const hourRaw = Number(parts.find((p) => p.type === "hour")?.value || 0);
    const hour = hourRaw === 24 ? 0 : hourRaw;
    const minute = Number(parts.find((p) => p.type === "minute")?.value || 0);
    const weekdayStr = parts.find((p) => p.type === "weekday")?.value || "Mon";
    const dayMap = {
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
        timeZone: dispatchConfig_1.TIMEZONE,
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
function isBranchOpen(branchId, at = new Date()) {
    if (env_1.env.isDev && env_1.env.allowOffHoursDev)
        return true;
    const cfg = dispatchConfig_1.BRANCH_OPERATING_HOURS[branchId];
    if (!cfg)
        return false;
    const { minutesSinceMidnight } = getBakersfieldNow(at);
    return (minutesSinceMidnight >= cfg.openMinutes &&
        minutesSinceMidnight < cfg.closeMinutes);
}
/**
 * Rider can go online if at least ONE Kwality branch is open (11:00 AM - 10:30 PM PT).
 */
function isAnyBranchOpen(at = new Date()) {
    return (isBranchOpen("california-ave", at) || isBranchOpen("panama-ln", at));
}
function normalizePhoneUS(raw) {
    const digits = raw.replace(/\D/g, "");
    if (digits.length === 10)
        return `+1${digits}`;
    if (digits.length === 11 && digits.startsWith("1"))
        return `+${digits}`;
    return raw.startsWith("+") ? raw : `+${digits}`;
}
//# sourceMappingURL=geo.js.map