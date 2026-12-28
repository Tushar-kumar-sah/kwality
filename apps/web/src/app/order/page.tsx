"use client";

import React, { Suspense, useState, useEffect, useCallback, useMemo, useRef } from "react";
import dynamic from "next/dynamic";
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
  AlertCircle,
  LifeBuoy,
} from "lucide-react";

const DeliveryMapPicker = dynamic(
  () =>
    import("@/components/DeliveryMapPicker").then((m) => m.DeliveryMapPicker),
  {
    ssr: false,
    loading: () => (
      <div className="h-64 rounded-2xl border border-[#E7DAC8] bg-[#FAF6F0] flex items-center justify-center text-xs text-[#6C5B57]">
        Loading interactive map...
      </div>
    ),
  }
);
import {
  INITIAL_DB,
  SERVICE_TIMING,
  getBranchScheduleInfo,
  kwalityOrderTopic,
  subscribeKwalityRealtime,
  type Branch,
  type BranchId,
  type Coupon,
  type Order,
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

type PublicTrackedOrder = Order & {
  driverFirstName?: string;
  driverStatusMessage?: string;
  trackingToken?: string;
  pickupLocation?: {
    name: string;
    address: string;
    cityStateZip: string;
    lat: number;
    lng: number;
    phone: string;
  };
};

interface FieldErrors {
  customerName?: string;
  customerPhone?: string;
  customerEmail?: string;
  deliveryAddress?: string;
  deliveryCity?: string;
  deliveryZip?: string;
  zone?: string;
}

function parseAddressParts(formatted: string): {
  street: string;
  city: string;
  zip: string;
} {
  const parts = formatted.split(",").map((p) => p.trim());
  const street = parts[0] || formatted;
  const city = parts[1] || "";
  const stateZip = parts[2] || "";
  const zipMatch = stateZip.match(/\b(\d{5}(?:-\d{4})?)\b/);
  return {
    street,
    city,
    zip: zipMatch ? zipMatch[1] : "",
  };
}

function OrderContent() {
  const searchParams = useSearchParams();
  const branchParam = searchParams.get("branch") as BranchId | null;
  const typeParam = searchParams.get("type");
  const sessionIdParam = searchParams.get("session_id");
  const canceledParam = searchParams.get("canceled");
  const sourceParam = searchParams.get("source");
  const tokenParam = searchParams.get("token");
  const orderParam = searchParams.get("order");

  const {
    branchId,
    setBranchId,
    orderType,
    setOrderType,
    items,
    subtotal,
    clearCart,
  } = useCart();

  const [branches, setBranches] = useState<Branch[]>(INITIAL_DB.branches);
  const [coupons, setCoupons] = useState<Coupon[]>(INITIAL_DB.coupons);

  useEffect(() => {
    fetch("/api/menu")
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        if (Array.isArray(data.branches) && data.branches.length > 0) {
          setBranches(data.branches);
        }
        if (Array.isArray(data.coupons)) {
          setCoupons(data.coupons);
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    if (branchParam === "california-ave" || branchParam === "panama-ln") {
      setBranchId(branchParam);
    }
    if (typeParam === "PICKUP" || typeParam === "DELIVERY") {
      setOrderType(typeParam);
    }
  }, [branchParam, typeParam, setBranchId, setOrderType]);

  const branch =
    branches.find((b) => b.id === branchId) ?? branches[0];

  const scheduleInfo = useMemo(
    () => getBranchScheduleInfo(branchId, orderType),
    [branchId, orderType]
  );

  // Customer & structured delivery address fields
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryUnit, setDeliveryUnit] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("Bakersfield");
  const [deliveryZip, setDeliveryZip] = useState("");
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
  const [mapOpen, setMapOpen] = useState(true);
  const [scheduledTime, setScheduledTime] = useState<string>(
    scheduleInfo.slots[0]?.value ?? ""
  );
  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [tipMode, setTipMode] = useState<"0" | "10" | "15" | "20" | "custom">("15");
  const [customTipInput, setCustomTipInput] = useState("");
  const [notes, setNotes] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [placing, setPlacing] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [placedOrder, setPlacedOrder] = useState<PublicTrackedOrder | null>(null);
  const submittingRef = useRef(false);

  // Order tracking state — starts completely empty (never exposes a demo/default record)
  const [trackQuery, setTrackQuery] = useState("");
  const [trackPhone, setTrackPhone] = useState("");
  const [trackingToken, setTrackingToken] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<PublicTrackedOrder | null>(null);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackLoading, setTrackLoading] = useState(false);
  const [liveConnected, setLiveConnected] = useState(false);

  // Self-service "Need help with this order?" form state
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpIssue, setHelpIssue] = useState("Order modification or cancellation");
  const [helpMessage, setHelpMessage] = useState("");
  const [helpStatus, setHelpStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [helpSending, setHelpSending] = useState(false);

  // Keep scheduledTime aligned whenever branch or pickup/delivery changes
  useEffect(() => {
    const valid = scheduleInfo.slots.some((s) => s.value === scheduledTime);
    if (!valid && scheduleInfo.slots[0]) {
      setScheduledTime(scheduleInfo.slots[0].value);
    }
  }, [scheduleInfo.slots, scheduledTime]);

  // Re-validate coupon eligibility when subtotal or branch changes
  useEffect(() => {
    if (!appliedCoupon) return;
    if (
      !appliedCoupon.active ||
      (appliedCoupon.branchId !== "ALL" && appliedCoupon.branchId !== branchId) ||
      subtotal < appliedCoupon.minOrder
    ) {
      setCouponFeedback({
        kind: "error",
        text: `${appliedCoupon.code} requires $${appliedCoupon.minOrder.toFixed(
          2
        )} minimum${
          appliedCoupon.branchId !== "ALL"
            ? ` at ${appliedCoupon.branchId === "california-ave" ? "California Ave" : "Panama Lane"}`
            : ""
        }. Discount removed.`,
      });
      setAppliedCoupon(null);
    }
  }, [appliedCoupon, branchId, subtotal]);

  // Clear stale zone errors when switching service type or branch
  useEffect(() => {
    setFieldErrors((prev) => ({ ...prev, zone: undefined }));
    setError(null);
  }, [orderType, branchId]);

  const hasItems = items.length > 0;
  const activeBranchDistance =
    orderType === "DELIVERY"
      ? branchDistances.find((b) => b.branchId === branchId)
      : undefined;
  const isOutOfZone = Boolean(
    activeBranchDistance && !activeBranchDistance.withinRadius
  );

  const discount =
    hasItems && appliedCoupon
      ? appliedCoupon.discountType === "PERCENT"
        ? Number((subtotal * (appliedCoupon.value / 100)).toFixed(2))
        : Math.min(subtotal, appliedCoupon.value)
      : 0;
  // Never show or charge delivery fee when cart is empty
  const deliveryFee =
    hasItems && orderType === "DELIVERY" ? branch.deliveryFee : 0;
  const taxable = hasItems ? Math.max(0, subtotal - discount) : 0;
  const tax = hasItems ? Number((taxable * 0.0825).toFixed(2)) : 0;
  const computedTip = hasItems
    ? tipMode === "custom"
      ? Math.min(500, Math.max(0, Number(customTipInput) || 0))
      : Number((taxable * (Number(tipMode) / 100)).toFixed(2))
    : 0;
  const tip = Number(computedTip.toFixed(2));
  const total = hasItems ? Number((taxable + tax + deliveryFee + tip).toFixed(2)) : 0;

  const handleApplyCoupon = () => {
    const code = couponCode.trim().toUpperCase();
    if (!code) {
      setAppliedCoupon(null);
      setCouponFeedback({
        kind: "error",
        text: "Please enter a promo code before applying.",
      });
      return;
    }
    if (!hasItems) {
      setAppliedCoupon(null);
      setCouponFeedback({
        kind: "error",
        text: "Add items to your cart before applying a promo code.",
      });
      return;
    }
    const found = coupons.find(
      (c) => c.active && c.code.toUpperCase() === code
    );
    if (!found) {
      setAppliedCoupon(null);
      setCouponFeedback({
        kind: "error",
        text: `Promo code "${code}" is not valid or has expired.`,
      });
      return;
    }
    if (found.branchId !== "ALL" && found.branchId !== branchId) {
      setAppliedCoupon(null);
      setCouponFeedback({
        kind: "error",
        text: `${found.code} is only valid at ${
          found.branchId === "california-ave" ? "California Avenue" : "Panama Lane"
        }.`,
      });
      return;
    }
    if (subtotal < found.minOrder) {
      setAppliedCoupon(null);
      setCouponFeedback({
        kind: "error",
        text: `${found.code} requires a subtotal of at least $${found.minOrder.toFixed(
          2
        )} (add $${(found.minOrder - subtotal).toFixed(2)} more).`,
      });
      return;
    }
    setAppliedCoupon(found);
    setCouponFeedback({
      kind: "success",
      text: `${found.code} applied: ${found.description}. Discount will also be verified server-side before charging.`,
    });
  };

  // Verify returning Stripe Checkout session
  useEffect(() => {
    if (canceledParam === "1") {
      setError(
        "Stripe Checkout was canceled. Your cart items are still saved so you can review and try again."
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
        if (data.trackingToken) setTrackingToken(data.trackingToken);
        if (data.paid) {
          setPlacedOrder(data.order);
          clearCart();
        } else {
          setError(
            "Payment is awaiting Stripe confirmation. Please refresh below once payment completes."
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

  // Verify signed tracking link (/order?order=...&token=...)
  useEffect(() => {
    if (sessionIdParam || !orderParam || !tokenParam) return;
    setTrackQuery(orderParam);
    setTrackingToken(tokenParam);
    setTrackLoading(true);
    setTrackError(null);
    fetch(
      `/api/orders?orderNumber=${encodeURIComponent(orderParam)}&token=${encodeURIComponent(
        tokenParam
      )}`
    )
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok || !data.order) {
          setTrackedOrder(null);
          setTrackError(data.error || "Invalid or expired tracking link.");
          return;
        }
        setTrackedOrder(data.order);
      })
      .catch(() => {
        setTrackError("Unable to load order status right now.");
      })
      .finally(() => {
        setTrackLoading(false);
      });
  }, [orderParam, sessionIdParam, tokenParam]);

  const checkAddressZone = useCallback(
    async (fullQuery: string, placeId?: string, coords?: { lat: number; lng: number }) => {
      setGeocodingAddr(true);
      try {
        const qs = coords
          ? `lat=${encodeURIComponent(String(coords.lat))}&lng=${encodeURIComponent(
              String(coords.lng)
            )}`
          : placeId
          ? `placeId=${encodeURIComponent(placeId)}`
          : `address=${encodeURIComponent(fullQuery)}`;
        const res = await fetch(`/api/maps/geocode?${qs}`);
        if (!res.ok) return null;
        const geo = await res.json();
        if (typeof geo.lat === "number" && typeof geo.lng === "number") {
          setDeliveryLat(geo.lat);
          setDeliveryLng(geo.lng);
          if (geo.formattedAddress) {
            const parsed = parseAddressParts(geo.formattedAddress);
            setDeliveryAddress(parsed.street);
            if (parsed.city) setDeliveryCity(parsed.city);
            if (parsed.zip) setDeliveryZip(parsed.zip);
          }
        }
        if (Array.isArray(geo.branches)) {
          setBranchDistances(geo.branches);
        }
        if (geo.recommendedBranchId) {
          setRecommendedBranchId(geo.recommendedBranchId);
        }
        return geo;
      } finally {
        setGeocodingAddr(false);
      }
    },
    []
  );

  const handleMapPickCoords = useCallback(
    (lat: number, lng: number) => {
      setDeliveryLat(lat);
      setDeliveryLng(lng);
      setAddressSuggestions([]);
      setFieldErrors((prev) => ({
        ...prev,
        deliveryAddress: undefined,
        deliveryCity: undefined,
        deliveryZip: undefined,
        zone: undefined,
      }));
      void checkAddressZone("", undefined, { lat, lng });
    },
    [checkAddressZone]
  );

  const handleSelectSuggestion = async (suggestion: {
    placeId: string;
    text: string;
  }) => {
    setAddressSuggestions([]);
    setFieldErrors((prev) => ({
      ...prev,
      deliveryAddress: undefined,
      deliveryCity: undefined,
      deliveryZip: undefined,
      zone: undefined,
    }));
    await checkAddressZone(suggestion.text, suggestion.placeId);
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

  const validateCheckoutForm = (): FieldErrors => {
    const errs: FieldErrors = {};
    if (!customerName.trim()) {
      errs.customerName = "Please enter your full name.";
    }
    const phoneDigits = customerPhone.replace(/\D/g, "");
    if (phoneDigits.length < 10) {
      errs.customerPhone = "Please enter a valid 10-digit phone number.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail.trim())) {
      errs.customerEmail = "Please enter a valid email address for your receipt.";
    }
    if (orderType === "DELIVERY") {
      if (!deliveryAddress.trim()) {
        errs.deliveryAddress = "Please enter your delivery street address.";
      }
      if (!deliveryCity.trim()) {
        errs.deliveryCity = "Please enter your city.";
      }
      if (!/^\d{5}(-\d{4})?$/.test(deliveryZip.trim())) {
        errs.deliveryZip = "Please enter a valid 5-digit ZIP code.";
      }
      if (isOutOfZone && activeBranchDistance) {
        errs.zone = `That address is ${activeBranchDistance.distanceMiles.toFixed(
          1
        )} mi from ${branch.shortName} (max ${
          activeBranchDistance.deliveryRadiusMiles
        } mi). Switch branch or select Pickup.`;
      }
    }
    return errs;
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submittingRef.current || placing || verifying) return;
    setError(null);

    if (!hasItems) {
      setError("Your cart is empty. Please add dishes from the menu first.");
      return;
    }

    const errs = validateCheckoutForm();
    setFieldErrors(errs);
    const firstKey = Object.keys(errs)[0] as keyof FieldErrors | undefined;
    if (firstKey) {
      setError("Please fix the highlighted fields before continuing to Stripe Checkout.");
      const idMap: Record<keyof FieldErrors, string> = {
        customerName: "customer-name",
        customerPhone: "customer-phone",
        customerEmail: "customer-email",
        deliveryAddress: "delivery-street",
        deliveryCity: "delivery-city",
        deliveryZip: "delivery-zip",
        zone: "delivery-street",
      };
      document.getElementById(idMap[firstKey])?.focus();
      return;
    }

    submittingRef.current = true;
    setPlacing(true);
    try {
      const origin = window.location.origin;
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId,
          orderType,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          customerEmail: customerEmail.trim(),
          deliveryAddress: deliveryAddress.trim(),
          deliveryUnit: orderType === "DELIVERY" ? deliveryUnit.trim() : undefined,
          deliveryCity: orderType === "DELIVERY" ? deliveryCity.trim() : undefined,
          deliveryZip: orderType === "DELIVERY" ? deliveryZip.trim() : undefined,
          ...(orderType === "DELIVERY" && deliveryLat !== null && deliveryLng !== null
            ? { deliveryLat, deliveryLng }
            : {}),
          deliveryInstructions: notes.trim() || undefined,
          scheduledTime,
          couponCode: appliedCoupon?.code,
          tip,
          notes: notes.trim() || undefined,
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
        submittingRef.current = false;
        return;
      }
      window.location.href = data.url;
    } catch {
      setError("Network error while starting Stripe Checkout. Please try again.");
      setPlacing(false);
      submittingRef.current = false;
    }
  };

  const handleTrackLookup = useCallback(
    async (e?: React.FormEvent, quiet = false) => {
      e?.preventDefault();
      const num = trackQuery.trim();
      const activeTok = trackedOrder?.trackingToken || trackingToken || "";
      if (!num) {
        if (!quiet) setTrackError("Please enter your order number.");
        return;
      }
      if (!activeTok && trackPhone.replace(/\D/g, "").length < 7) {
        if (!quiet) {
          setTrackError(
            "Please enter the phone number used at checkout to verify your order."
          );
        }
        return;
      }
      if (!quiet) {
        setTrackLoading(true);
        setTrackError(null);
      }
      try {
        const params = new URLSearchParams({ orderNumber: num });
        if (activeTok && num.toUpperCase() === (trackedOrder?.orderNumber || orderParam || "").toUpperCase()) {
          params.set("token", activeTok);
        } else {
          params.set("phone", trackPhone.trim());
        }
        const res = await fetch(`/api/orders?${params.toString()}`);
        const data = await res.json();
        if (!res.ok || !data.order) {
          if (!quiet) {
            setTrackedOrder(null);
            setTrackError(
              data.error ||
                "No matching order was found. Check your order number and phone number."
            );
          }
          return;
        }
        setTrackedOrder(data.order);
        if (data.order.trackingToken) {
          setTrackingToken(data.order.trackingToken);
        }
      } catch {
        if (!quiet) setTrackError("Unable to fetch order status right now.");
      } finally {
        if (!quiet) setTrackLoading(false);
      }
    },
    [orderParam, trackPhone, trackQuery, trackedOrder?.orderNumber, trackedOrder?.trackingToken, trackingToken]
  );

  // Real-time status updates (NO exact GPS coordinates received publicly)
  useEffect(() => {
    const orderNum = trackedOrder?.orderNumber;
    if (!orderNum) return;
    if (["DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED"].includes(trackedOrder.status)) {
      return;
    }

    const handle = subscribeKwalityRealtime({
      supabaseUrl: process.env.NEXT_PUBLIC_SUPABASE_URL,
      publishableKey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      topics: [kwalityOrderTopic(orderNum)],
      onStatusChange: (status) => {
        setLiveConnected(status === "connected");
      },
      onEvent: (_topic, payload) => {
        if (payload.type === "DRIVER_LOCATION" && payload.driverFirstName) {
          setTrackedOrder((prev) =>
            prev
              ? {
                  ...prev,
                  driverFirstName: payload.driverFirstName,
                }
              : prev
          );
          return;
        }
        void handleTrackLookup(undefined, true);
      },
    });

    const timer = setInterval(() => {
      void handleTrackLookup(undefined, true);
    }, 45000);
    return () => {
      handle.close();
      clearInterval(timer);
    };
  }, [handleTrackLookup, trackedOrder?.orderNumber, trackedOrder?.status]);

  const handleSendHelp = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOrder = placedOrder || trackedOrder;
    if (!targetOrder || !helpMessage.trim()) return;
    setHelpSending(true);
    setHelpStatus(null);
    try {
      const res = await fetch("/api/orders/help", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: targetOrder.orderNumber,
          trackingToken: targetOrder.trackingToken || trackingToken || undefined,
          phone: trackPhone.trim() || customerPhone.trim() || undefined,
          issueType: helpIssue,
          message: helpMessage.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setHelpStatus({
          kind: "error",
          text: data.error || "Could not send request. Please call the branch directly.",
        });
        return;
      }
      setHelpStatus({ kind: "success", text: data.message });
      setHelpMessage("");
    } catch {
      setHelpStatus({
        kind: "error",
        text: "Network error. Please call the branch directly for urgent help.",
      });
    } finally {
      setHelpSending(false);
    }
  };

  const activeOrderForHelp = placedOrder || trackedOrder;
  const activeBranchInfo = activeOrderForHelp
    ? branches.find((b) => b.id === activeOrderForHelp.branchId) ?? branch
    : branch;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-14">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
            Pickup ({SERVICE_TIMING.PICKUP.rangeLabel}) &amp; Local Delivery ({SERVICE_TIMING.DELIVERY.rangeLabel})
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#241918]">
            Order Online
          </h1>
        </div>
        <a
          href="#track"
          className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DAC8] bg-white px-4 py-2 text-xs font-semibold text-[#241918] hover:border-[#A81820] transition"
        >
          <Search className="w-3.5 h-3.5 text-[#A81820]" aria-hidden="true" />
          <span>Track an Order</span>
        </a>
      </div>

      {canceledParam === "1" && sourceParam === "app" && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-amber-900">
            Payment canceled. Tap <strong>Done</strong> (top corner) or the button below to return to the Kwality app—your bag is still saved.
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
        <div className="rounded-3xl bg-white border border-[#E7DAC8] p-8 text-center shadow-md max-w-2xl mx-auto space-y-4">
          <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto" aria-hidden="true" />
          <h2 className="font-serif text-3xl font-bold text-[#241918]">
            Order #{placedOrder.orderNumber} Confirmed!
          </h2>
          <p className="text-sm text-[#6C5B57]">
            Payment verified by Stripe. Sent to{" "}
            <strong>{activeBranchInfo.name}</strong> ({placedOrder.orderType} •{" "}
            {placedOrder.scheduledTime}).
          </p>
          {sourceParam === "app" && (
            <p className="text-xs font-medium text-emerald-800">
              Tap <strong>Done</strong> at the top corner to return to the Kwality app and view your live tracker.
            </p>
          )}
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <a
              href="#track"
              className="rounded-full bg-[#A81820] text-white px-6 py-2.5 text-sm font-semibold"
            >
              Track Live Status
            </a>
            <button
              type="button"
              onClick={() => setHelpOpen(true)}
              className="rounded-full border border-[#A81820] text-[#A81820] px-5 py-2.5 text-sm font-semibold cursor-pointer"
            >
              Need help with this order?
            </button>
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
          noValidate
          className="grid grid-cols-1 lg:grid-cols-12 gap-8"
        >
          {/* Left: Branch, Delivery/Pickup, Address & Payment */}
          <div className="lg:col-span-7 space-y-6">
            {error && (
              <div
                role="alert"
                aria-live="assertive"
                className="rounded-2xl border border-red-300 bg-red-50 px-4 py-3.5 text-sm text-[#881219] flex items-start gap-2.5"
              >
                <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="font-bold">{error}</p>
                  {Object.values(fieldErrors).filter(Boolean).length > 0 && (
                    <ul className="mt-1 list-disc pl-4 text-xs space-y-0.5">
                      {Object.values(fieldErrors)
                        .filter(Boolean)
                        .map((msg) => (
                          <li key={msg}>{msg}</li>
                        ))}
                    </ul>
                  )}
                </div>
              </div>
            )}

            {/* 1. Order Type & Branch */}
            <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#241918]">
                1. Delivery or Pickup
              </h2>
              <div
                role="radiogroup"
                aria-label="Order fulfillment type"
                className="grid grid-cols-2 gap-3"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={orderType === "DELIVERY"}
                  onClick={() => setOrderType("DELIVERY")}
                  className={`rounded-xl border p-4 text-left transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A81820] ${
                    orderType === "DELIVERY"
                      ? "bg-[#A81820] border-[#A81820] text-white"
                      : "border-[#E7DAC8] text-[#241918]"
                  }`}
                >
                  <Truck className="w-5 h-5 mb-1.5" aria-hidden="true" />
                  <div className="font-bold text-sm">Delivery</div>
                  <div className="text-xs opacity-90">
                    30–40 min arrival · ${branch.deliveryFee.toFixed(2)} fee
                  </div>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={orderType === "PICKUP"}
                  onClick={() => setOrderType("PICKUP")}
                  className={`rounded-xl border p-4 text-left transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A81820] ${
                    orderType === "PICKUP"
                      ? "bg-[#A81820] border-[#A81820] text-white"
                      : "border-[#E7DAC8] text-[#241918]"
                  }`}
                >
                  <ShoppingBag className="w-5 h-5 mb-1.5" aria-hidden="true" />
                  <div className="font-bold text-sm">Pickup</div>
                  <div className="text-xs opacity-90">
                    20–25 min ready · $0.00 fee
                  </div>
                </button>
              </div>

              <div className="pt-2">
                <p
                  id="branch-selector-label"
                  className="block text-xs font-bold uppercase tracking-wider text-[#6C5B57] mb-2"
                >
                  Select Bakersfield Location
                </p>
                <div
                  role="radiogroup"
                  aria-labelledby="branch-selector-label"
                  className="grid grid-cols-1 sm:grid-cols-2 gap-3"
                >
                  {branches.map((b) => (
                    <button
                      type="button"
                      role="radio"
                      aria-checked={branchId === b.id}
                      key={b.id}
                      onClick={() => setBranchId(b.id)}
                      className={`rounded-xl border p-3.5 text-left text-xs transition cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#A81820] ${
                        branchId === b.id
                          ? "border-[#A81820] bg-[#FAF6F0] ring-1 ring-[#A81820]/40"
                          : "border-[#E7DAC8]"
                      }`}
                    >
                      <div className="font-bold text-sm text-[#241918] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#A81820]" aria-hidden="true" />
                        <span>{b.shortName}</span>
                      </div>
                      <div className="text-[#6C5B57] mt-1">{b.address}</div>
                      <div className="text-[#6C5B57]">{b.phone}</div>
                      <div className="text-[11px] text-[#6C5B57] mt-0.5">{b.hours}</div>
                    </button>
                  ))}
                </div>
                <p className="mt-2.5 text-xs text-[#6C5B57] flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-[#A81820] shrink-0" aria-hidden="true" />
                  <span>{scheduleInfo.statusMessage}</span>
                </p>
              </div>
            </div>

            {/* 2. Contact & Structured Address */}
            <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#241918]">
                2. Contact &amp; {orderType === "DELIVERY" ? "Delivery" : "Pickup"} Details
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="customer-name"
                    className="block text-xs font-semibold text-[#241918] mb-1"
                  >
                    Full Name <span className="text-[#A81820]">*</span>
                  </label>
                  <input
                    id="customer-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={customerName}
                    aria-invalid={Boolean(fieldErrors.customerName)}
                    aria-describedby={fieldErrors.customerName ? "customer-name-err" : undefined}
                    onChange={(e) => {
                      setCustomerName(e.target.value);
                      if (fieldErrors.customerName) {
                        setFieldErrors((p) => ({ ...p, customerName: undefined }));
                      }
                    }}
                    placeholder="e.g. Priya Sharma"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820] ${
                      fieldErrors.customerName ? "border-red-500 bg-red-50/40" : "border-[#E7DAC8]"
                    }`}
                  />
                  {fieldErrors.customerName && (
                    <p id="customer-name-err" className="mt-1 text-xs text-[#A81820] font-medium">
                      {fieldErrors.customerName}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="customer-phone"
                    className="block text-xs font-semibold text-[#241918] mb-1"
                  >
                    Phone Number <span className="text-[#A81820]">*</span>
                  </label>
                  <input
                    id="customer-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={customerPhone}
                    aria-invalid={Boolean(fieldErrors.customerPhone)}
                    aria-describedby={fieldErrors.customerPhone ? "customer-phone-err" : undefined}
                    onChange={(e) => {
                      setCustomerPhone(e.target.value);
                      if (fieldErrors.customerPhone) {
                        setFieldErrors((p) => ({ ...p, customerPhone: undefined }));
                      }
                    }}
                    placeholder="(661) 555-0199"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820] ${
                      fieldErrors.customerPhone ? "border-red-500 bg-red-50/40" : "border-[#E7DAC8]"
                    }`}
                  />
                  {fieldErrors.customerPhone && (
                    <p id="customer-phone-err" className="mt-1 text-xs text-[#A81820] font-medium">
                      {fieldErrors.customerPhone}
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label
                    htmlFor="customer-email"
                    className="block text-xs font-semibold text-[#241918] mb-1"
                  >
                    Email Address (for receipt) <span className="text-[#A81820]">*</span>
                  </label>
                  <input
                    id="customer-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={customerEmail}
                    aria-invalid={Boolean(fieldErrors.customerEmail)}
                    aria-describedby={fieldErrors.customerEmail ? "customer-email-err" : undefined}
                    onChange={(e) => {
                      setCustomerEmail(e.target.value);
                      if (fieldErrors.customerEmail) {
                        setFieldErrors((p) => ({ ...p, customerEmail: undefined }));
                      }
                    }}
                    placeholder="you@example.com"
                    className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820] ${
                      fieldErrors.customerEmail ? "border-red-500 bg-red-50/40" : "border-[#E7DAC8]"
                    }`}
                  />
                  {fieldErrors.customerEmail && (
                    <p id="customer-email-err" className="mt-1 text-xs text-[#A81820] font-medium">
                      {fieldErrors.customerEmail}
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="scheduled-time"
                    className="block text-xs font-semibold text-[#241918] mb-1"
                  >
                    {orderType === "PICKUP" ? "Pickup Ready Time" : "Delivery Arrival Time"}
                  </label>
                  <select
                    id="scheduled-time"
                    value={scheduledTime}
                    onChange={(e) => setScheduledTime(e.target.value)}
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                  >
                    {scheduleInfo.slots.map((slot) => (
                      <option key={slot.value} value={slot.value}>
                        {slot.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {orderType === "DELIVERY" && (
                <div className="space-y-3 pt-1">
                  <div className="relative">
                    <label
                      htmlFor="delivery-street"
                      className="block text-xs font-semibold text-[#241918] mb-1"
                    >
                      Street Address <span className="text-[#A81820]">*</span>
                    </label>
                    <input
                      id="delivery-street"
                      type="text"
                      required
                      autoComplete="street-address"
                      value={deliveryAddress}
                      aria-invalid={Boolean(fieldErrors.deliveryAddress || fieldErrors.zone)}
                      aria-describedby={
                        fieldErrors.deliveryAddress
                          ? "delivery-street-err"
                          : fieldErrors.zone
                          ? "delivery-zone-err"
                          : undefined
                      }
                      onChange={(e) => {
                        setDeliveryAddress(e.target.value);
                        setDeliveryLat(null);
                        setDeliveryLng(null);
                        setBranchDistances([]);
                        if (fieldErrors.deliveryAddress || fieldErrors.zone) {
                          setFieldErrors((p) => ({
                            ...p,
                            deliveryAddress: undefined,
                            zone: undefined,
                          }));
                        }
                      }}
                      placeholder="e.g. 5625 California Ave"
                      className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820] ${
                        fieldErrors.deliveryAddress || fieldErrors.zone
                          ? "border-red-500 bg-red-50/40"
                          : "border-[#E7DAC8]"
                      }`}
                    />
                    {fieldErrors.deliveryAddress && (
                      <p id="delivery-street-err" className="mt-1 text-xs text-[#A81820] font-medium">
                        {fieldErrors.deliveryAddress}
                      </p>
                    )}

                    {addressSuggestions.length > 0 && (
                      <div
                        role="listbox"
                        aria-label="Address suggestions"
                        className="mt-1 rounded-xl border border-[#E7DAC8] bg-white shadow-lg overflow-hidden divide-y divide-[#F5EDE2]"
                      >
                        {addressSuggestions.map((s) => (
                          <button
                            key={s.placeId}
                            type="button"
                            role="option"
                            aria-selected={false}
                            onClick={() => void handleSelectSuggestion(s)}
                            className="w-full text-left px-3.5 py-2.5 text-xs hover:bg-[#FAF6F0] flex items-center gap-2 cursor-pointer"
                          >
                            <MapPin className="w-3.5 h-3.5 text-[#A81820] shrink-0" aria-hidden="true" />
                            <span className="truncate">{s.text}</span>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label
                        htmlFor="delivery-unit"
                        className="block text-xs font-semibold text-[#241918] mb-1"
                      >
                        Apt / Suite / Unit
                      </label>
                      <input
                        id="delivery-unit"
                        type="text"
                        autoComplete="address-line2"
                        value={deliveryUnit}
                        onChange={(e) => setDeliveryUnit(e.target.value)}
                        placeholder="Apt 204, Bldg B"
                        className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="delivery-city"
                        className="block text-xs font-semibold text-[#241918] mb-1"
                      >
                        City <span className="text-[#A81820]">*</span>
                      </label>
                      <input
                        id="delivery-city"
                        type="text"
                        required
                        autoComplete="address-level2"
                        value={deliveryCity}
                        aria-invalid={Boolean(fieldErrors.deliveryCity)}
                        onChange={(e) => {
                          setDeliveryCity(e.target.value);
                          setDeliveryLat(null);
                          setDeliveryLng(null);
                          if (fieldErrors.deliveryCity) {
                            setFieldErrors((p) => ({ ...p, deliveryCity: undefined }));
                          }
                        }}
                        placeholder="Bakersfield"
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820] ${
                          fieldErrors.deliveryCity ? "border-red-500 bg-red-50/40" : "border-[#E7DAC8]"
                        }`}
                      />
                      {fieldErrors.deliveryCity && (
                        <p className="mt-1 text-xs text-[#A81820] font-medium">
                          {fieldErrors.deliveryCity}
                        </p>
                      )}
                    </div>
                    <div>
                      <label
                        htmlFor="delivery-zip"
                        className="block text-xs font-semibold text-[#241918] mb-1"
                      >
                        ZIP Code <span className="text-[#A81820]">*</span>
                      </label>
                      <input
                        id="delivery-zip"
                        type="text"
                        inputMode="numeric"
                        required
                        autoComplete="postal-code"
                        value={deliveryZip}
                        aria-invalid={Boolean(fieldErrors.deliveryZip)}
                        onChange={(e) => {
                          setDeliveryZip(e.target.value);
                          setDeliveryLat(null);
                          setDeliveryLng(null);
                          if (fieldErrors.deliveryZip) {
                            setFieldErrors((p) => ({ ...p, deliveryZip: undefined }));
                          }
                        }}
                        onBlur={() => {
                          if (deliveryAddress.trim() && deliveryZip.trim().length >= 5) {
                            void checkAddressZone(
                              `${deliveryAddress.trim()}, ${deliveryCity.trim() || "Bakersfield"}, CA ${deliveryZip.trim()}`
                            );
                          }
                        }}
                        placeholder="93309"
                        className={`w-full rounded-xl border px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820] ${
                          fieldErrors.deliveryZip ? "border-red-500 bg-red-50/40" : "border-[#E7DAC8]"
                        }`}
                      />
                      {fieldErrors.deliveryZip && (
                        <p className="mt-1 text-xs text-[#A81820] font-medium">
                          {fieldErrors.deliveryZip}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setMapOpen((prev) => !prev)}
                      aria-expanded={mapOpen}
                      className="inline-flex items-center gap-1.5 rounded-full bg-[#3D070D] hover:bg-[#5E0D16] text-[#EAD196] px-4 py-1.5 text-xs font-bold transition cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>
                        {mapOpen ? "Hide Location Map" : "Choose Exact Location on Map"}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (!deliveryAddress.trim()) return;
                        void checkAddressZone(
                          `${deliveryAddress.trim()}, ${deliveryCity.trim() || "Bakersfield"}, CA ${deliveryZip.trim()}`
                        );
                      }}
                      className="rounded-full border border-[#E7DAC8] bg-[#FAF6F0] hover:border-[#A81820] px-3.5 py-1.5 text-xs font-semibold text-[#241918] cursor-pointer"
                    >
                      {geocodingAddr ? "Checking delivery zone..." : "Check Delivery Zone"}
                    </button>
                    <span className="text-[11px] text-[#6C5B57]">
                      Local delivery up to {branch.deliveryRadiusMiles} mi from {branch.shortName}.
                    </span>
                  </div>

                  {mapOpen && (
                    <DeliveryMapPicker
                      branches={branches}
                      activeBranchId={branchId}
                      selectedLat={deliveryLat}
                      selectedLng={deliveryLng}
                      resolvingAddress={geocodingAddr}
                      onPickCoords={handleMapPickCoords}
                    />
                  )}

                  {branchDistances.length > 0 && (
                    <div
                      id="delivery-zone-err"
                      className={`rounded-xl border p-3 text-xs space-y-1.5 ${
                        isOutOfZone
                          ? "bg-red-50 border-red-200 text-[#881219]"
                          : "bg-emerald-50/60 border-emerald-200 text-emerald-900"
                      }`}
                    >
                      <div className="flex flex-wrap gap-2">
                        {branchDistances.map((bd) => (
                          <span
                            key={bd.branchId}
                            className={`rounded-full px-2.5 py-0.5 font-semibold ${
                              bd.withinRadius
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-[#A81820]"
                            }`}
                          >
                            {bd.shortName}: {bd.distanceMiles.toFixed(1)} mi
                            {bd.withinRadius ? " (in zone)" : ` (outside ${bd.deliveryRadiusMiles} mi)`}
                          </span>
                        ))}
                      </div>
                      {isOutOfZone && (
                        <div className="flex flex-wrap items-center gap-3 pt-1 font-medium">
                          {recommendedBranchId &&
                          recommendedBranchId !== branchId &&
                          branchDistances.find((b) => b.branchId === recommendedBranchId)
                            ?.withinRadius ? (
                            <button
                              type="button"
                              onClick={() => setBranchId(recommendedBranchId)}
                              className="text-[#A81820] font-bold underline cursor-pointer"
                            >
                              Switch to closer branch (
                              {
                                branchDistances.find(
                                  (b) => b.branchId === recommendedBranchId
                                )?.shortName
                              }
                              )
                            </button>
                          ) : (
                            <span>
                              This address is outside our delivery zone.
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={() => setOrderType("PICKUP")}
                            className="text-[#241918] font-bold underline cursor-pointer"
                          >
                            Switch to Pickup ($0 fee)
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              <div>
                <label
                  htmlFor="delivery-notes"
                  className="block text-xs font-semibold text-[#241918] mb-1"
                >
                  {orderType === "DELIVERY"
                    ? "Delivery Instructions (gate code, drop-off spot — optional)"
                    : "Order Notes (extra napkins, utensils — optional)"}
                </label>
                <input
                  id="delivery-notes"
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    orderType === "DELIVERY"
                      ? "e.g. Gate #4421, leave at front porch"
                      : "e.g. Extra chutney, no utensils"
                  }
                  className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                />
              </div>
            </div>

            {/* 3. Stripe Payment Notice */}
            <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-serif text-xl font-bold text-[#241918] flex items-center gap-2">
                  <CreditCard className="w-5 h-5 text-[#A81820]" aria-hidden="true" />
                  <span>3. Secure Stripe Payment</span>
                </h2>
                <span className="text-[11px] font-semibold bg-[#FAF6F0] border border-[#E7DAC8] px-2.5 py-1 rounded-full text-[#6C5B57]">
                  Cards • Apple Pay / Google Pay*
                </span>
              </div>
              <p className="text-xs text-[#6C5B57] leading-relaxed">
                Item prices, taxes, promo discounts, and delivery fees are
                recalculated server-side before creating a Stripe Checkout
                session. *Digital wallet availability depends on your device and
                browser.
              </p>
            </div>
          </div>

          {/* Right: Order Summary */}
          <div className="lg:col-span-5">
            <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-sm sticky top-28 space-y-4">
              <h2 className="font-serif text-xl font-bold text-[#241918]">
                Order Summary
              </h2>

              {!hasItems ? (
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
                      className="flex justify-between gap-3 text-xs border-b border-[#F5EDE2] pb-2"
                    >
                      <div>
                        <span className="font-bold text-[#241918]">
                          {item.quantity}x {item.menuItem.name}
                        </span>
                        <div className="text-[#6C5B57]">
                          {[
                            item.variation,
                            item.spiceLevel ? `Spice: ${item.spiceLevel}` : null,
                            item.addons.length > 0 ? `+ ${item.addons.join(", ")}` : null,
                          ]
                            .filter(Boolean)
                            .join(" • ")}
                        </div>
                      </div>
                      <span className="font-semibold text-[#241918] shrink-0">
                        ${(item.unitPrice * item.quantity).toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Promo Code */}
              <div className="space-y-1.5 pt-2">
                <label
                  htmlFor="promo-code"
                  className="block text-xs font-semibold text-[#241918]"
                >
                  Promo Code
                </label>
                <div className="flex gap-2">
                  <input
                    id="promo-code"
                    type="text"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    placeholder="e.g. KWALITY10"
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
                <p className="text-[11px] text-[#6C5B57]">
                  Active promos are verified server-side. One code per order; minimum
                  applies before tax.
                </p>
                {couponFeedback && (
                  <p
                    role="status"
                    className={`text-xs font-medium ${
                      couponFeedback.kind === "success"
                        ? "text-emerald-700"
                        : "text-[#A81820]"
                    }`}
                  >
                    {couponFeedback.text}
                  </p>
                )}
              </div>

              {/* Driver / Kitchen Tip */}
              {hasItems && (
                <div className="space-y-2 pt-2 border-t border-[#F5EDE2]">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#241918]">
                      {orderType === "DELIVERY"
                        ? "Driver Tip (100% goes to your driver)"
                        : "Add a Tip (Optional)"}
                    </span>
                    <span className="font-semibold text-emerald-700">
                      ${tip.toFixed(2)}
                    </span>
                  </div>
                  <div
                    role="radiogroup"
                    aria-label="Tip percentage"
                    className="grid grid-cols-5 gap-1.5"
                  >
                    {(["0", "10", "15", "20", "custom"] as const).map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        role="radio"
                        aria-checked={tipMode === pct}
                        onClick={() => setTipMode(pct)}
                        className={`rounded-lg border py-1.5 text-[11px] font-bold transition cursor-pointer ${
                          tipMode === pct
                            ? "bg-[#A81820] border-[#A81820] text-white"
                            : "bg-[#FAF6F0] border-[#E7DAC8] text-[#241918] hover:border-[#A81820]"
                        }`}
                      >
                        {pct === "custom" ? "Other" : pct === "0" ? "No Tip" : `${pct}%`}
                      </button>
                    ))}
                  </div>
                  {tipMode === "custom" && (
                    <div>
                      <label htmlFor="custom-tip-input" className="sr-only">
                        Custom tip amount in US dollars
                      </label>
                      <input
                        id="custom-tip-input"
                        type="number"
                        min="0"
                        max="500"
                        step="0.50"
                        value={customTipInput}
                        onChange={(e) => setCustomTipInput(e.target.value)}
                        placeholder="Enter tip amount ($)"
                        className="w-full rounded-xl border border-[#E7DAC8] px-3 py-2 text-xs focus:outline-none focus:border-[#A81820]"
                      />
                    </div>
                  )}
                </div>
              )}

              <div className="space-y-2 pt-3 border-t border-[#F5EDE2] text-sm">
                <div className="flex justify-between text-[#6C5B57]">
                  <span>Subtotal</span>
                  <span>${subtotal.toFixed(2)}</span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>Promo ({appliedCoupon?.code})</span>
                    <span>-${discount.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-[#6C5B57]">
                  <span>Estimated Tax (8.25%)</span>
                  <span>${tax.toFixed(2)}</span>
                </div>
                {hasItems && orderType === "DELIVERY" && (
                  <div className="flex justify-between text-[#6C5B57]">
                    <span>Delivery Fee</span>
                    <span>${deliveryFee.toFixed(2)}</span>
                  </div>
                )}
                {hasItems && tip > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{orderType === "DELIVERY" ? "Driver Tip" : "Tip"}</span>
                    <span>${tip.toFixed(2)}</span>
                  </div>
                )}
                <div className="flex justify-between text-base font-bold text-[#241918] pt-2 border-t border-[#F5EDE2]">
                  <span>Total</span>
                  <span className="text-[#A81820]">${total.toFixed(2)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={placing || verifying || !hasItems || isOutOfZone}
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

      {/* PROTECTED ORDER TRACKING SECTION */}
      <section
        id="track"
        className="rounded-3xl bg-white border border-[#E7DAC8] p-6 sm:p-10 shadow-sm space-y-6"
      >
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div>
            <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
              Protected Order Lookup
            </span>
            <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#241918]">
              Track Your Order
            </h2>
            <p className="text-xs text-[#6C5B57] mt-1">
              Enter your order number and the phone number used at checkout to
              view your order status securely.
            </p>
          </div>

          <form
            onSubmit={handleTrackLookup}
            noValidate
            className="flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-end"
          >
            <div>
              <label
                htmlFor="track-order-number"
                className="block text-[11px] font-semibold text-[#241918] mb-1"
              >
                Order Number
              </label>
              <input
                id="track-order-number"
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="Order #"
                className="w-full sm:w-36 rounded-xl border border-[#E7DAC8] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A81820]"
              />
            </div>
            <div>
              <label
                htmlFor="track-order-phone"
                className="block text-[11px] font-semibold text-[#241918] mb-1"
              >
                Checkout Phone Number
              </label>
              <input
                id="track-order-phone"
                type="tel"
                value={trackPhone}
                onChange={(e) => setTrackPhone(e.target.value)}
                placeholder="(661) 555-0199"
                className="w-full sm:w-44 rounded-xl border border-[#E7DAC8] px-3.5 py-2 text-sm focus:outline-none focus:border-[#A81820]"
              />
            </div>
            <button
              type="submit"
              disabled={trackLoading}
              className="rounded-xl bg-[#5E0D16] hover:bg-[#3D070D] text-white px-5 py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {trackLoading ? "Checking..." : "Track Order"}
            </button>
          </form>
        </div>

        {trackError && (
          <p role="alert" className="text-sm text-[#A81820] font-medium">
            {trackError}
          </p>
        )}

        {trackedOrder && (
          <div className="space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-4 bg-[#FAF6F0] rounded-2xl p-4 border border-[#E7DAC8] text-sm">
              <div>
                <strong className="text-[#241918]">
                  Order #{trackedOrder.orderNumber}
                </strong>{" "}
                <span className="text-[#6C5B57]">
                  • {trackedOrder.orderType} • ${trackedOrder.total.toFixed(2)} •{" "}
                  {trackedOrder.scheduledTime}
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#A81820]">
                {liveConnected && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    LIVE
                  </span>
                )}
                <Clock className="w-4 h-4" aria-hidden="true" />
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

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="rounded-2xl bg-[#FAF6F0] border border-[#E7DAC8] p-4 space-y-2 text-xs">
                {trackedOrder.pickupLocation && (
                  <div>
                    <div className="font-bold uppercase tracking-wider text-[#6C5B57]">
                      {trackedOrder.orderType === "PICKUP"
                        ? "Pickup Branch"
                        : "Fulfilling Kitchen"}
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
                {trackedOrder.orderType === "DELIVERY" &&
                  trackedOrder.driverFirstName && (
                    <div className="pt-2 border-t border-[#E7DAC8]">
                      <div className="font-bold uppercase tracking-wider text-[#6C5B57]">
                        Delivery Status
                      </div>
                      <div className="font-semibold text-sm text-[#A81820]">
                        {trackedOrder.driverFirstName} —{" "}
                        {trackedOrder.driverStatusMessage ||
                          "Handling your delivery."}
                      </div>
                      <p className="text-[11px] text-[#6C5B57] mt-0.5">
                        Exact driver GPS coordinates are kept private for safety.
                      </p>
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

              <div className="rounded-2xl bg-[#FAF6F0] border border-[#E7DAC8] p-4 space-y-2 text-xs">
                <div className="font-bold uppercase tracking-wider text-[#6C5B57]">
                  Need Help With This Order?
                </div>
                <p className="text-[#6C5B57] leading-relaxed">
                  Report a missing item, request a cancellation before prep starts,
                  or reach our team directly without waiting on hold.
                </p>
                <button
                  type="button"
                  onClick={() => setHelpOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E7DAC8] hover:border-[#A81820] px-4 py-2 font-semibold text-[#241918] cursor-pointer"
                >
                  <LifeBuoy className="w-3.5 h-3.5 text-[#A81820]" aria-hidden="true" />
                  <span>{helpOpen ? "Close Help Form" : "Send Order Help Request"}</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {helpOpen && activeOrderForHelp && (
          <form
            onSubmit={handleSendHelp}
            className="rounded-2xl border border-[#E7DAC8] bg-[#FAF6F0] p-5 space-y-3"
          >
            <h3 className="font-serif text-lg font-bold text-[#241918]">
              Help Request for Order #{activeOrderForHelp.orderNumber}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="help-issue-type"
                  className="block text-xs font-semibold text-[#241918] mb-1"
                >
                  Issue Type
                </label>
                <select
                  id="help-issue-type"
                  value={helpIssue}
                  onChange={(e) => setHelpIssue(e.target.value)}
                  className="w-full rounded-xl border border-[#E7DAC8] bg-white px-3 py-2 text-xs"
                >
                  <option>Order modification or cancellation</option>
                  <option>Missing or incorrect item</option>
                  <option>Delivery delay or drop-off issue</option>
                  <option>Refund request</option>
                  <option>Other order question</option>
                </select>
              </div>
            </div>
            <div>
              <label
                htmlFor="help-message"
                className="block text-xs font-semibold text-[#241918] mb-1"
              >
                How can we help?
              </label>
              <textarea
                id="help-message"
                rows={3}
                required
                value={helpMessage}
                onChange={(e) => setHelpMessage(e.target.value)}
                placeholder="Describe the issue with your order..."
                className="w-full rounded-xl border border-[#E7DAC8] bg-white px-3 py-2 text-xs"
              />
            </div>
            {helpStatus && (
              <p
                role="status"
                className={`text-xs font-medium ${
                  helpStatus.kind === "success" ? "text-emerald-700" : "text-[#A81820]"
                }`}
              >
                {helpStatus.text}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="submit"
                disabled={helpSending}
                className="rounded-full bg-[#A81820] text-white px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                {helpSending ? "Sending..." : "Notify Kwality Team"}
              </button>
              <a
                href={`tel:${activeBranchInfo.phone.replace(/[^\d+]/g, "")}`}
                className="text-xs font-semibold text-[#A81820] underline"
              >
                Or call {activeBranchInfo.shortName}: {activeBranchInfo.phone}
              </a>
            </div>
          </form>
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
          Loading Kwality Checkout...
        </div>
      }
    >
      <OrderContent />
    </Suspense>
  );
}
