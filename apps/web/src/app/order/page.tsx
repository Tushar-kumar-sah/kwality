"use client";

import React, { Suspense, useState, useEffect, useCallback } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import {
  Truck,
  ShoppingBag,
  CreditCard,
  CheckCircle2,
  MapPin,
  Search,
  Clock,
} from "lucide-react";
import {
  INITIAL_DB,
  kwalityOrderTopic,
  subscribeKwalityRealtime,
  type Order,
  type BranchId,
} from "@kwality/shared";
import { useCart } from "@/context/CartContext";

const TRACKING_STEPS = [
  { key: "PAID", label: "Payment Confirmed" },
  { key: "ACCEPTED", label: "Accepted" },
  { key: "PREPARING", label: "Preparing" },
  { key: "READY", label: "Ready" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { key: "DELIVERED", label: "Delivered" },
];

function OrderContent() {
  const searchParams = useSearchParams();
  const branchParam = searchParams.get("branch") as BranchId | null;
  const typeParam = searchParams.get("type");
  const sessionIdParam = searchParams.get("session_id");
  const canceledParam = searchParams.get("canceled");
  const sourceParam = searchParams.get("source");

  const {
    branchId,
    setBranchId,
    orderType,
    setOrderType,
    items,
    subtotal,
    clearCart,
  } = useCart();

  useEffect(() => {
    if (
      branchParam === "california-ave" ||
      branchParam === "panama-ln"
    ) {
      setBranchId(branchParam);
    }
    if (typeParam === "PICKUP" || typeParam === "DELIVERY") {
      setOrderType(typeParam);
    }
  }, [branchParam, typeParam, setBranchId, setOrderType]);

  const branch =
    INITIAL_DB.branches.find((b) => b.id === branchId) ?? INITIAL_DB.branches[0];

  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryLat, setDeliveryLat] = useState<number | null>(null);
  const [deliveryLng, setDeliveryLng] = useState<number | null>(null);
  const [addressSuggestions, setAddressSuggestions] = useState<
    Array<{ placeId: string; text: string }>
  >([]);
  const [branchDistances, setBranchDistances] = useState<
    Array<{
      branchId: BranchId;
      shortName: string;
      distanceMiles: number;
      deliveryRadiusMiles: number;
      withinRadius: boolean;
      isOrderingPaused: boolean;
    }>
  >([]);
  const [recommendedBranchId, setRecommendedBranchId] = useState<BranchId | null>(null);
  const [geocodingAddr, setGeocodingAddr] = useState(false);
  const [scheduledTime, setScheduledTime] = useState("ASAP (30–40 mins)");
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [notes, setNotes] = useState("");
  const [placing, setPlacing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Order Tracking lookup
  const [trackQuery, setTrackQuery] = useState("KW1084");
  const [trackedOrder, setTrackedOrder] = useState<
    | (Order & {
        driverFirstName?: string;
        driverLocation?: { lat: number; lng: number; lastLocationAt?: string };
        pickupLocation?: {
          name: string;
          address: string;
          cityStateZip: string;
          lat: number;
          lng: number;
          phone: string;
        };
      })
    | null
  >(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [liveConnected, setLiveConnected] = useState(false);

  const discount =
    appliedCoupon === "KWALITY10" && subtotal >= 25
      ? subtotal * 0.1
      : appliedCoupon === "KULFI5" && subtotal >= 20
      ? 5
      : 0;
  const deliveryFee = orderType === "DELIVERY" ? branch.deliveryFee : 0;
  const taxable = Math.max(0, subtotal - discount);
  const tax = taxable * 0.0825;
  const total = taxable + tax + deliveryFee;

  const handleApplyCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    if (code === "KWALITY10" || code === "KULFI5") {
      setAppliedCoupon(code);
    } else {
      setAppliedCoupon(null);
      setError("Invalid coupon code. Try KWALITY10 for 10% off orders $25+.");
    }
  };

  useEffect(() => {
    if (canceledParam === "1") {
      setError(
        "Stripe Checkout was canceled. Your cart items are still saved so you can try again."
      );
      return;
    }
    if (!sessionIdParam) return;

    let cancelled = false;
    setVerifying(true);
    setError(null);
    fetch(
      `/api/checkout/verify?session_id=${encodeURIComponent(sessionIdParam)}`
    )
      .then(async (res) => {
        const data = await res.json();
        if (cancelled) return;
        if (!res.ok || !data.order) {
          setError(data.error || "Could not verify Stripe payment.");
          return;
        }
        setTrackedOrder(data.order);
        setTrackQuery(data.order.orderNumber);
        if (data.paid) {
          setPlacedOrder(data.order);
          clearCart();
        } else {
          setError(
            "Payment is awaiting Stripe confirmation. Use Track Your Order below to refresh."
          );
        }
      })
      .catch(() => {
        if (!cancelled) {
          setError("Network error while verifying Stripe payment.");
        }
      })
      .finally(() => {
        if (!cancelled) setVerifying(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionIdParam, canceledParam]);

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (items.length === 0) {
      setError("Your cart is empty. Please add dishes from the menu first.");
      return;
    }
    setPlacing(true);
    try {
      const origin = window.location.origin;
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          orderType,
          customerName,
          customerPhone,
          customerEmail,
          deliveryAddress,
          ...(deliveryLat !== null && deliveryLng !== null
            ? { deliveryLat, deliveryLng }
            : {}),
          deliveryInstructions: notes,
          scheduledTime,
          couponCode: appliedCoupon,
          notes,
          successUrl: `${origin}/order?session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl: `${origin}/order?canceled=1`,
          items: items.map((i) => ({
            menuItemId: i.menuItem.id,
            quantity: i.quantity,
            variation: i.variation,
            addons: i.addons,
            spiceLevel: i.spiceLevel,
            specialInstructions: i.specialInstructions,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.url) {
        setError(data.error || "Could not initiate Stripe Checkout.");
        setPlacing(false);
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Network error while starting Stripe Checkout.");
      setPlacing(false);
    }
  };

  const handleSelectSuggestion = async (suggestion: {
    placeId: string;
    text: string;
  }) => {
    setDeliveryAddress(suggestion.text);
    setAddressSuggestions([]);
    setGeocodingAddr(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/maps/geocode?placeId=${encodeURIComponent(suggestion.placeId)}`
      );
      if (!res.ok) return;
      const geo = await res.json();
      if (typeof geo.lat === "number" && typeof geo.lng === "number") {
        setDeliveryLat(geo.lat);
        setDeliveryLng(geo.lng);
        if (geo.formattedAddress) setDeliveryAddress(geo.formattedAddress);
      }
      if (Array.isArray(geo.branches)) {
        setBranchDistances(geo.branches);
      }
      if (geo.recommendedBranchId) {
        setRecommendedBranchId(geo.recommendedBranchId);
      }
    } finally {
      setGeocodingAddr(false);
    }
  };

  useEffect(() => {
    if (orderType !== "DELIVERY") return;
    const clean = deliveryAddress.trim();
    if (clean.length < 4 || (deliveryLat !== null && deliveryLng !== null)) {
      setAddressSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `/api/maps/autocomplete?input=${encodeURIComponent(clean)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        setAddressSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
      } catch {
        setAddressSuggestions([]);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [deliveryAddress, deliveryLat, deliveryLng, orderType]);

  const handleTrackLookup = useCallback(
    async (e?: React.FormEvent, quiet = false) => {
      e?.preventDefault();
      if (!quiet) setTrackError(null);
      try {
        const res = await fetch(
          `/api/orders?orderNumber=${encodeURIComponent(trackQuery.trim())}`
        );
        const data = await res.json();
        if (!res.ok) {
          if (!quiet) {
            setTrackedOrder(null);
            setTrackError("Order not found. Check your order number (e.g. KW1084).");
          }
          return;
        }
        setTrackedOrder(data.order);
      } catch {
        if (!quiet) setTrackError("Unable to fetch order status.");
      }
    },
    [trackQuery]
  );

  useEffect(() => {
    void handleTrackLookup();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Real-time Supabase WebSocket subscription for instant status & live driver GPS
  useEffect(() => {
    const orderNum = trackedOrder?.orderNumber;
    if (!orderNum) return;
    if (
      ["DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED"].includes(
        trackedOrder.status
      )
    ) {
      setLiveConnected(false);
      return;
    }

    const handle = subscribeKwalityRealtime({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      topics: [kwalityOrderTopic(orderNum)],
      onStatusChange: (s) => setLiveConnected(s === "connected"),
      onEvent: (_topic, payload) => {
        if (
          payload.type === "DRIVER_LOCATION" &&
          typeof payload.lat === "number" &&
          typeof payload.lng === "number"
        ) {
          setTrackedOrder((prev) =>
            prev
              ? {
                  ...prev,
                  ...(payload.driverFirstName
                    ? { driverFirstName: payload.driverFirstName }
                    : {}),
                  driverLocation: {
                    lat: payload.lat!,
                    lng: payload.lng!,
                    lastLocationAt: new Date(payload.ts).toISOString(),
                  },
                }
              : prev
          );
          return;
        }
        void handleTrackLookup(undefined, true);
      },
    });

    // Safety fallback poll every 45s in case WS is blocked by a proxy
    const timer = setInterval(() => {
      void handleTrackLookup(undefined, true);
    }, 45000);
    return () => {
      handle.close();
      clearInterval(timer);
    };
  }, [handleTrackLookup, trackedOrder?.orderNumber, trackedOrder?.status]);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-14">
      <div>
        <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
          Pickup &amp; Local Delivery
        </span>
        <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#241918]">
          Order Online
        </h1>
      </div>

      {canceledParam === "1" && sourceParam === "app" && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-amber-900">
            Payment canceled. Return to the Kwality app to keep your bag and try again.
          </p>
          <a
            href="kwality://order?canceled=1"
            className="rounded-full bg-[#3D070D] text-[#EAD196] px-5 py-2 text-xs font-semibold"
          >
            Return to Kwality App
          </a>
        </div>
      )}

      {placedOrder ? (
        <div className="rounded-3xl bg-white border border-[#E7DAC8] p-8 text-center shadow-md max-w-2xl mx-auto">
          <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto mb-3" />
          <h2 className="font-serif text-3xl font-bold text-[#241918]">
            Order #{placedOrder.orderNumber} Confirmed!
          </h2>
          <p className="mt-2 text-sm text-[#6C5B57]">
            Stripe payment ({placedOrder.paymentIntentId}) verified. Sent to{" "}
            <strong>{branch.name}</strong>.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <a
              href="#track"
              className="rounded-full bg-[#A81820] text-white px-6 py-2.5 text-sm font-semibold"
            >
              Track Live Status
            </a>
            <a
              href={`kwality://order?order=${encodeURIComponent(placedOrder.orderNumber)}${
                sessionIdParam ? `&session_id=${encodeURIComponent(sessionIdParam)}` : ""
              }`}
              className="rounded-full bg-[#3D070D] text-[#EAD196] px-6 py-2.5 text-sm font-semibold"
            >
              Open in Kwality App
            </a>
            <Link
              href="/menu"
              className="rounded-full border border-[#E7DAC8] px-6 py-2.5 text-sm font-semibold text-[#241918]"
            >
              Order More
            </Link>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handlePlaceOrder}
          className="grid grid-cols-1 lg:grid-cols-12 gap-8"
        >
          {/* Left: Branch, Delivery/Pickup & Payment */}
          <div className="lg:col-span-7 space-y-6">
            {/* Order Type */}
            <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#241918]">
                1. Delivery or Pickup
              </h2>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setOrderType("DELIVERY")}
                  className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                    orderType === "DELIVERY"
                      ? "bg-[#A81820] border-[#A81820] text-white"
                      : "border-[#E7DAC8] text-[#241918]"
                  }`}
                >
                  <Truck className="w-5 h-5 mb-1.5" />
                  <div className="font-bold text-sm">Delivery</div>
                  <div className="text-xs opacity-85">
                    Delivered to your doorstep
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setOrderType("PICKUP")}
                  className={`rounded-xl border p-4 text-left transition cursor-pointer ${
                    orderType === "PICKUP"
                      ? "bg-[#A81820] border-[#A81820] text-white"
                      : "border-[#E7DAC8] text-[#241918]"
                  }`}
                >
                  <ShoppingBag className="w-5 h-5 mb-1.5" />
                  <div className="font-bold text-sm">Pickup</div>
                  <div className="text-xs opacity-85">
                    Order ahead &amp; pick up in-store
                  </div>
                </button>
              </div>

              {/* Branch Selection */}
              <div className="pt-2">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#6C5B57] mb-2">
                  Select Bakersfield Location
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {INITIAL_DB.branches.map((b) => (
                    <button
                      type="button"
                      key={b.id}
                      onClick={() => setBranchId(b.id)}
                      className={`rounded-xl border p-3.5 text-left text-xs transition cursor-pointer ${
                        branchId === b.id
                          ? "border-[#A81820] bg-[#FAF6F0]"
                          : "border-[#E7DAC8]"
                      }`}
                    >
                      <div className="font-bold text-sm text-[#241918] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#A81820]" />
                        {b.shortName}
                      </div>
                      <div className="text-[#6C5B57] mt-1">{b.address}</div>
                      <div className="text-[#6C5B57]">{b.phone}</div>
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Customer & Address */}
            <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#241918]">
                2. Contact &amp; {orderType === "DELIVERY" ? "Delivery" : "Pickup"} Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Full Name *"
                  className="rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                />
                <input
                  required
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="Phone Number *"
                  className="rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <input
                  type="email"
                  required
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  placeholder="Email Address *"
                  className="rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                />
                <select
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  className="rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                >
                  <option>ASAP (30–40 mins)</option>
                  <option>In 1 Hour</option>
                  <option>Tonight 7:00 PM</option>
                  <option>Tonight 8:00 PM</option>
                </select>
              </div>
              {orderType === "DELIVERY" && (
                <div className="space-y-2 relative">
                  <input
                    required
                    value={deliveryAddress}
                    onChange={(e) => {
                      setDeliveryAddress(e.target.value);
                      setDeliveryLat(null);
                      setDeliveryLng(null);
                      setBranchDistances([]);
                    }}
                    placeholder="Delivery Street Address, Bakersfield, CA *"
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                  />
                  {addressSuggestions.length > 0 && (
                    <div className="rounded-xl border border-[#E7DAC8] bg-white shadow-lg overflow-hidden divide-y divide-[#F5EDE2]">
                      {addressSuggestions.map((s) => (
                        <button
                          key={s.placeId}
                          type="button"
                          onClick={() => void handleSelectSuggestion(s)}
                          className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-[#FAF6F0] flex items-center gap-2 cursor-pointer"
                        >
                          <MapPin className="w-3.5 h-3.5 text-[#A81820] shrink-0" />
                          <span className="truncate">{s.text}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {geocodingAddr && (
                    <p className="text-[11px] text-[#6C5B57]">
                      Verifying distance to Kwality branches...
                    </p>
                  )}
                  {branchDistances.length > 0 && (
                    <div className="rounded-xl bg-[#FAF6F0] border border-[#E7DAC8] p-3 text-xs space-y-1.5">
                      <div className="flex flex-wrap gap-2">
                        {branchDistances.map((bd) => (
                          <span
                            key={bd.branchId}
                            className={`rounded-full px-2.5 py-0.5 font-semibold ${
                              bd.withinRadius
                                ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                : "bg-red-50 text-[#A81820] border border-red-200"
                            }`}
                          >
                            {bd.shortName}: {bd.distanceMiles.toFixed(1)} mi
                            {bd.withinRadius ? " ✓" : " (out of range)"}
                          </span>
                        ))}
                      </div>
                      {recommendedBranchId && recommendedBranchId !== branchId && (
                        <button
                          type="button"
                          onClick={() => setBranchId(recommendedBranchId)}
                          className="text-[#A81820] font-semibold underline cursor-pointer"
                        >
                          Switch to closer store (
                          {
                            branchDistances.find(
                              (b) => b.branchId === recommendedBranchId
                            )?.shortName
                          }
                          )
                        </button>
                      )}
                    </div>
                  )}
                </div>
              )}
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Order instructions (gate code, extra napkins, etc.)"
                className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
              />
            </div>

            {/* Stripe Payment Section */}
            <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold text-[#241918] flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-[#A81820]" />
                  <span>3. Secure Stripe Payment</span>
                </h2>
                <span className="text-[11px] font-semibold bg-[#FAF6F0] border border-[#E7DAC8] px-2.5 py-1 rounded-full text-[#6C5B57]">
                  Cards • Apple Pay • Google Pay
                </span>
              </div>
              <p className="text-xs text-[#6C5B57]">
                Prices, taxes, and delivery fees are validated server-side via
                Stripe PaymentIntents.
              </p>
              <div className="rounded-xl border border-[#E7DAC8] bg-[#FAF6F0] p-4 text-xs text-[#241918]">
                Encrypted Stripe Checkout — submitting redirects you to
                Stripe&apos;s secure payment page (Card, Apple Pay, or Google
                Pay) and updates your order automatically upon confirmation.
              </div>
            </div>
          </div>

          {/* Right: Order Summary */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-sm sticky top-28 space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#241918]">
                Order Summary
              </h2>

              {items.length === 0 ? (
                <div className="py-6 text-center text-sm text-[#6C5B57]">
                  Your cart is empty.{" "}
                  <Link href="/menu" className="text-[#A81820] underline font-semibold">
                    Browse Menu
                  </Link>
                </div>
              ) : (
                <div className="space-y-3 max-h-60 overflow-y-auto pr-1">
                  {items.map((item) => (
                    <div
                      key={item.key}
                      className="flex justify-between text-xs border-b border-[#F5EDE2] pb-2"
                    >
                      <div>
                        <span className="font-bold text-[#241918]">
                          {item.quantity}x {item.menuItem.name}
                        </span>
                        <div className="text-[#6C5B57]">
                          {[item.variation, item.spiceLevel]
                            .filter(Boolean)
                            .join(" • ")}
                        </div>
                      </div>
                      <span className="font-semibold text-[#241918]">
                        ${(item.unitPrice * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Promo Code */}
              <div className="flex gap-2 pt-2">
                <input
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Promo code (e.g. KWALITY10)"
                  className="flex-1 rounded-xl border border-[#E7DAC8] px-3 py-2 text-xs focus:outline-none focus:border-[#A81820]"
                />
                <button
                  type="button"
                  onClick={handleApplyCoupon}
                  className="rounded-xl bg-[#241918] text-white px-4 py-2 text-xs font-semibold cursor-pointer"
                >
                  Apply
                </button>
              </div>
              {appliedCoupon && (
                <p className="text-xs text-emerald-700 font-medium">
                  Applied {appliedCoupon} (-${discount.toFixed(2)})
                </p>
              )}

              <div className="space-y-2 pt-3 border-t border-[#F5EDE2] text-sm">
                <div className="flex justify-between text-[#6C5B57]">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Discount</span>
                    <span>-${discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#6C5B57]">
                  <span>Estimated Tax (8.25%)</span>
                  <span>${tax.toFixed(2)}</span>
                </div>
                {orderType === "DELIVERY" && (
                  <div className="flex justify-between text-[#6C5B57]">
                    <span>Delivery Fee</span>
                    <span>${deliveryFee.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-[#241918] pt-2 border-t border-[#F5EDE2]">
                  <span>Total</span>
                  <span className="text-[#A81820]">${total.toFixed(2)}</span>
                </div>
              </div>

              {error && (
                <p className="text-xs text-[#A81820] font-medium">{error}</p>
              )}

              <button
                type="submit"
                disabled={placing || verifying || items.length === 0}
                className="w-full rounded-full bg-[#A81820] hover:bg-[#881219] text-white py-3.5 text-sm font-semibold shadow-md transition cursor-pointer disabled:opacity-50"
              >
                {placing
                  ? "Redirecting to Stripe..."
                  : verifying
                  ? "Verifying Payment..."
                  : `Proceed to Stripe Checkout · $${total.toFixed(2)}`}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* LIVE ORDER TRACKING SECTION */}
      <section
        id="track"
        className="rounded-3xl bg-white border border-[#E7DAC8] p-6 sm:p-10 shadow-sm"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
              Real-Time Status
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#241918]">
              Track Your Order
            </h2>
          </div>

          <form onSubmit={handleTrackLookup} className="flex gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-[#6C5B57] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Order # (e.g. KW1084)"
                className="rounded-full border border-[#E7DAC8] pl-9 pr-4 py-2 text-sm focus:outline-none focus:border-[#A81820]"
              />
            </div>
            <button
              type="submit"
              className="rounded-full bg-[#5E0D16] text-white px-5 py-2 text-xs font-semibold cursor-pointer"
            >
              Track
            </button>
          </form>
        </div>

        {trackError && (
          <p className="text-sm text-[#A81820]">{trackError}</p>
        )}

        {trackedOrder && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FAF6F0] rounded-2xl p-4 border border-[#E7DAC8] text-sm">
              <div>
                <strong className="text-[#241918]">
                  Order #{trackedOrder.orderNumber}
                </strong>{" "}
                <span className="text-[#6C5B57]">
                  • {trackedOrder.orderType} • ${trackedOrder.total.toFixed(2)}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#A81820]">
                {liveConnected && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    LIVE
                  </span>
                )}
                <Clock className="w-4 h-4" />
                <span>Status: {trackedOrder.status.replaceAll("_", " ")}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {TRACKING_STEPS.map((step, idx) => {
                const currentIdx = TRACKING_STEPS.findIndex(
                  (s) => s.key === trackedOrder.status
                );
                const done = idx <= (currentIdx === -1 ? 0 : currentIdx);
                return (
                  <div
                    key={step.key}
                    className={`rounded-xl p-3 border text-center text-xs font-semibold ${
                      done
                        ? "bg-[#A81820] border-[#A81820] text-white"
                        : "bg-[#FAF6F0] border-[#E7DAC8] text-[#6C5B57]"
                    }`}
                  >
                    {step.label}
                  </div>
                );
              })}
            </div>

            {(trackedOrder.pickupLocation ||
              trackedOrder.driverFirstName ||
              trackedOrder.deliveryPhotoUrl) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                <div className="rounded-2xl bg-[#FAF6F0] border border-[#E7DAC8] p-4 space-y-2 text-xs">
                  {trackedOrder.pickupLocation && (
                    <div>
                      <div className="font-bold uppercase tracking-wider text-[#6C5B57]">
                        Kitchen Pickup
                      </div>
                      <div className="font-semibold text-sm text-[#241918]">
                        {trackedOrder.pickupLocation.name}
                      </div>
                      <div className="text-[#6C5B57]">
                        {trackedOrder.pickupLocation.address},{" "}
                        {trackedOrder.pickupLocation.cityStateZip}
                      </div>
                    </div>
                  )}
                  {trackedOrder.driverFirstName && (
                    <div className="pt-2 border-t border-[#E7DAC8]">
                      <div className="font-bold uppercase tracking-wider text-[#6C5B57]">
                        Assigned Driver
                      </div>
                      <div className="font-semibold text-sm text-[#A81820]">
                        {trackedOrder.driverFirstName} is handling your delivery
                      </div>
                      {trackedOrder.driverLocation && (
                        <div className="text-[#6C5B57]">
                          Live GPS: {trackedOrder.driverLocation.lat.toFixed(4)},{" "}
                          {trackedOrder.driverLocation.lng.toFixed(4)}
                        </div>
                      )}
                    </div>
                  )}
                  {trackedOrder.deliveryPhotoUrl && (
                    <div className="pt-2 border-t border-[#E7DAC8] space-y-1.5">
                      <div className="font-bold uppercase tracking-wider text-emerald-700">
                        Proof of Delivery
                      </div>
                      <img
                        src={trackedOrder.deliveryPhotoUrl}
                        alt="Proof of delivery"
                        className="w-full h-40 object-cover rounded-xl border border-[#E7DAC8]"
                      />
                    </div>
                  )}
                </div>

                {(trackedOrder.driverLocation || trackedOrder.pickupLocation) && (
                  <div className="rounded-2xl overflow-hidden border border-[#E7DAC8] h-52 bg-[#FAF6F0]">
                    <iframe
                      title="Kwality Live Order Map"
                      className="w-full h-full border-0"
                      loading="lazy"
                      src={`https://maps.google.com/maps?q=${
                        trackedOrder.driverLocation
                          ? `${trackedOrder.driverLocation.lat},${trackedOrder.driverLocation.lng}`
                          : `${trackedOrder.pickupLocation!.lat},${trackedOrder.pickupLocation!.lng}`
                      }&z=14&output=embed`}
                    />
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}

export default function OrderPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-[#6C5B57]">
          Loading Checkout...
        </div>
      }
    >
      <OrderContent />
    </Suspense>
  );
}
