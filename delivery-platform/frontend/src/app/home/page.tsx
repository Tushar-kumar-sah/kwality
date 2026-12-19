"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  Flame,
  Navigation,
  Power,
  RefreshCw,
  Snowflake,
  Store,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ColdChainWarning, OrderTempBadge } from "@/components/TempBadges";
import { useRiderSession } from "@/hooks/useRiderSession";
import { formatUsd } from "@/lib/api";
import { THEME } from "@/theme/tokens";
import type { BranchId, Order } from "@/types/domain";

function routeForOrder(ord: Order): string {
  switch (ord.status) {
    case "ACCEPTED":
      return `/orders/${ord.id}/navigate-branch`;
    case "REACHED_RESTAURANT":
      return `/orders/${ord.id}/pickup`;
    case "PICKED_UP":
      return `/orders/${ord.id}/navigate-customer`;
    case "REACHED_CUSTOMER":
      return `/orders/${ord.id}/deliver`;
    default:
      return `/orders/${ord.id}/navigate-branch`;
  }
}

/**
 * Screen 2: Rider Home — online/offline toggle, today's earnings, active branch zone,
 * hours-aware "Kitchen closed" gate (11:00 AM - 10:30 PM PT).
 */
export default function HomePage() {
  const router = useRouter();
  const { token, booted, me, activeOrders, toggleOnline, refreshAll } =
    useRiderSession();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (booted && !token) router.replace("/login");
  }, [booted, token, router]);

  if (!booted || !token || !me) {
    return (
      <AppShell title="Kwality Rider" subtitle="Connecting to Bakersfield…">
        <div className="py-12 text-center text-sm font-semibold text-[var(--kw-muted)]">
          Loading rider dashboard…
        </div>
      </AppShell>
    );
  }

  const { rider, branches, today, kitchenOpenNow, bakersfieldTime, allowOffHoursDev } =
    me;
  const isOnline = rider.status !== "OFFLINE";
  const selectedBranchId: BranchId =
    rider.activeBranchId || rider.homeBranchId || "california-ave";

  const handleToggle = async () => {
    setBusy(true);
    await toggleOnline(!isOnline, selectedBranchId);
    setBusy(false);
  };

  const handleBranchSwitch = async (branchId: BranchId) => {
    setBusy(true);
    await toggleOnline(isOnline, branchId);
    setBusy(false);
  };

  return (
    <AppShell
      title={`Hi, ${rider.fullName.split(" ")[0]}`}
      subtitle={`${bakersfieldTime} PT • ${rider.vehicleLabel}`}
    >
      <div className="space-y-4">
        {/* Hours-aware Banner */}
        {!kitchenOpenNow && !allowOffHoursDev ? (
          <div
            className="flex items-start gap-2.5 rounded-2xl border p-3.5"
            style={{
              backgroundColor: THEME.semantic.dangerBg,
              borderColor: "#FCA5A5",
              color: THEME.semantic.danger,
            }}
          >
            <Clock className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <div className="text-sm font-black">Kitchen closed</div>
              <div className="text-xs opacity-90">
                Both Kwality Bakersfield branches operate 11:00 AM – 10:30 PM PT
                (Cal Ave closes 10:00 PM). You cannot go online outside hours.
              </div>
            </div>
          </div>
        ) : null}

        {/* Online / Offline Hero Card */}
        <div
          className="rounded-3xl border p-5 shadow-sm"
          style={{
            backgroundColor: THEME.brand.surface,
            borderColor: isOnline ? THEME.semantic.online : THEME.brand.border,
          }}
        >
          <div className="flex items-center justify-between gap-3">
            <div>
              <span
                className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide"
                style={{
                  backgroundColor: isOnline
                    ? THEME.semantic.onlineBg
                    : THEME.semantic.offlineBg,
                  color: isOnline ? THEME.semantic.online : THEME.semantic.offline,
                }}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: isOnline
                      ? THEME.semantic.online
                      : THEME.semantic.offline,
                  }}
                />
                {rider.status.replace("_", " ")}
              </span>
              <h2 className="mt-2 text-lg font-black">
                {isOnline
                  ? "Ready for Kwality Offers"
                  : kitchenOpenNow || allowOffHoursDev
                  ? "You are Offline"
                  : "Kitchen Closed"}
              </h2>
              <p className="text-xs text-[var(--kw-muted)]">
                Accept rate: {Math.round(rider.acceptRate * 100)}% •{" "}
                {rider.hasHotBag ? "Hot Bag ✓" : "No Hot Bag"} •{" "}
                {rider.hasColdBag ? "Cold Bag ✓" : "No Cold Bag"}
              </p>
            </div>

            <button
              type="button"
              disabled={busy || (!isOnline && !kitchenOpenNow && !allowOffHoursDev)}
              onClick={handleToggle}
              className="flex h-16 w-16 shrink-0 flex-col items-center justify-center rounded-2xl font-extrabold text-white shadow-md transition active:scale-95 disabled:opacity-40"
              style={{
                backgroundColor: isOnline
                  ? THEME.semantic.danger
                  : THEME.semantic.online,
              }}
            >
              <Power className="h-5 w-5" />
              <span className="mt-0.5 text-[10px]">
                {isOnline ? "GO OFF" : "GO ON"}
              </span>
            </button>
          </div>
        </div>

        {/* Today's Earnings Snapshot */}
        <Link
          href="/earnings"
          className="block rounded-3xl p-5 shadow-md transition active:scale-[0.99]"
          style={{
            backgroundColor: THEME.brand.maroon,
            color: THEME.text.inverse,
          }}
        >
          <div className="flex items-center justify-between">
            <span
              className="text-[11px] font-extrabold uppercase tracking-wider"
              style={{ color: THEME.brand.gold }}
            >
              Today&apos;s Earnings
            </span>
            <span className="text-xs font-bold opacity-80">Breakdown →</span>
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-3xl font-black tabular-nums">
              {formatUsd(today.totalPayoutUsd)}
            </span>
            <span className="text-xs font-semibold opacity-85">
              {today.ordersCount} deliveries • {formatUsd(today.tipsUsd)} tips
            </span>
          </div>
        </Link>

        {/* Active Branch Zone Switcher */}
        <div
          className="rounded-3xl border p-4"
          style={{
            backgroundColor: THEME.brand.surface,
            borderColor: THEME.brand.border,
          }}
        >
          <div className="mb-3 flex items-center justify-between">
            <div className="text-sm font-black">Active Branch Zone</div>
            <button
              type="button"
              onClick={() => void refreshAll()}
              className="inline-flex items-center gap-1 text-xs font-bold"
              style={{ color: THEME.brand.saffron }}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Sync
            </button>
          </div>

          <div className="grid grid-cols-1 gap-2.5">
            {branches.map((b) => {
              const selected = selectedBranchId === b.id;
              const palette = THEME.branch[b.id];
              return (
                <button
                  key={b.id}
                  type="button"
                  disabled={busy}
                  onClick={() => void handleBranchSwitch(b.id)}
                  className="flex items-center justify-between rounded-2xl border-2 p-3 text-left transition"
                  style={{
                    borderColor: selected ? palette.color : THEME.brand.border,
                    backgroundColor: selected ? palette.bg : THEME.brand.cream,
                  }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <Store
                        className="h-4 w-4 shrink-0"
                        style={{ color: palette.color }}
                      />
                      <span className="truncate text-sm font-black">
                        {b.shortName}
                      </span>
                      <span
                        className="rounded-full px-2 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: b.isOpenNow
                            ? THEME.semantic.onlineBg
                            : THEME.semantic.dangerBg,
                          color: b.isOpenNow
                            ? THEME.semantic.online
                            : THEME.semantic.danger,
                        }}
                      >
                        {b.isOpenNow ? "Open" : "Closed"}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-[var(--kw-muted)]">
                      {b.address} • {b.hoursLabel}
                    </div>
                  </div>
                  {b.surgeMultiplier && b.surgeMultiplier > 1 ? (
                    <span
                      className="ml-2 inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-1 text-[11px] font-black text-white"
                      style={{ backgroundColor: THEME.brand.saffron }}
                    >
                      <Zap className="h-3 w-3" />
                      {b.surgeMultiplier}x
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>

        {/* Active Deliveries */}
        <div
          className="rounded-3xl border p-4"
          style={{
            backgroundColor: THEME.brand.surface,
            borderColor: THEME.brand.border,
          }}
        >
          <div className="mb-2.5 text-sm font-black">
            Active Deliveries ({activeOrders.length})
          </div>
          {activeOrders.length === 0 ? (
            <div className="rounded-2xl bg-[var(--kw-cream)] p-4 text-center text-xs font-semibold text-[var(--kw-muted)]">
              <div className="mb-1 flex justify-center gap-2 opacity-60">
                <Flame className="h-4 w-4" />
                <Snowflake className="h-4 w-4" />
              </div>
              {isOnline
                ? "Listening for Socket.io dispatch offers every 10s…"
                : "Go online during branch hours to receive offers."}
            </div>
          ) : (
            <div className="space-y-3">
              {activeOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="space-y-2.5 rounded-2xl border p-3.5"
                  style={{
                    backgroundColor: THEME.brand.cream,
                    borderColor: THEME.brand.border,
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-black">
                        #{ord.orderNumber} • {ord.branchShortName || ord.branchId}
                      </div>
                      <div className="text-xs text-[var(--kw-muted)]">
                        {ord.dropAddress}
                      </div>
                    </div>
                    <span
                      className="shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        backgroundColor: THEME.brand.maroon,
                        color: THEME.text.inverse,
                      }}
                    >
                      {ord.status.replace(/_/g, " ")}
                    </span>
                  </div>

                  <OrderTempBadge type={ord.orderTempType} />
                  <ColdChainWarning
                    type={ord.orderTempType}
                    meltLimitMinutes={ord.coldMeltLimitMinutes}
                  />

                  <Link
                    href={routeForOrder(ord)}
                    className="flex w-full items-center justify-center gap-1.5 rounded-xl py-2.5 text-xs font-extrabold text-white"
                    style={{ backgroundColor: THEME.brand.saffron }}
                  >
                    <Navigation className="h-3.5 w-3.5" />
                    Continue Delivery
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
