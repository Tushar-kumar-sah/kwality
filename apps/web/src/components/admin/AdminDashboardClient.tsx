"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  LayoutDashboard,
  ShoppingBag,
  Truck,
  UtensilsCrossed,
  Store,
  Users,
  Car,
  CreditCard,
  Tag,
  Sparkles,
  BarChart3,
  Shield,
  RefreshCw,
  LogOut,
  Lock,
} from "lucide-react";
import {
  KWALITY_TOPICS,
  subscribeKwalityRealtime,
  type KwalityDatabase,
  type BranchId,
  type OrderStatus,
} from "@kwality/shared";
import { KwalityLogo } from "@/components/KwalityLogo";
import { AdminModules } from "@/components/admin/AdminModules";

const NAV_ITEMS = [
  { id: "overview", label: "Overview", icon: LayoutDashboard },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "dispatch", label: "Live Dispatch", icon: Truck },
  { id: "menu", label: "Menu Management", icon: UtensilsCrossed },
  { id: "branches", label: "Branches", icon: Store },
  { id: "customers", label: "Customers", icon: Users },
  { id: "drivers", label: "Drivers", icon: Car },
  { id: "payments", label: "Payments", icon: CreditCard },
  { id: "promotions", label: "Promotions", icon: Tag },
  { id: "catering", label: "Catering", icon: Sparkles },
  { id: "reports", label: "Reports", icon: BarChart3 },
  { id: "staff", label: "Staff & RBAC", icon: Shield },
] as const;

const ORDER_STATUSES: OrderStatus[] = [
  "PAID",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "DRIVER_ASSIGNED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
];

