"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.signRiderToken = signRiderToken;
exports.verifyRiderToken = verifyRiderToken;
exports.requireRiderAuth = requireRiderAuth;
exports.requireIntegrationKey = requireIntegrationKey;
exports.requireAdminKey = requireAdminKey;
const crypto_1 = __importDefault(require("crypto"));
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const env_1 = require("../config/env");
function signRiderToken(payload) {
    return jsonwebtoken_1.default.sign({ ...payload, role: "RIDER" }, env_1.env.jwtSecret, { expiresIn: env_1.env.jwtExpiresIn });
}
function verifyRiderToken(token) {
    const decoded = jsonwebtoken_1.default.verify(token, env_1.env.jwtSecret);
    if (!decoded?.sub || decoded.role !== "RIDER") {
        throw new Error("Invalid rider token");
    }
    return decoded;
}
function timingSafeEqualStr(a, b) {
    const bufA = Buffer.from(a);
    const bufB = Buffer.from(b);
    if (bufA.length !== bufB.length)
        return false;
    return crypto_1.default.timingSafeEqual(bufA, bufB);
}
function requireRiderAuth(req, res, next) {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
        res.status(401).json({ error: "Missing Bearer JWT token" });
        return;
    }
    try {
        req.rider = verifyRiderToken(header.slice(7));
        next();
    }
    catch {
        res.status(401).json({ error: "Invalid or expired JWT token" });
    }
}
function requireIntegrationKey(req, res, next) {
    const key = String(req.headers["x-api-key"] || "");
    if (!key || !timingSafeEqualStr(key, env_1.env.integrationApiKey)) {
        res.status(401).json({ error: "Unauthorized integration API key" });
        return;
    }
    next();
}
function requireAdminKey(req, res, next) {
    const key = String(req.headers["x-admin-key"] || req.query.adminKey || "");
    if (!key || !timingSafeEqualStr(key, env_1.env.adminApiKey)) {
        res.status(401).json({ error: "Unauthorized admin API key" });
        return;
    }
    next();
}
//# sourceMappingURL=auth.js.map