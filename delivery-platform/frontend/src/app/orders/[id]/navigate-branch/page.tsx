"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CheckCircle2, MapPin, Phone, Store } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { RouteMap } from "@/components/RouteMap";
import { ColdChainWarning, OrderTempBadge } from "@/components/TempBadges";
import { useRiderSession } from "@/hooks/useRiderSession";
import { apiFetch, haversineMeters } from "@/lib/api";
import { THEME } from "@/theme/tokens";
import type { Order } from "@/types/domain";

const GEOFENCE_RADIUS_M = 100;

/**
 * Screen 4: Navigate to Branch — Leaflet map + OSRM/fallback route + 100m geofence.
 * "Reached restaurant" is enabled ONLY when rider distance <= 100 m.
 */
export default function NavigateBranchPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { token, booted, currentLocation, refreshAll, simulateLocation } =
    useRiderSession();
  const [order, setOrder] = useState<Order | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (booted && !token) router.replace("/login");
  }, [booted, token, router]);

  useEffect(() => {
    if (!token || !id) return;
    apiFetch<{ order: Order }>(`/orders/${id}`, { token })
      .then((res) => setOrder(res.order))
      .catch((err) => setError(err instanceof Error ? err.message : "Failed to load order"));
  }, [token, id]);

  if (!order) {
    return (
      <AppShell title="Navigate to Branch" showBottomNav={false}>
        <div className="py-12 text-center text-sm text-[var(--kw-muted)]">
          {error || "Loading pickup route…"}
        </div>
      </AppShell>
    );
  }

  const branchPos = {
    lat: order.branchLat ?? 35.3688,
    lng: order.branchLng ?? -119.0643,
  };
  const riderPos = currentLocation ?? branchPos;
  const distMeters = Math.round(haversineMeters(riderPos, branchPos));
  const withinGeofence = distMeters <= GEOFENCE_RADIUS_M;

  const handleReached = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/orders/${order.id}/reached-restaurant`, {
        method: "POST",
        token,
        body: JSON.stringify({ lat: riderPos.lat, lng: riderPos.lng }),
      });
      await refreshAll();
      router.push(`/orders/${order.id}/pickup`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Outside 100 m geofence");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title={`Pickup #${order.orderNumber}`}
      subtitle={`Head to ${order.branchShortName || order.branchId}`}
      showBottomNav={false}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <OrderTempBadge type={order.orderTempType} />
          <span
            className="rounded-full px-2.5 py-0.5 text-xs font-extrabold tabular-nums"
            style={{
              backgroundColor: withinGeofence
                ? THEME.semantic.onlineBg
                : THEME.semantic.warningBg,
              color: withinGeofence
                ? THEME.semantic.online
                : THEME.semantic.warning,
            }}
          >
            {distMeters} m away
          </span>
        </div>

        <ColdChainWarning
          type={order.orderTempType}
          meltLimitMinutes={order.coldMeltLimitMinutes}
        />

        <RouteMap
          from={riderPos}
          to={branchPos}
          geofenceCenter={branchPos}
          geofenceRadiusM={GEOFENCE_RADIUS_M}
          markers={[
            { lat: riderPos.lat, lng: riderPos.lng, label: "You (Rider)", kind: "rider" },
            {
              lat: branchPos.lat,
              lng: branchPos.lng,
              label: order.branchShortName || "Kwality Branch",
              kind: "branch",
            },
          ]}
          heightClass="h-72"
        />

        <div
          className="space-y-2 rounded-2xl border p-4"
          style={{
            backgroundColor: THEME.brand.surface,
            borderColor: THEME.brand.border,
          }}
        >
          <div className="flex items-center gap-2 text-sm font-black">
            <Store className="h-4 w-4" style={{ color: THEME.brand.maroon }} />
            {order.branchName || order.branchShortName}
          </div>
          <div className="flex items-start gap-2 text-xs text-[var(--kw-muted)]">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            {order.branchAddress}
          </div>
          {order.branchPhone ? (
            <a
              href={`tel:${order.branchPhone}`}
              className="inline-flex items-center gap-1.5 text-xs font-bold"
              style={{ color: THEME.brand.maroon }}
            >
              <Phone className="h-3.5 w-3.5" />
              Call Branch ({order.branchPhone})
            </a>
          ) : null}
        </div>

        {error ? (
          <div className="rounded-xl bg-red-100 px-3 py-2 text-xs font-bold text-red-700">
            {error}
          </div>
        ) : null}

        <button
          type="button"
          disabled={!withinGeofence || busy}
          onClick={() => void handleReached()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-extrabold text-white shadow-lg transition active:scale-[0.98] disabled:opacity-40"
          style={{
            backgroundColor: withinGeofence
              ? THEME.semantic.online
              : THEME.text.muted,
          }}
        >
          <CheckCircle2 className="h-5 w-5" />
          {withinGeofence
            ? "Reached Restaurant"
            : `Move within 100 m (${distMeters} m away)`}
        </button>

        {/* Dev helper for testing geofence from desktop browser */}
        {!withinGeofence ? (
          <button
            type="button"
            onClick={() =>
              void simulateLocation(branchPos.lat + 0.00025, branchPos.lng + 0.0002)
            }
            className="w-full rounded-xl border border-dashed py-2 text-[11px] font-bold text-[var(--kw-muted)]"
            style={{ borderColor: THEME.brand.border }}
          >
            [Dev QA] Simulate arrival inside 100 m branch geofence
          </button>
        ) : null}
      </div>
    </AppShell>
  );
}
