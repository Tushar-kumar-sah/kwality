"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Play, PlusCircle, RefreshCw } from "lucide-react";
import { RouteMap, type MapMarker } from "@/components/RouteMap";
import { OrderTempBadge } from "@/components/TempBadges";
import { ADMIN_KEY_DEFAULT, apiFetch, formatUsd } from "@/lib/api";
import { createAdminSocket } from "@/lib/socket";
import { THEME } from "@/theme/tokens";
import type {
  BranchId,
  BranchInfo,
  DispatchDebugSnapshot,
  Order,
  RiderProfile,
} from "@/types/domain";

interface LiveFleetResponse {
  branches: BranchInfo[];
  riders: RiderProfile[];
  orders: Order[];
  locationAnomalies: Array<{
    id: number;
    rider_id: string;
    speed_mph: number;
    rejection_reason: string;
    recorded_at: string;
  }>;
}

const PRESETS = [
  {
    id: "hot",
    label: "HOT: Shahi Paneer + Dal Makhani",
    items: [
      { menuItemId: "shahi-paneer", name: "Shahi Paneer", category: "North Indian", quantity: 1, unitPriceUsd: 16.99, tempClass: "HOT", prepMinutes: 14 },
      { menuItemId: "dal-makhani", name: "Dal Makhani", category: "North Indian", quantity: 1, unitPriceUsd: 14.99, tempClass: "HOT", prepMinutes: 12 },
    ],
  },
  {
    id: "cold",
    label: "COLD: Badshah Falooda + Malai Kulfi",
    items: [
      { menuItemId: "badshah-falooda", name: "Badshah Falooda", category: "Ice Creams, Kulfi & Falooda", quantity: 1, unitPriceUsd: 9.99, tempClass: "COLD", prepMinutes: 2 },
      { menuItemId: "malai-kulfi", name: "Malai Kulfi", category: "Ice Creams, Kulfi & Falooda", quantity: 2, unitPriceUsd: 5.99, tempClass: "COLD", prepMinutes: 1 },
    ],
  },
  {
    id: "mixed",
    label: "MIXED: Masala Dosa + Samosa Chaat + Falooda",
    items: [
      { menuItemId: "masala-dosa", name: "Masala Dosa", category: "South Indian", quantity: 1, unitPriceUsd: 13.99, tempClass: "HOT", prepMinutes: 12 },
      { menuItemId: "samosa-chaat", name: "Samosa Chaat", category: "Snacks & Chaats", quantity: 1, unitPriceUsd: 8.99, tempClass: "HOT", prepMinutes: 7 },
      { menuItemId: "badshah-falooda", name: "Badshah Falooda", category: "Ice Creams, Kulfi & Falooda", quantity: 1, unitPriceUsd: 9.99, tempClass: "COLD", prepMinutes: 2 },
    ],
  },
] as const;

/**
 * Owner / Admin Dispatch Debug & Live Rider Map View
 * Uses POST /admin/orders, GET /admin/dispatch/debug, GET /admin/riders/live.
 */
