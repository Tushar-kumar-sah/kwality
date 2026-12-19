import crypto from "crypto";
import type { NextFunction, Request, Response } from "express";
import jwt from "jsonwebtoken";
import { env } from "../config/env";

export interface RiderJwtPayload {
  sub: string; // rider UUID
  phone: string;
  role: "RIDER";
  name: string;
}

export interface AuthedRequest extends Request {
  rider?: RiderJwtPayload;
}

export function signRiderToken(payload: Omit<RiderJwtPayload, "role">): string {
  return jwt.sign(
    { ...payload, role: "RIDER" as const },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn as jwt.SignOptions["expiresIn"] }
  );
}

export function verifyRiderToken(token: string): RiderJwtPayload {
  const decoded = jwt.verify(token, env.jwtSecret) as RiderJwtPayload;
  if (!decoded?.sub || decoded.role !== "RIDER") {
    throw new Error("Invalid rider token");
  }
  return decoded;
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function requireRiderAuth(
  req: AuthedRequest,
  res: Response,
  next: NextFunction
): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith("Bearer ")) {
    res.status(401).json({ error: "Missing Bearer JWT token" });
    return;
  }
  try {
    req.rider = verifyRiderToken(header.slice(7));
    next();
  } catch {
    res.status(401).json({ error: "Invalid or expired JWT token" });
  }
}

export function requireIntegrationKey(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const key = String(req.headers["x-api-key"] || "");
  if (!key || !timingSafeEqualStr(key, env.integrationApiKey)) {
    res.status(401).json({ error: "Unauthorized integration API key" });
    return;
  }
  next();
}

export function requireAdminKey(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  const key = String(
    req.headers["x-admin-key"] || req.query.adminKey || ""
  );
  if (!key || !timingSafeEqualStr(key, env.adminApiKey)) {
    res.status(401).json({ error: "Unauthorized admin API key" });
    return;
  }
  next();
}
