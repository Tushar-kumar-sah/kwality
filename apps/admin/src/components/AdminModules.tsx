"use client";

import React from "react";
import {
  MapPin,
  PauseCircle,
  PlayCircle,
  CheckCircle2,
  XCircle,
  Shield,
  CreditCard,
  Tag,
  Sparkles,
  BarChart3,
  Truck,
} from "lucide-react";
import type { KwalityDatabase, BranchId } from "@kwality/shared";

interface ModuleProps {
  activeTab: string;
  db: KwalityDatabase;
  branchFilter: BranchId | "ALL";
  mutate: (payload: Record<string, unknown>) => Promise<void>;
}

export function AdminModules({
  activeTab,
  db,
  branchFilter,
  mutate,
}: ModuleProps) {
  const filteredOrders = db.orders.filter(
    (o) => branchFilter === "ALL" || o.branchId === branchFilter
  );

  if (activeTab === "dispatch") {
    const activeDeliveries = filteredOrders.filter(
      (o) =>
        o.orderType === "DELIVERY" &&
        !["DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED"].includes(o.status)
    );
    const availableDrivers = db.drivers.filter((d) => d.status === "AVAILABLE");

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="rounded-2xl bg-white border border-[#E7DAC8] p-5">
            <span className="text-xs text-[#6C5B57]">Available Drivers</span>
            <div className="text-2xl font-bold text-emerald-700 mt-1">
              {availableDrivers.length}
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-[#E7DAC8] p-5">
            <span className="text-xs text-[#6C5B57]">Busy Drivers</span>
            <div className="text-2xl font-bold text-[#A81820] mt-1">
              {db.drivers.filter((d) => d.status === "BUSY").length}
            </div>
          </div>
          <div className="rounded-2xl bg-white border border-[#E7DAC8] p-5">
            <span className="text-xs text-[#6C5B57]">Active Deliveries</span>
            <div className="text-2xl font-bold text-[#241918] mt-1">
              {activeDeliveries.length}
            </div>
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
          <h3 className="font-serif text-xl font-bold mb-4 flex items-center gap-2">
            <Truck className="w-5 h-5 text-[#A81820]" />
            <span>Delivery Queue &amp; Manual Driver Assignment</span>
          </h3>
          <div className="space-y-3">
            {activeDeliveries.map((ord) => (
              <div
                key={ord.id}
                className="rounded-xl border border-[#E7DAC8] p-4 flex flex-wrap items-center justify-between gap-4 bg-[#FAF6F0]"
              >
                <div>
                  <div className="font-bold text-sm">
                    #{ord.orderNumber} — {ord.customerName}
                  </div>
                  <div className="text-xs text-[#6C5B57]">
                    {ord.deliveryAddress || "Bakersfield, CA"} • Status:{" "}
                    <strong className="text-[#A81820]">{ord.status}</strong>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <select
                    value={ord.driverId || ""}
                    onChange={(e) => {
                      if (e.target.value) {
                        mutate({
                          action: "ASSIGN_DRIVER",
                          orderId: ord.id,
                          driverId: e.target.value,
                        });
                      }
                    }}
                    className="rounded-lg border border-[#E7DAC8] bg-white px-3 py-1.5 text-xs font-medium"
                  >
                    <option value="">Assign Driver...</option>
                    {db.drivers.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name} ({d.status})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === "menu") {
    return (
      <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="font-serif text-xl font-bold">
            Menu &amp; Branch Availability ({db.menuItems.length} items)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7DAC8] text-[#6C5B57]">
                <th className="py-3 pr-4">Dish</th>
                <th className="py-3 pr-4">Category</th>
                <th className="py-3 pr-4">Price</th>
                <th className="py-3 pr-4">California Ave</th>
                <th className="py-3">Panama Lane</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EDE2]">
              {db.menuItems.map((item) => (
                <tr key={item.id}>
                  <td className="py-3 pr-4 font-semibold text-[#241918]">
                    {item.name}
                  </td>
                  <td className="py-3 pr-4 text-[#6C5B57]">{item.category}</td>
                  <td className="py-3 pr-4 font-bold text-[#A81820]">
                    ${item.price.toFixed(2)}
                  </td>
                  {(["california-ave", "panama-ln"] as const).map((bId) => {
                    const enabled = item.availableBranches.includes(bId);
                    return (
                      <td key={bId} className="py-3 pr-4">
                        <button
                          onClick={() =>
                            mutate({
                              action: "TOGGLE_MENU_BRANCH",
                              itemId: item.id,
                              branchId: bId,
                            })
                          }
                          className={`rounded-full px-3 py-1 text-[11px] font-semibold cursor-pointer ${
                            enabled
                              ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                              : "bg-red-50 text-[#A81820] border border-red-200"
                          }`}
                        >
                          {enabled ? "Available" : "Unavailable"}
                        </button>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeTab === "branches") {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {db.branches.map((branch) => (
          <div
            key={branch.id}
            className="rounded-2xl bg-white border border-[#E7DAC8] p-6 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-serif text-xl font-bold">{branch.name}</h3>
                <p className="text-xs text-[#6C5B57] flex items-center gap-1 mt-1">
                  <MapPin className="w-3.5 h-3.5 text-[#A81820]" />
                  {branch.address}, {branch.cityStateZip}
                </p>
              </div>
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  branch.isOrderingPaused
                    ? "bg-red-100 text-[#A81820]"
                    : "bg-emerald-100 text-emerald-800"
                }`}
              >
                {branch.isOrderingPaused ? "Paused" : "Accepting Orders"}
              </span>
            </div>

            <div className="text-xs text-[#6C5B57] space-y-1">
              <div>Phone: {branch.phone}</div>
              <div>Hours: {branch.hours}</div>
              <div>
                Delivery: {branch.deliveryRadiusMiles} mi radius • $
                {branch.deliveryFee.toFixed(2)} fee
              </div>
            </div>

            <button
              onClick={() =>
                mutate({ action: "TOGGLE_BRANCH_PAUSE", branchId: branch.id })
              }
              className={`inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold cursor-pointer ${
                branch.isOrderingPaused
                  ? "bg-emerald-700 text-white"
                  : "bg-[#A81820] text-white"
              }`}
            >
              {branch.isOrderingPaused ? (
                <>
                  <PlayCircle className="w-4 h-4" /> Resume Online Ordering
                </>
              ) : (
                <>
                  <PauseCircle className="w-4 h-4" /> Pause Online Ordering
                </>
              )}
            </button>
          </div>
        ))}
      </div>
    );
  }

  if (activeTab === "customers") {
    return (
      <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
        <h3 className="font-serif text-xl font-bold mb-4">
          Customers ({db.customers.length})
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7DAC8] text-[#6C5B57]">
                <th className="py-3 pr-4">Name</th>
                <th className="py-3 pr-4">Contact</th>
                <th className="py-3 pr-4">Orders</th>
                <th className="py-3 pr-4">Total Spent</th>
                <th className="py-3">Saved Address</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EDE2]">
              {db.customers.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 pr-4 font-semibold">{c.name}</td>
                  <td className="py-3 pr-4 text-[#6C5B57]">
                    {c.phone} • {c.email}
                  </td>
                  <td className="py-3 pr-4 font-bold">{c.totalOrders}</td>
                  <td className="py-3 pr-4 font-bold text-[#A81820]">
                    ${c.totalSpent.toFixed(2)}
                  </td>
                  <td className="py-3 text-[#6C5B57]">
                    {c.savedAddresses[0] ?? "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeTab === "drivers") {
    return (
      <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
        <h3 className="font-serif text-xl font-bold mb-4">
          Drivers ({db.drivers.length})
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {db.drivers.map((d) => (
            <div
              key={d.id}
              className="rounded-xl border border-[#E7DAC8] p-4 bg-[#FAF6F0] space-y-2 text-xs"
            >
              <div className="flex items-center justify-between">
                <strong className="text-sm">{d.name}</strong>
                <span className="rounded-full bg-white border border-[#E7DAC8] px-2.5 py-0.5 font-semibold">
                  {d.status}
                </span>
              </div>
              <div className="text-[#6C5B57]">{d.vehicle} ({d.licensePlate})</div>
              <div className="text-[#6C5B57]">
                {d.completedDeliveries} deliveries • ⭐ {d.rating}
              </div>
              <button
                onClick={() =>
                  mutate({ action: "TOGGLE_DRIVER_VERIFY", driverId: d.id })
                }
                className="inline-flex items-center gap-1 text-xs font-semibold text-[#A81820] cursor-pointer"
              >
                {d.verified ? (
                  <>
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                    <span className="text-emerald-700">Verified Driver</span>
                  </>
                ) : (
                  <>
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Pending Verification (Click to Approve)</span>
                  </>
                )}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === "payments") {
    return (
      <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
        <h3 className="font-serif text-xl font-bold mb-4 flex items-center gap-2">
          <CreditCard className="w-5 h-5 text-[#A81820]" />
          <span>Stripe Transactions &amp; Refunds</span>
        </h3>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-[#E7DAC8] text-[#6C5B57]">
                <th className="py-3 pr-4">Order #</th>
                <th className="py-3 pr-4">Stripe PaymentIntent</th>
                <th className="py-3 pr-4">Amount</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F5EDE2]">
              {filteredOrders.map((o) => (
                <tr key={o.id}>
                  <td className="py-3 pr-4 font-bold">#{o.orderNumber}</td>
                  <td className="py-3 pr-4 font-mono text-[#6C5B57]">
                    {o.paymentIntentId}
                  </td>
                  <td className="py-3 pr-4 font-bold">${o.total.toFixed(2)}</td>
                  <td className="py-3 pr-4">
                    <span className="rounded-full bg-[#FAF6F0] border border-[#E7DAC8] px-2.5 py-0.5 font-semibold">
                      {o.paymentStatus}
                    </span>
                  </td>
                  <td className="py-3">
                    {o.paymentStatus === "PAID" && (
                      <button
                        onClick={() =>
                          mutate({
                            action: "UPDATE_ORDER_STATUS",
                            orderId: o.id,
                            status: "REFUNDED",
                          })
                        }
                        className="text-[#A81820] font-semibold hover:underline cursor-pointer"
                      >
                        Issue Refund
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeTab === "promotions") {
    return (
      <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
        <h3 className="font-serif text-xl font-bold mb-4 flex items-center gap-2">
          <Tag className="w-5 h-5 text-[#A81820]" />
          <span>Offers &amp; Coupon Codes</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {db.coupons.map((c) => (
            <div
              key={c.id}
              className="rounded-xl border border-[#E7DAC8] p-4 bg-[#FAF6F0] flex items-center justify-between"
            >
              <div>
                <div className="font-bold text-sm text-[#A81820]">{c.code}</div>
                <div className="text-xs text-[#241918]">{c.description}</div>
                <div className="text-[11px] text-[#6C5B57] mt-1">
                  Branch: {c.branchId} • Used {c.usageCount} times
                </div>
              </div>
              <button
                onClick={() =>
                  mutate({ action: "TOGGLE_COUPON", couponId: c.id })
                }
                className={`rounded-full px-3 py-1 text-xs font-semibold cursor-pointer ${
                  c.active
                    ? "bg-emerald-700 text-white"
                    : "bg-gray-200 text-gray-700"
                }`}
              >
                {c.active ? "Active" : "Paused"}
              </button>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === "catering") {
    return (
      <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
        <h3 className="font-serif text-xl font-bold mb-4 flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#A81820]" />
          <span>Catering Enquiries ({db.cateringEnquiries.length})</span>
        </h3>
        <div className="space-y-3">
          {db.cateringEnquiries.map((enq) => (
            <div
              key={enq.id}
              className="rounded-xl border border-[#E7DAC8] p-4 bg-[#FAF6F0] flex flex-wrap items-start justify-between gap-4"
            >
              <div className="space-y-1 text-xs max-w-xl">
                <div className="font-bold text-sm text-[#241918]">
                  {enq.customerName} — {enq.eventType} ({enq.guestCount} guests)
                </div>
                <div className="text-[#6C5B57]">
                  Date: {enq.eventDate} • {enq.phone} • {enq.email}
                </div>
                <p className="text-[#241918] italic">{enq.notes}</p>
              </div>
              <select
                value={enq.status}
                onChange={(e) =>
                  mutate({
                    action: "UPDATE_CATERING_STATUS",
                    enquiryId: enq.id,
                    status: e.target.value,
                  })
                }
                className="rounded-lg border border-[#E7DAC8] bg-white px-3 py-1.5 text-xs font-semibold"
              >
                <option value="NEW">NEW</option>
                <option value="CONTACTED">CONTACTED</option>
                <option value="QUOTED">QUOTED</option>
                <option value="CONFIRMED">CONFIRMED</option>
                <option value="ARCHIVED">ARCHIVED</option>
              </select>
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (activeTab === "reports") {
    const totalRev = filteredOrders.reduce((s, o) => s + o.total, 0);
    const pickupCount = filteredOrders.filter(
      (o) => o.orderType === "PICKUP"
    ).length;
    const deliveryCount = filteredOrders.filter(
      (o) => o.orderType === "DELIVERY"
    ).length;

    return (
      <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 space-y-6">
        <h3 className="font-serif text-xl font-bold flex items-center gap-2">
          <BarChart3 className="w-5 h-5 text-[#A81820]" />
          <span>Sales &amp; Operations Reports</span>
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-sm">
          <div className="rounded-xl bg-[#FAF6F0] border border-[#E7DAC8] p-4">
            <div className="text-xs text-[#6C5B57]">Gross Order Revenue</div>
            <div className="text-2xl font-bold text-[#A81820] mt-1">
              ${totalRev.toFixed(2)}
            </div>
          </div>
          <div className="rounded-xl bg-[#FAF6F0] border border-[#E7DAC8] p-4">
            <div className="text-xs text-[#6C5B57]">Pickup Orders</div>
            <div className="text-2xl font-bold text-[#241918] mt-1">
              {pickupCount}
            </div>
          </div>
          <div className="rounded-xl bg-[#FAF6F0] border border-[#E7DAC8] p-4">
            <div className="text-xs text-[#6C5B57]">Delivery Orders</div>
            <div className="text-2xl font-bold text-[#241918] mt-1">
              {deliveryCount}
            </div>
          </div>
        </div>
      </div>
    );
  }

  // Staff & Permissions
  return (
    <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
      <h3 className="font-serif text-xl font-bold mb-4 flex items-center gap-2">
        <Shield className="w-5 h-5 text-[#A81820]" />
        <span>Staff &amp; Role-Based Permissions</span>
      </h3>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-[#E7DAC8] text-[#6C5B57]">
              <th className="py-3 pr-4">Name</th>
              <th className="py-3 pr-4">Email</th>
              <th className="py-3 pr-4">Role</th>
              <th className="py-3">Branch Access</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F5EDE2]">
            {db.staff.map((s) => (
              <tr key={s.id}>
                <td className="py-3 pr-4 font-semibold">{s.name}</td>
                <td className="py-3 pr-4 text-[#6C5B57]">{s.email}</td>
                <td className="py-3 pr-4">
                  <span className="rounded-full bg-[#5E0D16] text-white px-2.5 py-0.5 font-semibold">
                    {s.role}
                  </span>
                </td>
                <td className="py-3 text-[#6C5B57]">{s.branchAccess}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