export default function AdminDispatchPage() {
  const [adminKey, setAdminKey] = useState(ADMIN_KEY_DEFAULT);
  const [fleet, setFleet] = useState<LiveFleetResponse | null>(null);
  const [debug, setDebug] = useState<DispatchDebugSnapshot | null>(null);
  const [branchId, setBranchId] = useState<BranchId>("california-ave");
  const [presetId, setPresetId] = useState<"hot" | "cold" | "mixed">("mixed");
  const [applyPromo, setApplyPromo] = useState(true);
  const [tipUsd, setTipUsd] = useState("5.00");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [liveRes, debugRes] = await Promise.all([
        apiFetch<LiveFleetResponse>("/admin/riders/live", { adminKey }),
        apiFetch<{ ok: boolean; snapshot: DispatchDebugSnapshot }>(
          "/admin/dispatch/debug",
          { adminKey }
        ),
      ]);
      setFleet(liveRes);
      setDebug(debugRes.snapshot);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load admin console");
    }
  }, [adminKey]);

  useEffect(() => {
    void loadAll();
    const sock = createAdminSocket(adminKey);
    sock.on("dispatch:debug", (snap: DispatchDebugSnapshot) => setDebug(snap));
    sock.on("order:status", () => void loadAll());
    return () => {
      sock.disconnect();
    };
  }, [adminKey, loadAll]);

  const handleRunDispatch = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const res = await apiFetch<{ ok: boolean; snapshot: DispatchDebugSnapshot }>(
        "/admin/dispatch/run",
        { method: "POST", adminKey }
      );
      setDebug(res.snapshot);
      await loadAll();
      setNotice(`Dispatch tick complete (${res.snapshot.assignments.length} offered).`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Dispatch tick failed");
    } finally {
      setBusy(false);
    }
  };

  const handleCreateFakeOrder = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const branch = fleet?.branches.find((b) => b.id === branchId);
      const baseLat = branch?.lat ?? 35.3688;
      const baseLng = branch?.lng ?? -119.0643;
      const preset = PRESETS.find((p) => p.id === presetId)!;

      const jitterLat = (Math.random() - 0.5) * 0.03;
      const jitterLng = (Math.random() - 0.5) * 0.03;

      const res = await apiFetch<{ ok: boolean; order: Order; dispatchSnapshot: DispatchDebugSnapshot }>(
        "/admin/orders",
        {
          method: "POST",
          adminKey,
          body: JSON.stringify({
            branchId,
            customer: {
              fullName: "Test Bakersfield Guest",
              phone: `+1661555${Math.floor(1000 + Math.random() * 8999)}`,
            },
            dropAddress: `Test Drop near ${branch?.shortName ?? branchId}, Bakersfield, CA`,
            dropLat: baseLat + jitterLat,
            dropLng: baseLng + jitterLng,
            tipUsd: Number(tipUsd) || 0,
            promoCode: applyPromo ? "KWALITY10" : null,
            items: preset.items,
          }),
        }
      );
      setDebug(res.dispatchSnapshot);
      await loadAll();
      setNotice(
        `Created ${res.order.orderNumber} (${res.order.orderTempType}) — OTP ${
          (res.order as Order & { deliveryOtp?: string }).deliveryOtp || "see DB"
        }`
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create test order");
    } finally {
      setBusy(false);
    }
  };

  const markers: MapMarker[] = [];
  if (fleet) {
    for (const b of fleet.branches) {
      markers.push({ lat: b.lat, lng: b.lng, label: `Branch: ${b.shortName}`, kind: "branch" });
    }
    for (const r of fleet.riders) {
      markers.push({
        lat: r.lat,
        lng: r.lng,
        label: `${r.fullName} (${r.status})`,
        kind: "rider",
      });
    }
    for (const o of fleet.orders.filter((x) => x.status !== "DELIVERED").slice(0, 12)) {
      markers.push({
        lat: o.dropLat,
        lng: o.dropLng,
        label: `#${o.orderNumber} (${o.orderTempType})`,
        kind: "customer",
      });
    }
  }

  return (
    <div
      className="min-h-screen px-4 py-6"
      style={{ backgroundColor: THEME.brand.cream, color: THEME.text.primary }}
    >
      <div className="mx-auto max-w-6xl space-y-5">
        <div
          className="flex flex-wrap items-center justify-between gap-3 rounded-3xl p-5 shadow-md"
          style={{ backgroundColor: THEME.brand.maroon, color: THEME.text.inverse }}
        >
          <div>
            <Link
              href="/home"
              className="mb-1 inline-flex items-center gap-1 text-xs font-bold opacity-80"
              style={{ color: THEME.brand.gold }}
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Back to Rider App
            </Link>
            <h1 className="text-2xl font-black tracking-tight">
              Kwality Dispatch Engine &amp; Live Map
            </h1>
            <p className="text-xs opacity-80">
              Hungarian cost matrix • Cold-chain melt protection • Bakersfield Fleet
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="password"
              value={adminKey}
              onChange={(e) => setAdminKey(e.target.value)}
              placeholder="Admin API Key"
              className="rounded-xl bg-white/15 px-3 py-2 text-xs font-bold text-white placeholder-white/60 outline-none"
            />
            <button
              type="button"
              onClick={() => void loadAll()}
              className="inline-flex items-center gap-1 rounded-xl bg-white/15 px-3 py-2 text-xs font-bold"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleRunDispatch()}
              className="inline-flex items-center gap-1 rounded-xl px-4 py-2 text-xs font-extrabold text-white"
              style={{ backgroundColor: THEME.brand.saffron }}
            >
              <Play className="h-3.5 w-3.5" />
              Run Dispatch Now
            </button>
          </div>
        </div>

        {error ? (
          <div className="rounded-2xl bg-red-100 px-4 py-2.5 text-xs font-bold text-red-700">
            {error}
          </div>
        ) : null}
        {notice ? (
          <div className="rounded-2xl bg-emerald-100 px-4 py-2.5 text-xs font-bold text-emerald-800">
            {notice}
          </div>
        ) : null}

        <div className="grid gap-5 lg:grid-cols-3">
          {/* Live Fleet Map */}
          <div
            className="space-y-3 rounded-3xl border p-4 lg:col-span-2"
            style={{
              backgroundColor: THEME.brand.surface,
              borderColor: THEME.brand.border,
            }}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-black">Live Bakersfield Fleet Map</h2>
              <span className="text-xs font-semibold text-[var(--kw-muted)]">
                K = Branch • R = Rider • C = Drop-off
              </span>
            </div>
            <RouteMap markers={markers} heightClass="h-80" />
          </div>

          {/* Fake Order Creator */}
          <div
            className="space-y-3 rounded-3xl border p-4"
            style={{
              backgroundColor: THEME.brand.surface,
              borderColor: THEME.brand.border,
            }}
          >
            <h2 className="flex items-center gap-1.5 text-base font-black">
              <PlusCircle className="h-4 w-4" style={{ color: THEME.brand.saffron }} />
              Create Test Order
            </h2>

            <label className="block text-xs font-bold">
              Pickup Branch
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value as BranchId)}
                className="mt-1 w-full rounded-xl border p-2.5 text-xs font-bold"
                style={{ borderColor: THEME.brand.border }}
              >
                <option value="california-ave">California Ave (5625)</option>
                <option value="panama-ln">Panama Lane (3541)</option>
              </select>
            </label>

            <label className="block text-xs font-bold">
              Cold-Chain Preset
              <select
                value={presetId}
                onChange={(e) => setPresetId(e.target.value as "hot" | "cold" | "mixed")}
                className="mt-1 w-full rounded-xl border p-2.5 text-xs font-bold"
                style={{ borderColor: THEME.brand.border }}
              >
                {PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs font-bold">
              Customer Tip (USD — 100% to rider)
              <input
                type="number"
                step="0.50"
                min="0"
                value={tipUsd}
                onChange={(e) => setTipUsd(e.target.value)}
                className="mt-1 w-full rounded-xl border p-2.5 text-xs font-bold"
                style={{ borderColor: THEME.brand.border }}
              />
            </label>

            <label className="flex items-center gap-2 text-xs font-bold">
              <input
                type="checkbox"
                checked={applyPromo}
                onChange={(e) => setApplyPromo(e.target.checked)}
              />
              Apply KWALITY10 (customer total only)
            </label>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleCreateFakeOrder()}
              className="w-full rounded-2xl py-3 text-xs font-extrabold text-white"
              style={{ backgroundColor: THEME.brand.maroon }}
            >
              Inject Order &amp; Match Rider
            </button>
          </div>
        </div>

        {/* Surge Counters */}
        {debug ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {(["california-ave", "panama-ln"] as const).map((id) => {
              const s = debug.surgeByBranch[id];
              return (
                <div
                  key={id}
                  className="rounded-3xl border p-4"
                  style={{
                    backgroundColor: THEME.brand.surface,
                    borderColor: THEME.brand.border,
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-black">{THEME.branch[id].label}</span>
                    <span
                      className="rounded-full px-2.5 py-0.5 text-xs font-black text-white"
                      style={{ backgroundColor: THEME.brand.saffron }}
                    >
                      Surge {s.multiplier}x
                    </span>
                  </div>
                  <div className="mt-1 text-xs text-[var(--kw-muted)]">
                    Open Orders: <strong>{s.openOrders}</strong> • Online Idle Riders:{" "}
                    <strong>{s.onlineIdleRiders}</strong> • Ratio:{" "}
                    <strong>{s.demandSupplyRatio}</strong>
                  </div>
                </div>
              );
            })}
          </div>
        ) : null}

        {/* Hungarian Cost Matrix */}
        <div
          className="overflow-x-auto rounded-3xl border p-4"
          style={{
            backgroundColor: THEME.brand.surface,
            borderColor: THEME.brand.border,
          }}
        >
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-black">Hungarian Cost Matrix (lower = better)</h2>
            <span className="text-xs text-[var(--kw-muted)]">
              Last tick: {debug ? new Date(debug.ranAt).toLocaleTimeString() : "—"}
            </span>
          </div>

          {!debug || debug.costMatrix.length === 0 || debug.ordersConsidered.length === 0 ? (
            <p className="py-6 text-center text-xs font-semibold text-[var(--kw-muted)]">
              No pending unassigned orders or online riders in the latest tick. Create a test order above!
            </p>
          ) : (
            <table className="w-full min-w-[640px] border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--kw-border)] text-left">
                  <th className="p-2 font-black">Rider</th>
                  {debug.ordersConsidered.map((o) => (
                    <th key={o.id} className="p-2 font-black">
                      <div>#{o.orderNumber}</div>
                      <div className="mt-0.5">
                        <OrderTempBadge type={o.orderTempType} />
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {debug.costMatrix.map((row, rIdx) => {
                  const rider = debug.ridersConsidered[rIdx];
                  return (
                    <tr
                      key={rider?.id || rIdx}
                      className="border-b border-[var(--kw-border)]"
                    >
                      <td className="p-2 font-bold">
                        <div>{rider?.name}</div>
                        <div className="text-[10px] text-[var(--kw-muted)]">
                          Accept {Math.round((rider?.acceptRate || 0) * 100)}%
                        </div>
                      </td>
                      {row.map((cell) => {
                        const matched = debug.assignments.some(
                          (a) =>
                            a.riderId === cell.riderId &&
                            a.orderId === cell.orderId
                        );
                        return (
                          <td
                            key={cell.orderId}
                            className="p-2 align-top"
                            style={{
                              backgroundColor: matched
                                ? THEME.semantic.onlineBg
                                : "transparent",
                            }}
                          >
                            <div className="font-mono text-sm font-black">
                              {cell.feasible ? cell.totalCost.toFixed(1) : "BLOCKED"}
                              {matched ? " ✓" : ""}
                            </div>
                            <div className="text-[10px] text-[var(--kw-muted)]">
                              w1:{cell.w1Cost} w2:{cell.w2Cost} w3:{cell.w3Cost} w4:{cell.w4Cost}
                              {cell.meltRiskPenalty > 0 ? ` melt:+${cell.meltRiskPenalty}` : ""}
                              {cell.bagPenalty > 0 ? ` bag:+${cell.bagPenalty}` : ""}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Matched Offers & Recent Anomalies */}
        <div className="grid gap-4 lg:grid-cols-2">
          <div
            className="rounded-3xl border p-4"
            style={{
              backgroundColor: THEME.brand.surface,
              borderColor: THEME.brand.border,
            }}
          >
            <h3 className="mb-2 text-sm font-black">Latest Matched Offers</h3>
            {!debug || debug.assignments.length === 0 ? (
              <p className="text-xs text-[var(--kw-muted)]">No offers dispatched in last tick.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {debug.assignments.map((a) => (
                  <div
                    key={`${a.riderId}-${a.orderId}`}
                    className="flex items-center justify-between rounded-xl p-2.5"
                    style={{ backgroundColor: THEME.brand.cream }}
                  >
                    <div>
                      <strong>{a.riderName}</strong> → #{a.orderNumber}
                      <div className="text-[10px] text-[var(--kw-muted)]">
                        Cost {a.totalCost.toFixed(1)}
                      </div>
                    </div>
                    <span className="font-black text-emerald-700">
                      {formatUsd(a.estimatedPayoutUsd)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div
            className="rounded-3xl border p-4"
            style={{
              backgroundColor: THEME.brand.surface,
              borderColor: THEME.brand.border,
            }}
          >
            <h3 className="mb-2 text-sm font-black">GPS Jump Anomalies</h3>
            {!fleet || fleet.locationAnomalies.length === 0 ? (
              <p className="text-xs text-[var(--kw-muted)]">No impossible GPS jumps logged.</p>
            ) : (
              <div className="space-y-2 text-xs">
                {fleet.locationAnomalies.map((an) => (
                  <div
                    key={an.id}
                    className="rounded-xl bg-red-50 p-2.5 text-red-800"
                  >
                    {an.rejection_reason}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