export function AdminDashboardClient({
  initialDb,
  adminLabel,
}: {
  initialDb: KwalityDatabase;
  adminLabel: string;
}) {
  const router = useRouter();
  const [db, setDb] = useState<KwalityDatabase>(initialDb);
  const [activeTab, setActiveTab] = useState<string>("overview");
  const [branchFilter, setBranchFilter] = useState<BranchId | "ALL">("ALL");
  const [loading, setLoading] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [liveStatus, setLiveStatus] = useState<
    "connecting" | "connected" | "disconnected"
  >("connecting");

  const handleUnauthorized = useCallback(() => {
    router.replace("/admin/login");
    router.refresh();
  }, [router]);

  const fetchState = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/state", { cache: "no-store" });
      if (res.status === 401 || res.status === 403) {
        handleUnauthorized();
        return;
      }
      if (res.ok) {
        const data = await res.json();
        setDb(data);
      }
    } finally {
      setLoading(false);
    }
  }, [handleUnauthorized]);

  // Live Supabase Realtime WebSocket subscription for instant order/driver/catering updates
  useEffect(() => {
    const handle = subscribeKwalityRealtime({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      topics: [KWALITY_TOPICS.owner],
      onStatusChange: setLiveStatus,
      onEvent: (_topic, payload) => {
        if (
          payload.type === "DRIVER_LOCATION" &&
          payload.driverId &&
          typeof payload.lat === "number" &&
          typeof payload.lng === "number"
        ) {
          setDb((prev) => ({
            ...prev,
            drivers: prev.drivers.map((d) =>
              d.id === payload.driverId
                ? {
                    ...d,
                    currentLat: payload.lat,
                    currentLng: payload.lng,
                    lastLocationAt: new Date(payload.ts).toISOString(),
                  }
                : d
            ),
          }));
          return;
        }
        void fetchState();
      },
    });
    return () => handle.close();
  }, [fetchState]);

  const mutate = async (payload: Record<string, unknown>): Promise<{ ok: boolean; error?: string }> => {
    const res = await fetch("/api/admin/mutate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (res.status === 401 || res.status === 403) {
      handleUnauthorized();
      return { ok: false, error: "Session expired." };
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      return {
        ok: false,
        error: typeof data?.error === "string" ? data.error : "Action failed.",
      };
    }
    setDb(data);
    return { ok: true };
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await fetch("/api/admin/auth/logout", { method: "POST" });
    } finally {
      router.replace("/admin/login");
      router.refresh();
    }
  };

  const filteredOrders = db.orders.filter(
    (o) => branchFilter === "ALL" || o.branchId === branchFilter
  );
  const totalSales = filteredOrders.reduce((s, o) => s + o.total, 0);
  const deliveryOrders = filteredOrders.filter(
    (o) => o.orderType === "DELIVERY"
  ).length;
  const pickupOrders = filteredOrders.filter(
    (o) => o.orderType === "PICKUP"
  ).length;

  return (
    <div className="min-h-screen flex flex-col lg:flex-row">
      {/* Sidebar */}
      <aside className="w-full lg:w-64 bg-[#3D070D] text-[#FAF6F0] flex flex-col shrink-0">
        <div className="p-5 border-b border-white/10 flex items-center justify-between lg:justify-center">
          <KwalityLogo variant="dark" size="sm" />
        </div>
        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-xs font-semibold whitespace-nowrap transition cursor-pointer ${
                  active
                    ? "bg-[#A81820] text-white shadow-sm"
                    : "text-[#F5EDE2]/80 hover:bg-white/10"
                }`}
              >
                <item.icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      </aside>

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="bg-white border-b border-[#E7DAC8] px-6 py-4 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-serif text-2xl font-bold text-[#241918]">
                {NAV_ITEMS.find((n) => n.id === activeTab)?.label ?? "Dashboard"}
              </h1>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-800">
                <Lock className="w-3 h-3" />
                Protected
              </span>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                  liveStatus === "connected"
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-amber-50 border-amber-200 text-amber-700"
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    liveStatus === "connected"
                      ? "bg-emerald-500"
                      : "bg-amber-500"
                  }`}
                />
                {liveStatus === "connected" ? "Live WS" : "Syncing"}
              </span>
            </div>
            <p className="text-xs text-[#6C5B57]">
              Kwality Central Management • Signed in as{" "}
              <strong className="text-[#241918]">{adminLabel}</strong>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              value={branchFilter}
              onChange={(e) =>
                setBranchFilter(e.target.value as BranchId | "ALL")
              }
              className="rounded-xl border border-[#E7DAC8] bg-[#FAF6F0] px-3 py-2 text-xs font-semibold"
            >
              <option value="ALL">All Branches</option>
              <option value="california-ave">California Avenue</option>
              <option value="panama-ln">Panama Lane</option>
            </select>

            <button
              onClick={fetchState}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#E7DAC8] px-3 py-2 text-xs font-semibold hover:bg-[#FAF6F0] cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${loading ? "animate-spin" : ""}`}
              />
              <span>Sync</span>
            </button>

            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#A81820]/30 bg-[#FAF6F0] px-3 py-2 text-xs font-semibold text-[#A81820] hover:bg-[#A81820] hover:text-white transition cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
            </button>
          </div>
        </header>

        <main className="p-6 space-y-6 flex-1">
          {activeTab === "overview" && (
            <div className="space-y-6">
              {/* KPI Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white border border-[#E7DAC8] p-5 shadow-xs">
                  <div className="text-xs text-[#6C5B57]">Total Orders</div>
                  <div className="text-3xl font-bold text-[#241918] mt-1">
                    {filteredOrders.length}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E7DAC8] p-5 shadow-xs">
                  <div className="text-xs text-[#6C5B57]">Total Sales</div>
                  <div className="text-3xl font-bold text-[#A81820] mt-1">
                    ${totalSales.toFixed(2)}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E7DAC8] p-5 shadow-xs">
                  <div className="text-xs text-[#6C5B57]">Delivery Orders</div>
                  <div className="text-3xl font-bold text-[#241918] mt-1">
                    {deliveryOrders}
                  </div>
                </div>
                <div className="rounded-2xl bg-white border border-[#E7DAC8] p-5 shadow-xs">
                  <div className="text-xs text-[#6C5B57]">Pickup Orders</div>
                  <div className="text-3xl font-bold text-[#241918] mt-1">
                    {pickupOrders}
                  </div>
                </div>
              </div>

              {/* Sales Overview Chart + Top Selling Items */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 rounded-2xl bg-white border border-[#E7DAC8] p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-serif text-xl font-bold">
                      Sales Overview
                    </h3>
                    <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                      ↑ 14% vs yesterday
                    </span>
                  </div>
                  <div className="w-full h-48">
                    <svg
                      viewBox="0 0 600 180"
                      className="w-full h-full overflow-visible"
                      aria-label="Hourly Sales Chart"
                    >
                      <defs>
                        <linearGradient id="salesFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#A81820" stopOpacity="0.24" />
                          <stop offset="100%" stopColor="#A81820" stopOpacity="0.01" />
                        </linearGradient>
                      </defs>
                      {[35, 75, 115, 155].map((y) => (
                        <line
                          key={y}
                          x1="0"
                          y1={y}
                          x2="600"
                          y2={y}
                          stroke="#F0E6D8"
                          strokeWidth="1"
                        />
                      ))}
                      <path
                        d="M 10 148 L 95 136 L 180 120 L 265 110 L 350 92 L 435 66 L 520 52 L 590 28 L 590 160 L 10 160 Z"
                        fill="url(#salesFill)"
                      />
                      <path
                        d="M 10 148 L 95 136 L 180 120 L 265 110 L 350 92 L 435 66 L 520 52 L 590 28"
                        fill="none"
                        stroke="#A81820"
                        strokeWidth="3"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                      {[
                        [10, 148, "8 AM"],
                        [95, 136, "10 AM"],
                        [180, 120, "12 PM"],
                        [265, 110, "2 PM"],
                        [350, 92, "4 PM"],
                        [435, 66, "6 PM"],
                        [520, 52, "8 PM"],
                        [590, 28, "10 PM"],
                      ].map(([cx, cy, label]) => (
                        <g key={String(label)}>
                          <circle
                            cx={Number(cx)}
                            cy={Number(cy)}
                            r="4"
                            fill="#FFFFFF"
                            stroke="#A81820"
                            strokeWidth="2.5"
                          />
                          <text
                            x={Number(cx)}
                            y="175"
                            textAnchor="middle"
                            fontSize="10"
                            fill="#6C5B57"
                          >
                            {label}
                          </text>
                        </g>
                      ))}
                    </svg>
                  </div>
                </div>

                <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
                  <h3 className="font-serif text-xl font-bold mb-4">
                    Top Selling Items
                  </h3>
                  <div className="space-y-2.5 text-xs">
                    {db.menuItems
                      .filter((m) => m.popular)
                      .slice(0, 4)
                      .map((item, idx) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between p-2 rounded-xl bg-[#FAF6F0]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <img
                              src={item.image}
                              alt={item.name}
                              className="w-9 h-9 rounded-lg object-cover shrink-0"
                            />
                            <span className="font-semibold text-[#241918] truncate">
                              {item.name}
                            </span>
                          </div>
                          <span className="font-bold text-[#A81820] shrink-0 ml-2">
                            {42 - idx * 4} sold
                          </span>
                        </div>
                      ))}
                  </div>
                </div>
              </div>

              {/* Live Incoming Orders */}
              <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
                <div className="flex items-center justify-between mb-4">
                  <h3 className="font-serif text-xl font-bold">
                    Live Incoming Orders
                  </h3>
                  <button
                    onClick={() => setActiveTab("orders")}
                    className="text-xs font-semibold text-[#A81820] hover:underline cursor-pointer"
                  >
                    Manage All →
                  </button>
                </div>
                <div className="space-y-3">
                  {filteredOrders.slice(0, 5).map((ord) => (
                    <div
                      key={ord.id}
                      className="rounded-xl bg-[#FAF6F0] border border-[#E7DAC8] p-4 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div>
                        <strong className="text-sm text-[#241918]">
                          #{ord.orderNumber} — {ord.customerName}
                        </strong>
                        <div className="text-[#6C5B57]">
                          {ord.orderType} • {ord.items.length} item(s) • $
                          {ord.total.toFixed(2)}
                        </div>
                      </div>
                      <span className="rounded-full bg-[#A81820] text-white px-3 py-1 font-semibold">
                        {ord.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {activeTab === "orders" && (
            <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
              <h3 className="font-serif text-xl font-bold mb-4">
                Order Management ({filteredOrders.length})
              </h3>
              <div className="space-y-3">
                {filteredOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-xl border border-[#E7DAC8] bg-[#FAF6F0] p-4 flex flex-wrap items-center justify-between gap-4 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="font-bold text-sm text-[#241918]">
                        #{ord.orderNumber} — {ord.customerName} ({ord.orderType})
                      </div>
                      <div className="text-[#6C5B57]">
                        Branch: {ord.branchId} • Total:{" "}
                        <strong className="text-[#A81820]">
                          ${ord.total.toFixed(2)}
                        </strong>
                        {(ord.tip ?? 0) > 0 ? ` (incl. $${(ord.tip ?? 0).toFixed(2)} tip)` : ""}
                        {(ord.refundedAmount ?? 0) > 0
                          ? ` • Refunded: $${(ord.refundedAmount ?? 0).toFixed(2)}`
                          : ""}{" "}
                        • {ord.customerPhone}
                      </div>
                      <div className="text-[#241918]">
                        {ord.items
                          .map((i) => `${i.quantity}x ${i.name}`)
                          .join(", ")}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        value={ord.status}
                        onChange={(e) =>
                          mutate({
                            action: "UPDATE_ORDER_STATUS",
                            orderId: ord.id,
                            status: e.target.value,
                          })
                        }
                        className="rounded-lg border border-[#E7DAC8] bg-white px-3 py-1.5 font-semibold"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab !== "overview" && activeTab !== "orders" && (
            <AdminModules
              activeTab={activeTab}
              db={db}
              branchFilter={branchFilter}
              mutate={mutate}
            />
          )}
        </main>
      </div>
    </div>
  );
}
