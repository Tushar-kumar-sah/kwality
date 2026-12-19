"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { MapPin, Navigation, PhoneCall, StickyNote, User } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { MeltCountdownBanner } from "@/components/CountdownRing";
import { RouteMap } from "@/components/RouteMap";
import { OrderTempBadge } from "@/components/TempBadges";
import { useRiderSession } from "@/hooks/useRiderSession";
import { apiFetch } from "@/lib/api";
import { THEME } from "@/theme/tokens";
import type { Order } from "@/types/domain";

/**
 * Screen 6: Navigate to Customer — Leaflet map + route, customer address/notes,
 * masked call button placeholder, cold-item melt countdown if applicable.
 */
export default function NavigateCustomerPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { token, booted, currentLocation, refreshAll } = useRiderSession();
  const [order, setOrder] = useState<Order | null>(null);
  const [callBanner, setCallBanner] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (booted && !token) router.replace("/login");
  }, [booted, token, router]);

  useEffect(() => {
    if (!token || !id) return;
    apiFetch<{ order: Order }>(`/orders/${id}`, { token })
      .then((res) => setOrder(res.order))
      .catch((err) => setError(err instanceof Error ? err.message : "Load failed"));
  }, [token, id]);

  if (!order) {
    return (
      <AppShell title="Deliver Order" showBottomNav={false}>
        <div className="py-12 text-center text-sm text-[var(--kw-muted)]">
          {error || "Loading drop-off route…"}
        </div>
      </AppShell>
    );
  }

  const riderPos = currentLocation ?? {
    lat: order.branchLat ?? 35.3688,
    lng: order.branchLng ?? -119.0643,
  };
  const dropPos = { lat: order.dropLat, lng: order.dropLng };

  const handleReachedCustomer = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/orders/${order.id}/reached-customer`, {
        method: "POST",
        token,
      });
      await refreshAll();
      router.push(`/orders/${order.id}/deliver`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update status");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppShell
      title={`Drop #${order.orderNumber}`}
      subtitle={`En route to ${order.customerName}`}
      showBottomNav={false}
    >
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <OrderTempBadge type={order.orderTempType} />
          <span className="text-xs font-bold text-[var(--kw-muted)]">
            {order.predictedDropMiles.toFixed(1)} mi trip
          </span>
        </div>

        <MeltCountdownBanner
          pickedUpAt={order.pickedUpAt}
          meltLimitMinutes={order.coldMeltLimitMinutes}
        />

        <RouteMap
          from={riderPos}
          to={dropPos}
          markers={[
            { lat: riderPos.lat, lng: riderPos.lng, label: "You (Rider)", kind: "rider" },
            { lat: dropPos.lat, lng: dropPos.lng, label: order.customerName, kind: "customer" },
          ]}
          heightClass="h-72"
        />

        <div
          className="space-y-2.5 rounded-2xl border p-4"
          style={{
            backgroundColor: THEME.brand.surface,
            borderColor: THEME.brand.border,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-black">
              <User className="h-4 w-4" style={{ color: THEME.brand.maroon }} />
              {order.customerName}
            </div>
            <button
              type="button"
              onClick={() => setCallBanner((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor: THEME.brand.creamAlt,
                color: THEME.brand.maroon,
              }}
            >
              <PhoneCall className="h-3.5 w-3.5" />
              Masked Call
            </button>
          </div>

          {callBanner ? (
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-800">
              Masked relay placeholder: connects via Kwality dispatch proxy (+1 661-555-0199) so customer phone numbers stay private.
            </div>
          ) : null}

          <div className="flex items-start gap-2 text-xs text-[var(--kw-muted)]">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{order.dropAddress}</span>
          </div>

          {order.deliveryNotes ? (
            <div
              className="flex items-start gap-2 rounded-xl p-2.5 text-xs font-semibold"
              style={{ backgroundColor: THEME.brand.cream }}
            >
              <StickyNote className="mt-0.5 h-3.5 w-3.5 shrink-0" />
              <span>{order.deliveryNotes}</span>
            </div>
          ) : null}
        </div>

        {error ? (
          <div className="rounded-xl bg-red-100 px-3 py-2 text-xs font-bold text-red-700">
            {error}
          </div>
        ) : null}

        <button
          type="button"
          disabled={busy}
          onClick={() => void handleReachedCustomer()}
          className="flex w-full items-center justify-center gap-2 rounded-2xl py-4 text-sm font-extrabold text-white shadow-lg transition active:scale-[0.98] disabled:opacity-50"
          style={{ backgroundColor: THEME.brand.saffron }}
        >
          <Navigation className="h-4 w-4" />
          {busy ? "Updating…" : "Reached Customer"}
        </button>
      </div>
    </AppShell>
  );
}
