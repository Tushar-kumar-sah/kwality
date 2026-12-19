export const API_BASE_URL = (
  process.env.NEXT_PUBLIC_DISPATCH_API_URL || "http://localhost:4000"
).replace(/\/$/, "");

export const ADMIN_KEY_DEFAULT =
  process.env.NEXT_PUBLIC_ADMIN_API_KEY || "kwality-admin-dev-key";

export const OSRM_BASE_URL = (
  process.env.NEXT_PUBLIC_OSRM_URL || "https://router.project-osrm.org"
).replace(/\/$/, "");

export const TOKEN_STORAGE_KEY = "kwality_rider_jwt_v1";

export function getStoredToken(): string | null {
  if (typeof window === "undefined") return null;
  return window.localStorage.getItem(TOKEN_STORAGE_KEY);
}

export function setStoredToken(token: string | null): void {
  if (typeof window === "undefined") return;
  if (!token) {
    window.localStorage.removeItem(TOKEN_STORAGE_KEY);
  } else {
    window.localStorage.setItem(TOKEN_STORAGE_KEY, token);
  }
}

export async function apiFetch<T>(
  path: string,
  options?: RequestInit & { token?: string | null; adminKey?: string }
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options?.headers as Record<string, string> | undefined),
  };

  const token = options?.token ?? getStoredToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  if (options?.adminKey) headers["x-admin-key"] = options.adminKey;

  const res = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    cache: "no-store",
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      (data as { error?: string })?.error || `Request failed (${res.status})`
    );
  }
  return data as T;
}

export function haversineMeters(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number }
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function formatMiles(miles: number): string {
  return `${miles.toFixed(miles < 10 ? 1 : 0)} mi`;
}

export function formatUsd(amount: number): string {
  return `$${amount.toFixed(2)}`;
}
