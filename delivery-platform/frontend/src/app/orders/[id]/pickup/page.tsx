"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { CheckSquare, Flame, Package, Snowflake, Square } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { WaitingTimer } from "@/components/CountdownRing";
import {
  ColdChainWarning,
  ItemTempPill,
  OrderTempBadge,
} from "@/components/TempBadges";
import { useRiderSession } from "@/hooks/useRiderSession";
import { apiFetch } from "@/lib/api";
import { THEME } from "@/theme/tokens";
import type { Order, OrderItem, PackingSummary } from "@/types/domain";

/**
 * Screen 5: Pickup — order number, item checklist grouped Hot / Cold / Ambient,
 * waiting-time timer, and "Picked up" button.
 */
export default function PickupPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { token, booted, refreshAll } = useRiderSession();
  const [order, setOrder] = useState<Order | null>(null);
  const [packing, setPacking] = useState<PackingSummary | null>(null);
  const [checked, setChecked] = useState<Record<string, boolean>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (booted && !token) router.replace("/login");
  }, [booted, token, router]);

  useEffect(() => {
    if (!token || !id) return;
    apiFetch<{ order: Order; packing: PackingSummary }>(`/orders/${id}`, { token })
      .then((res) => {
        setOrder(res.order);
        setPacking(res.packing);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "Load failed"));
  }, [token, id]);

  if (!order || !packing) {
    return (
      <AppShell title="Pickup Checklist" showBottomNav={false}>
        <div className="py-12 text-center text-sm text-[var(--kw-muted)]">
          {error || "Loading pickup checklist…"}
        </div>
      </AppShell>
    );
  }

  const allItems = order.items;
  const allChecked = allItems.every((_, idx) => checked[String(idx)]);

  const toggleItem = (key: string) =>
    setChecked((prev) => ({ ...prev, [key]: !prev[key] }));

  const handlePickedUp = async () => {
    setBusy(true);
    setError(null);
    try {
      await apiFetch(`/orders/${order.id}/pickup`, {
        method: "POST",
        token,
      });
      await refreshAll();
      router.push(`/orders/${order.id}/navigate-customer`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not mark picked up");
    } finally {
      setBusy(false);
    }
  };

  const renderGroup = (
    title: string,
    bagLabel: string,
    items: OrderItem[],
    accent: string,
    icon: React.ReactNode
  ) => {
    if (items.length === 0) return null;
    return (
      <div
        className="space-y-2 rounded-2xl border p-3.5"
        style={{
          backgroundColor: THEME.brand.surface,
          borderColor: THEME.brand.border,
        }}
      >
        <div className="flex items-center justify-between">
          <span
            className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wide"
            style={{ color: accent }}
          >
            {icon}
            {title}
          </span>
          <span
            className="rounded-full px-2 py-0.5 text-[10px] font-bold text-white"
            style={{ backgroundColor: accent }}
          >
            {bagLabel}
          </span>
        </div>

        <div className="divide-y divide-[var(--kw-border)]">
          {items.map((item) => {
            const globalIdx = allItems.indexOf(item);
            const key = String(globalIdx);
            const isChecked = Boolean(checked[key]);
            return (
              <button
                key={key}
                type="button"
                onClick={() => toggleItem(key)}
                className="flex w-full items-center justify-between gap-2 py-2.5 text-left"
              >
                <div className="flex items-center gap-2.5">
                  {isChecked ? (
                    <CheckSquare className="h-5 w-5 shrink-0 text-emerald-600" />
                  ) : (
                    <Square className="h-5 w-5 shrink-0 text-[var(--kw-muted)]" />
                  )}
                  <div>
                    <div
                      className={`text-sm font-bold ${
                        isChecked ? "line-through opacity-60" : ""
                      }`}
                    >
                      {item.quantity}× {item.name}
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5">
                      <ItemTempPill tempClass={item.tempClass} />
                      {item.notes ? (
                        <span className="text-[11px] text-[var(--kw-muted)]">
                          {item.notes}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <AppShell
      title={`Order #${order.orderNumber}`}
      subtitle={`Verify packing at ${order.branchShortName || order.branchId}`}
      showBottomNav={false}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <OrderTempBadge type={order.orderTempType} />
          <span className="text-xs font-bold text-[var(--kw-muted)]">
            {allItems.reduce((s, i) => s + i.quantity, 0)} items total
          </span>
        </div>

        <WaitingTimer sinceIso={order.reachedRestaurantAt || new Date().toISOString()} />

        <ColdChainWarning
          type={order.orderTempType}
          meltLimitMinutes={order.coldMeltLimitMinutes}
        />

        {packing.separateBagsRequired ? (
          <div className="rounded-xl border border-purple-300 bg-purple-50 px-3 py-2 text-xs font-bold text-purple-900">
            Pack HOT &amp; COLD items in SEPARATE insulated bags before departing!
          </div>
        ) : null}

        {renderGroup(
          "Hot Items",
          "Place in Hot Bag",
          packing.groups.HOT,
          THEME.coldChain.hot,
          <Flame className="h-4 w-4" />
        )}
        {renderGroup(
          "Cold / Frozen Items",
          "Place in Cold Bag",
          packing.groups.COLD,
          THEME.coldChain.cold,
          <Snowflake className="h-4 w-4" />
        )}
        {renderGroup(
          "Ambient Snacks",
          "Dry Bag / Top",
          packing.groups.AMBIENT,
          THEME.coldChain.ambient,
          <Package className="h-4 w-4" />
        )}

        {error ? (
          <div className="rounded-xl bg-red-100 px-3 py-2 text-xs font-bold text-red-700">
            {error}
          </div>
        ) : null}

        <button
          type="button"
          disabled={!allChecked || busy}
          onClick={() => void handlePickedUp()}
          className="w-full rounded-2xl py-4 text-sm font-extrabold text-white shadow-lg transition active:scale-[0.98] disabled:opacity-40"
          style={{ backgroundColor: THEME.brand.saffron }}
        >
          {busy
            ? "Confirming pickup…"
            : allChecked
            ? "Picked Up — Start Delivery"
            : "Check all items above to confirm pickup"}
        </button>
      </div>
    </AppShell>
  );
}
