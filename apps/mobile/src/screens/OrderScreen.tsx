import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Image,
  Linking,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as WebBrowser from "expo-web-browser";
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import {
  getBranchScheduleInfo,
  kwalityOrderTopic,
  subscribeKwalityRealtime,
  type BranchId,
  type Coupon,
  type Order,
} from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { DeliveryMapPickerMobile } from "../components/DeliveryMapPickerMobile";
import { KwalityHeader } from "../components/KwalityHeader";
import { useMobileApp } from "../context/MobileAppContext";
import { KWALITY_COLORS } from "../theme/kwalityTheme";
import type { MainTabParamList } from "../types/navigation";
import { registerCustomerPushToken } from "../utils/registerPush";

const TRACK_STAGES = [
  { key: "PAID", label: "Order Confirmed & Paid" },
  { key: "PREPARING", label: "Preparing Fresh in Kitchen" },
  { key: "READY", label: "Ready for Pickup / Dispatch" },
  { key: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  { key: "DELIVERED", label: "Delivered / Completed" },
];

function getStageIndex(status: string): number {
  if (status === "CREATED" || status === "PAYMENT_PENDING" || status === "PAID") {
    return 0;
  }
  if (status === "ACCEPTED" || status === "PREPARING") return 1;
  if (status === "READY" || status === "DRIVER_ASSIGNED") return 2;
  if (status === "PICKED_UP" || status === "OUT_FOR_DELIVERY") return 3;
  if (status === "DELIVERED" || status === "COMPLETED") return 4;
  return 0;
}

const HELP_ISSUES = [
  "Order modification or cancellation",
  "Delivery address or gate code update",
  "Missing or incorrect item",
  "ETA / status question",
];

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

export function OrderScreen() {
  const route = useRoute<RouteProp<MainTabParamList, "Order">>();
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const {
    apiBaseUrl,
    branches,
    menuItems,
    coupons,
    branchId,
    setBranchId,
    orderType,
    setOrderType,
    items,
    updateQty,
    removeItem,
    clearCart,
    subtotal,
    lastOrderNumber,
    pendingCheckout,
    setPendingCheckout,
    localOrders,
    saveLocalOrder,
  } = useMobileApp();

  const [mode, setMode] = useState<"CART" | "TRACK">(
    route.params?.initialMode ?? "CART"
  );

  const scheduleInfo = useMemo(
    () => getBranchScheduleInfo(branchId, orderType),
    [branchId, orderType]
  );

  // Checkout state
  const [couponInput, setCouponInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [couponFeedback, setCouponFeedback] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);
  const [tipMode, setTipMode] = useState<"0" | "10" | "15" | "20" | "custom">("15");
  const [customTipInput, setCustomTipInput] = useState("");
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryUnit, setDeliveryUnit] = useState("");
  const [deliveryCity, setDeliveryCity] = useState("Bakersfield");
  const [deliveryZip, setDeliveryZip] = useState("");
  const [deliveryInstructions, setDeliveryInstructions] = useState("");
  const [deliveryLat, setDeliveryLat] = useState<number | null>(null);
  const [deliveryLng, setDeliveryLng] = useState<number | null>(null);
  const [mapOpen, setMapOpen] = useState(true);
  const [geocodingAddr, setGeocodingAddr] = useState(false);
  const [scheduledTime, setScheduledTime] = useState<string>(
    scheduleInfo.slots[0]?.value ?? ""
  );
  const [addrSuggestions, setAddrSuggestions] = useState<
    Array<{ placeId: string; text: string }>
  >([]);
  const [branchDistances, setBranchDistances] = useState<
    Array<{
      branchId: BranchId;
      shortName: string;
      distanceMiles: number;
      deliveryRadiusMiles?: number;
      withinRadius: boolean;
      isOrderingPaused?: boolean;
    }>
  >([]);
  const [recommendedBranchId, setRecommendedBranchId] = useState<BranchId | null>(
    null
  );
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Tracker state — empty by default (no exposed demo record)
  const [trackQuery, setTrackQuery] = useState(lastOrderNumber);
  const [trackPhone, setTrackPhone] = useState("");
  const [trackingToken, setTrackingToken] = useState<string | null>(
    pendingCheckout?.trackingToken ?? null
  );
  const [trackedOrder, setTrackedOrder] = useState<
    (Order & {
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
    }) | null
  >(localOrders[0] ?? null);
  const [trackingLoading, setTrackingLoading] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);

  // Self-service "Need help with this order?" form state
  const [helpOpen, setHelpOpen] = useState(false);
  const [helpIssue, setHelpIssue] = useState(HELP_ISSUES[0]);
  const [helpMessage, setHelpMessage] = useState("");
  const [helpSending, setHelpSending] = useState(false);
  const [helpStatus, setHelpStatus] = useState<{
    kind: "success" | "error";
    text: string;
  } | null>(null);

  // Hydrate last placed order & tracking token once AsyncStorage loads (never overrides manual input)
  const hydratedTrackerRef = useRef(false);
  useEffect(() => {
    if (hydratedTrackerRef.current) return;
    if (localOrders.length === 0 && !lastOrderNumber) return;
    hydratedTrackerRef.current = true;
    if (!trackQuery && lastOrderNumber) {
      setTrackQuery(lastOrderNumber);
    }
    if (!trackedOrder && localOrders[0]) {
      const first = localOrders[0] as Order & { trackingToken?: string };
      setTrackedOrder(first);
      if (first.trackingToken && !trackingToken) {
        setTrackingToken(first.trackingToken);
      }
    }
  }, [lastOrderNumber, localOrders, trackQuery, trackedOrder, trackingToken]);

  useEffect(() => {
    if (route.params?.initialMode) {
      setMode(route.params.initialMode);
    }
  }, [route.params?.initialMode]);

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
            ? ` at ${
                appliedCoupon.branchId === "california-ave"
                  ? "California Ave"
                  : "Panama Lane"
              }`
            : ""
        }. Discount removed.`,
      });
      setAppliedCoupon(null);
    }
  }, [appliedCoupon, branchId, subtotal]);

  // Clear stale zone errors when toggling branch or fulfillment mode
  useEffect(() => {
    setFieldErrors((prev) => ({ ...prev, zone: undefined }));
    setCheckoutError(null);
  }, [branchId, orderType]);

  const activeBranch =
    branches.find((b) => b.id === branchId) ?? branches[0];

  const activeBranchDistance =
    orderType === "DELIVERY"
      ? branchDistances.find((b) => b.branchId === branchId)
      : undefined;
  const isOutOfZone = Boolean(
    activeBranchDistance && !activeBranchDistance.withinRadius
  );

  const hasItems = items.length > 0;
  const discount =
    hasItems && appliedCoupon
      ? appliedCoupon.discountType === "PERCENT"
        ? Number((subtotal * (appliedCoupon.value / 100)).toFixed(2))
        : Math.min(subtotal, appliedCoupon.value)
      : 0;

  const deliveryFee =
    hasItems && orderType === "DELIVERY" ? activeBranch.deliveryFee : 0;
  const taxable = hasItems ? Math.max(0, subtotal - discount) : 0;
  const tax = hasItems ? Number((taxable * 0.0825).toFixed(2)) : 0;
  const tipRaw = hasItems
    ? tipMode === "custom"
      ? Math.min(500, Math.max(0, Number(customTipInput) || 0))
      : Number((taxable * (Number(tipMode) / 100)).toFixed(2))
    : 0;
  const tip = Number(tipRaw.toFixed(2));
  const total = hasItems
    ? Number((taxable + tax + deliveryFee + tip).toFixed(2))
    : 0;

  const handleApplyCoupon = () => {
    const code = couponInput.trim().toUpperCase();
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
        text: "Add items to your bag before applying a promo code.",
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
          found.branchId === "california-ave"
            ? "California Avenue"
            : "Panama Lane"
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
      text: `${found.code} applied: ${found.description}. Verified server-side before charging.`,
    });
  };

  const openStripeUrl = useCallback(async (url: string): Promise<boolean> => {
    try {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.location.href = url;
        return true;
      }
      await WebBrowser.openBrowserAsync(url, {
        dismissButtonStyle: "done",
        showTitle: true,
        toolbarColor: KWALITY_COLORS.burgundyDark,
        controlsColor: KWALITY_COLORS.champagne,
      });
      return true;
    } catch {
      try {
        await Linking.openURL(url);
        return true;
      } catch {
        return false;
      }
    }
  }, []);

  const fetchTrackedOrder = useCallback(
    async (code: string, quiet = false, explicitSessionId?: string) => {
      const clean = code.trim().toUpperCase();
      const targetSessionId =
        explicitSessionId ||
        (pendingCheckout &&
        clean &&
        pendingCheckout.orderNumber.toUpperCase() === clean
          ? pendingCheckout.sessionId
          : undefined);
      if (!clean && !targetSessionId) return;
      if (!quiet) {
        setTrackingLoading(true);
        setTrackError(null);
      }
      try {
        const activeToken =
          (trackedOrder?.orderNumber?.toUpperCase() === clean
            ? trackedOrder.trackingToken
            : undefined) ||
          (pendingCheckout &&
          clean &&
          pendingCheckout.orderNumber.toUpperCase() === clean
            ? pendingCheckout.trackingToken
            : undefined) ||
          (trackedOrder?.orderNumber?.toUpperCase() === clean
            ? trackingToken || undefined
            : undefined);
        const verifyParams = new URLSearchParams();
        if (targetSessionId) {
          verifyParams.set("session_id", targetSessionId);
        } else {
          verifyParams.set("orderNumber", clean);
          if (activeToken) verifyParams.set("token", activeToken);
          else if (trackPhone.trim()) verifyParams.set("phone", trackPhone.trim());
        }
        const verifyRes = await fetch(
          `${apiBaseUrl}/api/checkout/verify?${verifyParams.toString()}`
        );
        if (verifyRes.ok) {
          const verifyData = (await verifyRes.json()) as {
            paid?: boolean;
            trackingToken?: string;
            order?: Order & { trackingToken?: string };
          };
          if (verifyData.order) {
            setTrackedOrder(verifyData.order);
            setTrackQuery(verifyData.order.orderNumber);
            if (verifyData.trackingToken || verifyData.order.trackingToken) {
              setTrackingToken(
                verifyData.trackingToken || verifyData.order.trackingToken || null
              );
            }
            saveLocalOrder(verifyData.order);
            if (verifyData.paid) {
              if (
                pendingCheckout &&
                (pendingCheckout.orderNumber.toUpperCase() ===
                  verifyData.order.orderNumber.toUpperCase() ||
                  (targetSessionId &&
                    pendingCheckout.sessionId === targetSessionId))
              ) {
                setPendingCheckout(null);
                clearCart();
                setAppliedCoupon(null);
                setCouponFeedback(null);
                setCouponInput("");
                void registerCustomerPushToken(
                  apiBaseUrl,
                  verifyData.order.orderNumber
                );
              }
            }
            if (!quiet) setTrackingLoading(false);
            return;
          }
        }
        if (!clean) {
          if (!quiet) {
            setTrackError("Could not verify Stripe payment yet. Please retry.");
          }
          return;
        }
        const orderParams = new URLSearchParams({ orderNumber: clean });
        if (activeToken) orderParams.set("token", activeToken);
        else if (trackPhone.trim()) orderParams.set("phone", trackPhone.trim());
        const res = await fetch(
          `${apiBaseUrl}/api/orders?${orderParams.toString()}`
        );
        if (res.ok) {
          const data = await res.json();
          if (data.order) {
            setTrackedOrder(data.order);
            if (data.order.trackingToken) setTrackingToken(data.order.trackingToken);
            if (!quiet) setTrackingLoading(false);
            return;
          }
        }
        if (!quiet) {
          const localMatch = localOrders.find(
            (o) => o.orderNumber.toUpperCase() === clean
          );
          if (localMatch) {
            setTrackedOrder(localMatch);
          } else {
            setTrackError(
              `No matching order found. Enter both your order number and checkout phone number.`
            );
          }
        }
      } catch {
        if (!quiet) {
          const localMatch = localOrders.find(
            (o) => o.orderNumber.toUpperCase() === clean
          );
          if (localMatch) {
            setTrackedOrder(localMatch);
          } else {
            setTrackError("Unable to reach order tracker. Check connection.");
          }
        }
      } finally {
        if (!quiet) setTrackingLoading(false);
      }
    },
    [
      apiBaseUrl,
      clearCart,
      localOrders,
      pendingCheckout,
      saveLocalOrder,
      setPendingCheckout,
      trackPhone,
      trackedOrder?.orderNumber,
      trackedOrder?.trackingToken,
      trackingToken,
    ]
  );

  // Handle Stripe return deep links (kwality://order?session_id=... | order=... | canceled=1)
  const lastHandledParamsRef = React.useRef<string>("");
  useEffect(() => {
    const params = route.params;
    if (!params) return;
    const key = `${params.canceled || ""}|${params.session_id || ""}|${params.order || ""}`;
    if (!key.replace(/\|/g, "") || lastHandledParamsRef.current === key) return;
    lastHandledParamsRef.current = key;
    if (params.canceled === "1") {
      setMode("CART");
      setCheckoutError(
        "Stripe Checkout was canceled. Your bag is still saved so you can try again."
      );
      return;
    }
    if (params.session_id) {
      setMode("TRACK");
      void fetchTrackedOrder(params.order || "", false, params.session_id);
      return;
    }
    if (params.order) {
      setMode("TRACK");
      setTrackQuery(params.order);
      void fetchTrackedOrder(params.order, false);
    }
  }, [fetchTrackedOrder, route.params]);

  // Automatically re-verify pending Stripe checkout when returning to the app
  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;
      if (pendingCheckout) {
        void fetchTrackedOrder(
          pendingCheckout.orderNumber,
          false,
          pendingCheckout.sessionId
        );
      } else if (
        mode === "TRACK" &&
        trackedOrder?.paymentStatus === "PENDING"
      ) {
        void fetchTrackedOrder(trackedOrder.orderNumber, true);
      }
    });
    return () => sub.remove();
  }, [fetchTrackedOrder, mode, pendingCheckout, trackedOrder]);

  useEffect(() => {
    if (orderType !== "DELIVERY") return;
    const clean = deliveryAddress.trim();
    if (clean.length < 4 || (deliveryLat !== null && deliveryLng !== null)) {
      setAddrSuggestions([]);
      return;
    }
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(
          `${apiBaseUrl}/api/maps/autocomplete?input=${encodeURIComponent(clean)}`
        );
        if (!res.ok) return;
        const data = await res.json();
        setAddrSuggestions(Array.isArray(data.suggestions) ? data.suggestions : []);
      } catch {
        setAddrSuggestions([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [apiBaseUrl, deliveryAddress, deliveryLat, deliveryLng, orderType]);

  const checkAddressZone = useCallback(
    async (
      fullQuery: string,
      placeId?: string,
      coords?: { lat: number; lng: number }
    ) => {
      setGeocodingAddr(true);
      setFieldErrors((prev) => ({ ...prev, zone: undefined }));
      try {
        const qs = coords
          ? `lat=${encodeURIComponent(String(coords.lat))}&lng=${encodeURIComponent(
              String(coords.lng)
            )}`
          : placeId
          ? `placeId=${encodeURIComponent(placeId)}`
          : `address=${encodeURIComponent(fullQuery)}`;
        const res = await fetch(`${apiBaseUrl}/api/maps/geocode?${qs}`);
        if (!res.ok) {
          setFieldErrors((prev) => ({
            ...prev,
            zone: "Could not verify that address. Please check the street, city, and ZIP code.",
          }));
          return null;
        }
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
        if (Array.isArray(geo.branches)) setBranchDistances(geo.branches);
        if (geo.recommendedBranchId) {
          setRecommendedBranchId(geo.recommendedBranchId);
        }
        return geo;
      } catch {
        setFieldErrors((prev) => ({
          ...prev,
          zone: "Unable to verify delivery zone right now. Check your connection and retry.",
        }));
        return null;
      } finally {
        setGeocodingAddr(false);
      }
    },
    [apiBaseUrl]
  );

  const handleMapPickCoords = useCallback(
    (lat: number, lng: number) => {
      setDeliveryLat(lat);
      setDeliveryLng(lng);
      setAddrSuggestions([]);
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

  const handleSelectSuggestion = async (s: { placeId: string; text: string }) => {
    setAddrSuggestions([]);
    setFieldErrors((prev) => ({
      ...prev,
      deliveryAddress: undefined,
      deliveryCity: undefined,
      deliveryZip: undefined,
      zone: undefined,
    }));
    await checkAddressZone(s.text, s.placeId);
  };

  const handleCheckZoneButton = () => {
    const query = [deliveryAddress.trim(), deliveryCity.trim(), "CA", deliveryZip.trim()]
      .filter(Boolean)
      .join(", ");
    if (!deliveryAddress.trim()) {
      setFieldErrors((prev) => ({
        ...prev,
        deliveryAddress: "Enter your street address first.",
      }));
      return;
    }
    void checkAddressZone(query);
  };

  const handleSubmitHelp = async () => {
    if (!trackedOrder || helpSending) return;
    if (!helpMessage.trim()) {
      setHelpStatus({
        kind: "error",
        text: "Please enter a brief message describing how we can help.",
      });
      return;
    }
    setHelpSending(true);
    setHelpStatus(null);
    try {
      const res = await fetch(`${apiBaseUrl}/api/orders/help`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderNumber: trackedOrder.orderNumber,
          trackingToken: trackedOrder.trackingToken || trackingToken || undefined,
          phone: trackPhone.trim() || customerPhone.trim() || undefined,
          issueType: helpIssue,
          message: helpMessage.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        message?: string;
      };
      if (!res.ok) {
        setHelpStatus({
          kind: "error",
          text:
            data.error ||
            "Could not send request. Please call the fulfilling branch directly.",
        });
        return;
      }
      setHelpMessage("");
      setHelpStatus({
        kind: "success",
        text:
          data.message ||
          "Our team has been notified and will reach out shortly.",
      });
    } catch {
      setHelpStatus({
        kind: "error",
        text: "Network error. Please call California Ave or Panama Ln directly.",
      });
    } finally {
      setHelpSending(false);
    }
  };

  // Live Supabase Realtime WebSocket subscription for instant status & driver GPS updates
  useEffect(() => {
    if (mode !== "TRACK" || !trackedOrder?.orderNumber) return;
    if (
      ["DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED"].includes(
        trackedOrder.status
      )
    ) {
      return;
    }

    const handle = subscribeKwalityRealtime({
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      publishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      topics: [kwalityOrderTopic(trackedOrder.orderNumber)],
      onEvent: (_topic, payload) => {
        if (
          payload.type === "DRIVER_LOCATION" &&
          payload.driverFirstName
        ) {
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
        void fetchTrackedOrder(trackedOrder.orderNumber, true);
      },
    });

    // Safety fallback poll every 45s in case WS drops
    const timer = setInterval(() => {
      void fetchTrackedOrder(trackedOrder.orderNumber, true);
    }, 45000);
    return () => {
      handle.close();
      clearInterval(timer);
    };
  }, [fetchTrackedOrder, mode, trackedOrder?.orderNumber, trackedOrder?.status]);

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
        errs.deliveryAddress = "Please enter your street address.";
      }
      if (!deliveryCity.trim()) {
        errs.deliveryCity = "Please enter your city.";
      }
      if (!/^\d{5}(-\d{4})?$/.test(deliveryZip.trim())) {
        errs.deliveryZip = "Please enter a valid 5-digit ZIP code.";
      }
      if (isOutOfZone && activeBranchDistance) {
        errs.zone = `Outside ${activeBranch.shortName}'s ${
          activeBranch.deliveryRadiusMiles
        }-mile delivery zone (${activeBranchDistance.distanceMiles.toFixed(
          1
        )} mi away). Switch to the closer store or choose Self Pickup.`;
      }
    }
    return errs;
  };

  const handlePlaceOrder = async () => {
    if (items.length === 0 || submitting || submittingRef.current) return;
    if (activeBranch?.isOrderingPaused) {
      setCheckoutError(
        `${activeBranch.shortName} has temporarily paused online ordering.`
      );
      return;
    }

    const errs = validateCheckoutForm();
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) {
      setCheckoutError("Please fix the highlighted fields above before continuing.");
      return;
    }

    setCheckoutError(null);
    setSubmitting(true);
    submittingRef.current = true;

    const payload = {
      branchId,
      orderType,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim(),
      deliveryAddress: orderType === "DELIVERY" ? deliveryAddress.trim() : "",
      deliveryUnit: orderType === "DELIVERY" ? deliveryUnit.trim() : "",
      deliveryCity: orderType === "DELIVERY" ? deliveryCity.trim() : "",
      deliveryZip: orderType === "DELIVERY" ? deliveryZip.trim() : "",
      deliveryInstructions:
        orderType === "DELIVERY" ? deliveryInstructions.trim() : "",
      notes: orderType === "DELIVERY" ? deliveryInstructions.trim() : "",
      ...(orderType === "DELIVERY" && deliveryLat !== null && deliveryLng !== null
        ? { deliveryLat, deliveryLng }
        : {}),
      scheduledTime: scheduledTime || scheduleInfo.slots[0]?.value || "",
      couponCode: appliedCoupon?.code,
      tip,
      successUrl: `${apiBaseUrl}/order?session_id={CHECKOUT_SESSION_ID}&source=app`,
      cancelUrl: `${apiBaseUrl}/order?canceled=1&source=app`,
      items: items.map((i) => ({
        menuItemId: i.menuItem.id,
        quantity: i.quantity,
        variation: i.variation,
        addons: i.addons,
        spiceLevel: i.spiceLevel,
        specialInstructions: i.specialInstructions,
      })),
    };

    try {
      const res = await fetch(`${apiBaseUrl}/api/checkout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        order?: Order;
        sessionId?: string;
        trackingToken?: string;
        url?: string;
      };
      if (!res.ok || !data.order || !data.url) {
        setCheckoutError(
          data.error ||
            `Unable to start Stripe checkout (${res.status}). Please retry.`
        );
        return;
      }

      saveLocalOrder(data.order);
      setTrackedOrder(data.order);
      setTrackQuery(data.order.orderNumber);
      if (data.trackingToken) setTrackingToken(data.trackingToken);
      setPendingCheckout({
        orderNumber: data.order.orderNumber,
        sessionId: data.sessionId,
        trackingToken: data.trackingToken,
        url: data.url,
      });
      void registerCustomerPushToken(apiBaseUrl, data.order.orderNumber);

      setMode("TRACK");
      const opened = await openStripeUrl(data.url);
      if (!opened) {
        setTrackError(
          "Could not open Stripe Checkout automatically. Tap 'Complete Payment in Stripe' below."
        );
      } else if (Platform.OS !== "web" && data.sessionId) {
        // User closed / tapped Done on the in-app Stripe browser sheet — immediately verify status
        await fetchTrackedOrder(data.order.orderNumber, false, data.sessionId);
      }
    } catch {
      setCheckoutError(
        `Cannot reach payment server (${apiBaseUrl}). Your bag is saved—please check your connection and try again.`
      );
    } finally {
      setSubmitting(false);
      submittingRef.current = false;
    }
  };

  return (
    <View style={styles.screen}>
      <KwalityHeader title="Order" />

      {/* Segmented Switcher */}
      <View style={styles.modeBar}>
        <TouchableOpacity
          onPress={() => setMode("CART")}
          accessibilityRole="tab"
          accessibilityLabel="Cart and checkout"
          accessibilityState={{ selected: mode === "CART" }}
          style={[styles.modeBtn, mode === "CART" && styles.modeBtnActive]}
        >
          <Text
            style={[styles.modeText, mode === "CART" && styles.modeTextActive]}
          >
            Cart &amp; Checkout ({items.reduce((s, i) => s + i.quantity, 0)})
          </Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => {
            setMode("TRACK");
            fetchTrackedOrder(trackQuery);
          }}
          accessibilityRole="tab"
          accessibilityLabel="Track order"
          accessibilityState={{ selected: mode === "TRACK" }}
          style={[styles.modeBtn, mode === "TRACK" && styles.modeBtnActive]}
        >
          <Text
            style={[styles.modeText, mode === "TRACK" && styles.modeTextActive]}
          >
            Track Order
          </Text>
        </TouchableOpacity>
      </View>

      {mode === "CART" ? (
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Pickup vs Delivery & Branch Switcher */}
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Fulfillment &amp; Branch</Text>
            <View style={styles.toggleRow}>
              {(["DELIVERY", "PICKUP"] as const).map((t) => {
                const active = orderType === t;
                return (
                  <TouchableOpacity
                    key={t}
                    onPress={() => setOrderType(t)}
                    accessibilityRole="radio"
                    accessibilityLabel={
                      t === "DELIVERY" ? "Local Delivery" : "Self Pickup"
                    }
                    accessibilityState={{ selected: active, checked: active }}
                    style={[styles.toggleBtn, active && styles.toggleBtnActive]}
                  >
                    <Ionicons
                      name={t === "DELIVERY" ? "bicycle" : "bag-handle"}
                      size={15}
                      color={active ? "#FFF" : KWALITY_COLORS.ink}
                    />
                    <Text
                      style={[
                        styles.toggleText,
                        active && styles.toggleTextActive,
                      ]}
                    >
                      {t === "DELIVERY" ? "Local Delivery" : "Self Pickup"}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View style={[styles.toggleRow, { marginTop: 8 }]}>
              {branches.map((b) => {
                const active = b.id === branchId;
                return (
                  <TouchableOpacity
                    key={b.id}
                    onPress={() => setBranchId(b.id)}
                    accessibilityRole="radio"
                    accessibilityLabel={`Select ${b.name}`}
                    accessibilityState={{ selected: active, checked: active }}
                    style={[
                      styles.branchChoice,
                      active && styles.branchChoiceActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.branchChoiceText,
                        active && styles.branchChoiceTextActive,
                      ]}
                    >
                      {b.shortName}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Reconciled timing & Pacific-time open/closed status banner */}
            <View
              style={[
                styles.scheduleBanner,
                scheduleInfo.isOpenNow
                  ? styles.scheduleBannerOpen
                  : styles.scheduleBannerClosed,
              ]}
            >
              <Ionicons
                name="time-outline"
                size={14}
                color={scheduleInfo.isOpenNow ? "#166534" : "#9A3412"}
              />
              <Text
                style={[
                  styles.scheduleBannerText,
                  { color: scheduleInfo.isOpenNow ? "#166534" : "#9A3412" },
                ]}
              >
                {scheduleInfo.statusMessage}
              </Text>
            </View>

            <View style={{ gap: 6, marginTop: 2 }}>
              <Text style={styles.fieldLabel}>
                {orderType === "DELIVERY"
                  ? "Delivery Time Slot"
                  : "Pickup Time Slot"}
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ gap: 8 }}
              >
                {scheduleInfo.slots.map((slot) => {
                  const active = scheduledTime === slot.value;
                  return (
                    <TouchableOpacity
                      key={slot.value}
                      onPress={() => setScheduledTime(slot.value)}
                      accessibilityRole="button"
                      accessibilityLabel={`Schedule ${slot.label}`}
                      accessibilityState={{ selected: active }}
                      style={[
                        styles.slotChip,
                        active && styles.slotChipActive,
                      ]}
                    >
                      <Text
                        style={[
                          styles.slotChipText,
                          active && styles.slotChipTextActive,
                        ]}
                      >
                        {slot.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            </View>
          </View>

          {/* Cart Items */}
          {items.length === 0 ? (
            <View style={styles.emptyCard}>
              <Ionicons
                name="cart-outline"
                size={44}
                color={KWALITY_COLORS.muted}
              />
              <Text style={styles.emptyTitle}>Your bag is empty</Text>
              <Text style={styles.emptySub}>
                Explore our {menuItems.length} Indian curries, chaats, dosas,
                and artisanal ice creams.
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate("Menu")}
                accessibilityRole="button"
                accessibilityLabel="Browse full menu"
                style={styles.browseBtn}
              >
                <Text style={styles.browseBtnText}>Browse Menu</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Your Order Items</Text>
                {items.map((entry) => (
                  <View key={entry.key} style={styles.cartRow}>
                    <Image
                      source={resolveMedia(entry.menuItem.image)}
                      style={styles.cartImg}
                    />
                    <View style={styles.cartInfo}>
                      <Text style={styles.cartName}>{entry.menuItem.name}</Text>
                      <Text style={styles.cartMeta}>
                        {[
                          entry.variation,
                          entry.spiceLevel,
                          ...entry.addons,
                        ]
                          .filter(Boolean)
                          .join(" · ") || entry.menuItem.category}
                      </Text>
                      <Text style={styles.cartPrice}>
                        ${(entry.unitPrice * entry.quantity).toFixed(2)}
                      </Text>
                    </View>
                    <View style={styles.qtyControl}>
                      <TouchableOpacity
                        onPress={() => updateQty(entry.key, -1)}
                        accessibilityRole="button"
                        accessibilityLabel={`Decrease ${entry.menuItem.name} quantity`}
                        style={styles.qtySmallBtn}
                      >
                        <Ionicons
                          name="remove"
                          size={14}
                          color={KWALITY_COLORS.ink}
                        />
                      </TouchableOpacity>
                      <Text style={styles.qtySmallText}>{entry.quantity}</Text>
                      <TouchableOpacity
                        onPress={() => updateQty(entry.key, 1)}
                        accessibilityRole="button"
                        accessibilityLabel={`Increase ${entry.menuItem.name} quantity`}
                        style={styles.qtySmallBtn}
                      >
                        <Ionicons
                          name="add"
                          size={14}
                          color={KWALITY_COLORS.ink}
                        />
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => removeItem(entry.key)}
                        accessibilityRole="button"
                        accessibilityLabel={`Remove ${entry.menuItem.name} from cart`}
                        style={{ marginLeft: 4 }}
                      >
                        <Ionicons
                          name="trash-outline"
                          size={16}
                          color={KWALITY_COLORS.red}
                        />
                      </TouchableOpacity>
                    </View>
                  </View>
                ))}
              </View>

              {/* Coupon */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Promo Code</Text>
                <Text style={styles.promoHint}>
                  Online promos are verified server-side. Active code KWALITY10
                  gives 10% off online orders over $25 (one promo per order).
                </Text>
                <View style={styles.couponRow}>
                  <TextInput
                    value={couponInput}
                    onChangeText={setCouponInput}
                    accessibilityLabel="Promo code"
                    placeholder="Enter code (e.g. KWALITY10)"
                    autoCapitalize="characters"
                    placeholderTextColor={KWALITY_COLORS.muted}
                    style={styles.inputInline}
                  />
                  <TouchableOpacity
                    onPress={handleApplyCoupon}
                    accessibilityRole="button"
                    accessibilityLabel="Apply promo code"
                    style={styles.applyBtn}
                  >
                    <Text style={styles.applyBtnText}>Apply</Text>
                  </TouchableOpacity>
                </View>
                {couponFeedback ? (
                  <Text
                    accessibilityRole="alert"
                    style={
                      couponFeedback.kind === "success"
                        ? styles.couponApplied
                        : styles.errorText
                    }
                  >
                    {couponFeedback.kind === "success" ? "✓ " : ""}
                    {couponFeedback.text}
                  </Text>
                ) : null}
              </View>

              {/* Guest Details & Structured Delivery Address + Interactive Map */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  {orderType === "DELIVERY"
                    ? "Contact & Delivery Details"
                    : "Contact & Pickup Details"}
                </Text>

                {checkoutError ? (
                  <View accessibilityRole="alert" style={styles.errorSummaryBox}>
                    <Ionicons
                      name="alert-circle"
                      size={16}
                      color={KWALITY_COLORS.red}
                    />
                    <Text style={styles.errorText}>{checkoutError}</Text>
                  </View>
                ) : null}

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Full Name *</Text>
                  <TextInput
                    value={customerName}
                    onChangeText={(val) => {
                      setCustomerName(val);
                      setFieldErrors((p) => ({ ...p, customerName: undefined }));
                    }}
                    accessibilityLabel="Full name"
                    placeholder="Your full name"
                    autoComplete="name"
                    placeholderTextColor={KWALITY_COLORS.muted}
                    style={[
                      styles.input,
                      fieldErrors.customerName && styles.inputInvalid,
                    ]}
                  />
                  {fieldErrors.customerName ? (
                    <Text style={styles.fieldErrorText}>
                      {fieldErrors.customerName}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Phone Number *</Text>
                  <TextInput
                    value={customerPhone}
                    onChangeText={(val) => {
                      setCustomerPhone(val);
                      setFieldErrors((p) => ({ ...p, customerPhone: undefined }));
                    }}
                    accessibilityLabel="Phone number"
                    placeholder="(661) 555-0199"
                    keyboardType="phone-pad"
                    autoComplete="tel"
                    placeholderTextColor={KWALITY_COLORS.muted}
                    style={[
                      styles.input,
                      fieldErrors.customerPhone && styles.inputInvalid,
                    ]}
                  />
                  {fieldErrors.customerPhone ? (
                    <Text style={styles.fieldErrorText}>
                      {fieldErrors.customerPhone}
                    </Text>
                  ) : null}
                </View>

                <View style={styles.fieldGroup}>
                  <Text style={styles.fieldLabel}>Email Address (for receipt) *</Text>
                  <TextInput
                    value={customerEmail}
                    onChangeText={(val) => {
                      setCustomerEmail(val);
                      setFieldErrors((p) => ({ ...p, customerEmail: undefined }));
                    }}
                    accessibilityLabel="Email address for receipt"
                    placeholder="you@example.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoComplete="email"
                    placeholderTextColor={KWALITY_COLORS.muted}
                    style={[
                      styles.input,
                      fieldErrors.customerEmail && styles.inputInvalid,
                    ]}
                  />
                  {fieldErrors.customerEmail ? (
                    <Text style={styles.fieldErrorText}>
                      {fieldErrors.customerEmail}
                    </Text>
                  ) : null}
                </View>

                {orderType === "DELIVERY" ? (
                  <View style={{ gap: 10, marginTop: 4 }}>
                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>Street Address *</Text>
                      <TextInput
                        value={deliveryAddress}
                        onChangeText={(val) => {
                          setDeliveryAddress(val);
                          setDeliveryLat(null);
                          setDeliveryLng(null);
                          setBranchDistances([]);
                          setFieldErrors((p) => ({
                            ...p,
                            deliveryAddress: undefined,
                            zone: undefined,
                          }));
                        }}
                        accessibilityLabel="Delivery street address"
                        placeholder="e.g. 5625 California Ave"
                        autoComplete="street-address"
                        placeholderTextColor={KWALITY_COLORS.muted}
                        style={[
                          styles.input,
                          fieldErrors.deliveryAddress && styles.inputInvalid,
                        ]}
                      />
                      {fieldErrors.deliveryAddress ? (
                        <Text style={styles.fieldErrorText}>
                          {fieldErrors.deliveryAddress}
                        </Text>
                      ) : null}
                      {addrSuggestions.map((s) => (
                        <TouchableOpacity
                          key={s.placeId}
                          onPress={() => void handleSelectSuggestion(s)}
                          accessibilityRole="button"
                          accessibilityLabel={`Select address ${s.text}`}
                          style={styles.suggestionRow}
                        >
                          <Ionicons
                            name="location-outline"
                            size={14}
                            color={KWALITY_COLORS.red}
                          />
                          <Text style={styles.suggestionText} numberOfLines={1}>
                            {s.text}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </View>

                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>
                        Apt / Suite / Unit (optional)
                      </Text>
                      <TextInput
                        value={deliveryUnit}
                        onChangeText={setDeliveryUnit}
                        accessibilityLabel="Apartment, suite, or unit number"
                        placeholder="e.g. Apt 204, Suite B"
                        placeholderTextColor={KWALITY_COLORS.muted}
                        style={styles.input}
                      />
                    </View>

                    <View style={styles.twoColRow}>
                      <View style={[styles.fieldGroup, { flex: 1.4 }]}>
                        <Text style={styles.fieldLabel}>City *</Text>
                        <TextInput
                          value={deliveryCity}
                          onChangeText={(val) => {
                            setDeliveryCity(val);
                            setDeliveryLat(null);
                            setDeliveryLng(null);
                            setFieldErrors((p) => ({
                              ...p,
                              deliveryCity: undefined,
                              zone: undefined,
                            }));
                          }}
                          accessibilityLabel="Delivery city"
                          placeholder="Bakersfield"
                          placeholderTextColor={KWALITY_COLORS.muted}
                          style={[
                            styles.input,
                            fieldErrors.deliveryCity && styles.inputInvalid,
                          ]}
                        />
                        {fieldErrors.deliveryCity ? (
                          <Text style={styles.fieldErrorText}>
                            {fieldErrors.deliveryCity}
                          </Text>
                        ) : null}
                      </View>
                      <View style={[styles.fieldGroup, { flex: 1 }]}>
                        <Text style={styles.fieldLabel}>ZIP Code *</Text>
                        <TextInput
                          value={deliveryZip}
                          onChangeText={(val) => {
                            setDeliveryZip(val);
                            setDeliveryLat(null);
                            setDeliveryLng(null);
                            setFieldErrors((p) => ({
                              ...p,
                              deliveryZip: undefined,
                              zone: undefined,
                            }));
                          }}
                          accessibilityLabel="Delivery ZIP code"
                          placeholder="93309"
                          keyboardType="number-pad"
                          maxLength={10}
                          placeholderTextColor={KWALITY_COLORS.muted}
                          style={[
                            styles.input,
                            fieldErrors.deliveryZip && styles.inputInvalid,
                          ]}
                        />
                        {fieldErrors.deliveryZip ? (
                          <Text style={styles.fieldErrorText}>
                            {fieldErrors.deliveryZip}
                          </Text>
                        ) : null}
                      </View>
                    </View>

                    <View style={styles.zoneActionRow}>
                      <TouchableOpacity
                        onPress={handleCheckZoneButton}
                        disabled={geocodingAddr}
                        accessibilityRole="button"
                        accessibilityLabel="Check delivery zone for entered address"
                        style={styles.zoneCheckBtn}
                      >
                        {geocodingAddr ? (
                          <ActivityIndicator
                            size="small"
                            color={KWALITY_COLORS.champagne}
                          />
                        ) : (
                          <Ionicons
                            name="checkmark-circle-outline"
                            size={14}
                            color={KWALITY_COLORS.champagne}
                          />
                        )}
                        <Text style={styles.zoneCheckBtnText}>
                          Check Delivery Zone
                        </Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        onPress={() => setMapOpen((v) => !v)}
                        accessibilityRole="button"
                        accessibilityLabel={
                          mapOpen ? "Hide delivery map" : "Pick exact location on map"
                        }
                        style={styles.mapToggleBtn}
                      >
                        <Ionicons
                          name={mapOpen ? "chevron-up" : "map-outline"}
                          size={14}
                          color={KWALITY_COLORS.red}
                        />
                        <Text style={styles.mapToggleBtnText}>
                          {mapOpen ? "Hide Map" : "Choose on Map"}
                        </Text>
                      </TouchableOpacity>
                    </View>

                    {mapOpen ? (
                      <DeliveryMapPickerMobile
                        branches={branches}
                        activeBranchId={branchId}
                        selectedLat={deliveryLat}
                        selectedLng={deliveryLng}
                        resolvingAddress={geocodingAddr}
                        onPickCoords={handleMapPickCoords}
                      />
                    ) : null}

                    {branchDistances.length > 0 ? (
                      <View style={styles.distanceWrap}>
                        {branchDistances.map((bd) => (
                          <Text
                            key={bd.branchId}
                            style={[
                              styles.distanceBadge,
                              {
                                color: bd.withinRadius
                                  ? "#15803D"
                                  : KWALITY_COLORS.red,
                              },
                            ]}
                          >
                            {bd.shortName}: {bd.distanceMiles.toFixed(1)} mi
                            {bd.withinRadius ? " ✓" : " (outside zone)"}
                          </Text>
                        ))}
                        {recommendedBranchId && recommendedBranchId !== branchId ? (
                          <TouchableOpacity
                            onPress={() => setBranchId(recommendedBranchId)}
                            accessibilityRole="button"
                            accessibilityLabel="Switch to closer Kwality branch"
                          >
                            <Text style={styles.switchBranchLink}>
                              Use closer store →
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : null}

                    {isOutOfZone || fieldErrors.zone ? (
                      <View
                        accessibilityRole="alert"
                        style={styles.outOfZoneBox}
                      >
                        <Text style={styles.outOfZoneText}>
                          {fieldErrors.zone ||
                            `This address is outside ${activeBranch.shortName}'s ${
                              activeBranch.deliveryRadiusMiles
                            }-mile delivery zone. Switch to the closer store or choose Self Pickup.`}
                        </Text>
                        <View style={styles.outOfZoneActions}>
                          {recommendedBranchId &&
                          recommendedBranchId !== branchId &&
                          branchDistances.find(
                            (b) => b.branchId === recommendedBranchId
                          )?.withinRadius ? (
                            <TouchableOpacity
                              onPress={() => setBranchId(recommendedBranchId)}
                              style={styles.recoveryBtn}
                            >
                              <Text style={styles.recoveryBtnText}>
                                Switch to Closer Store
                              </Text>
                            </TouchableOpacity>
                          ) : null}
                          <TouchableOpacity
                            onPress={() => setOrderType("PICKUP")}
                            style={styles.recoveryBtnOutline}
                          >
                            <Text style={styles.recoveryBtnOutlineText}>
                              Switch to Self Pickup
                            </Text>
                          </TouchableOpacity>
                        </View>
                      </View>
                    ) : null}

                    <View style={styles.fieldGroup}>
                      <Text style={styles.fieldLabel}>
                        Delivery Instructions / Gate Code (optional)
                      </Text>
                      <TextInput
                        value={deliveryInstructions}
                        onChangeText={setDeliveryInstructions}
                        accessibilityLabel="Delivery instructions and gate code"
                        placeholder="Gate code, drop at front door, ring bell..."
                        placeholderTextColor={KWALITY_COLORS.muted}
                        style={styles.input}
                      />
                    </View>
                  </View>
                ) : null}
              </View>

              {/* Summary & Submit */}
              <View style={styles.summaryCard}>
                <View style={styles.sumRow}>
                  <Text style={styles.sumLabel}>Subtotal</Text>
                  <Text style={styles.sumVal}>${subtotal.toFixed(2)}</Text>
                </View>
                {discount > 0 ? (
                  <View style={styles.sumRow}>
                    <Text style={styles.sumLabel}>Promo Discount</Text>
                    <Text style={[styles.sumVal, { color: "#6EE7B7" }]}>
                      -${discount.toFixed(2)}
                    </Text>
                  </View>
                ) : null}
                {deliveryFee > 0 ? (
                  <View style={styles.sumRow}>
                    <Text style={styles.sumLabel}>Delivery Fee</Text>
                    <Text style={styles.sumVal}>${deliveryFee.toFixed(2)}</Text>
                  </View>
                ) : null}
                <View style={{ gap: 6, marginVertical: 4 }}>
                  <Text style={styles.sumLabel}>
                    {orderType === "DELIVERY"
                      ? "Driver Tip (100% to driver)"
                      : "Kitchen Tip (Optional)"}
                  </Text>
                  <View style={styles.toggleRow}>
                    {(["0", "10", "15", "20", "custom"] as const).map((tm) => (
                      <TouchableOpacity
                        key={tm}
                        onPress={() => setTipMode(tm)}
                        accessibilityRole="button"
                        accessibilityLabel={
                          tm === "0"
                            ? "No tip"
                            : tm === "custom"
                            ? "Custom tip amount"
                            : `${tm} percent tip`
                        }
                        accessibilityState={{ selected: tipMode === tm }}
                        style={{
                          flex: 1,
                          paddingVertical: 6,
                          borderRadius: 8,
                          alignItems: "center",
                          backgroundColor:
                            tipMode === tm
                              ? KWALITY_COLORS.champagne
                              : "rgba(255,255,255,0.12)",
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: "800",
                            color: tipMode === tm ? KWALITY_COLORS.ink : "#FFF",
                          }}
                        >
                          {tm === "0"
                            ? "None"
                            : tm === "custom"
                            ? "$"
                            : `${tm}%`}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
                  {tipMode === "custom" ? (
                    <TextInput
                      value={customTipInput}
                      onChangeText={setCustomTipInput}
                      accessibilityLabel="Custom tip dollar amount"
                      placeholder="Enter custom tip (e.g. 5.00)"
                      keyboardType="decimal-pad"
                      placeholderTextColor="rgba(255,255,255,0.55)"
                      style={styles.customTipInput}
                    />
                  ) : null}
                </View>
                {tip > 0 ? (
                  <View style={styles.sumRow}>
                    <Text style={styles.sumLabel}>Tip</Text>
                    <Text style={[styles.sumVal, { color: "#6EE7B7" }]}>
                      ${tip.toFixed(2)}
                    </Text>
                  </View>
                ) : null}
                <View style={styles.sumRow}>
                  <Text style={styles.sumLabel}>CA Sales Tax (8.25%)</Text>
                  <Text style={styles.sumVal}>${tax.toFixed(2)}</Text>
                </View>
                <View style={styles.totalRow}>
                  <Text style={styles.totalLabel}>Total</Text>
                  <Text style={styles.totalVal}>${total.toFixed(2)}</Text>
                </View>

                {checkoutError ? (
                  <View
                    accessibilityRole="alert"
                    style={styles.summaryErrorBox}
                  >
                    <Ionicons
                      name="alert-circle"
                      size={15}
                      color={KWALITY_COLORS.champagne}
                    />
                    <Text style={styles.summaryErrorText}>{checkoutError}</Text>
                  </View>
                ) : null}

                <TouchableOpacity
                  onPress={handlePlaceOrder}
                  disabled={submitting || isOutOfZone}
                  accessibilityRole="button"
                  accessibilityLabel={`Pay $${total.toFixed(2)} via Stripe Checkout`}
                  style={[
                    styles.placeOrderBtn,
                    (submitting || isOutOfZone) && { opacity: 0.55 },
                  ]}
                >
                  {submitting ? (
                    <ActivityIndicator color={KWALITY_COLORS.ink} />
                  ) : (
                    <Text style={styles.placeOrderText}>
                      Pay via Stripe · ${total.toFixed(2)}
                    </Text>
                  )}
                </TouchableOpacity>
                <Text style={styles.stripeNote}>
                  Secure Stripe Checkout · Supports cards, Apple Pay &amp; Google
                  Pay on eligible devices.
                </Text>
              </View>
            </>
          )}
        </ScrollView>
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
        >
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Live Order Tracker</Text>
            <View style={{ gap: 8 }}>
              <TextInput
                value={trackQuery}
                onChangeText={setTrackQuery}
                placeholder="Order Number"
                autoCapitalize="characters"
                placeholderTextColor={KWALITY_COLORS.muted}
                style={styles.input}
              />
              <View style={styles.couponRow}>
                <TextInput
                  value={trackPhone}
                  onChangeText={setTrackPhone}
                  placeholder="Checkout Phone Number"
                  keyboardType="phone-pad"
                  placeholderTextColor={KWALITY_COLORS.muted}
                  style={styles.inputInline}
                />
                <TouchableOpacity
                  onPress={() => fetchTrackedOrder(trackQuery)}
                  style={styles.applyBtn}
                >
                  <Text style={styles.applyBtnText}>Track</Text>
                </TouchableOpacity>
              </View>
            </View>
            {trackingLoading ? (
              <ActivityIndicator
                color={KWALITY_COLORS.red}
                style={{ marginTop: 10 }}
              />
            ) : null}
            {trackError ? (
              <Text style={styles.errorText}>{trackError}</Text>
            ) : null}
          </View>

          {trackedOrder ? (
            <View style={styles.card}>
              <View style={styles.trackHeader}>
                <View>
                  <Text style={styles.trackNumber}>
                    Order #{trackedOrder.orderNumber}
                  </Text>
                  <Text style={styles.trackMeta}>
                    {trackedOrder.orderType} · {trackedOrder.scheduledTime}
                  </Text>
                </View>
                <View style={styles.statusPill}>
                  <Text style={styles.statusPillText}>
                    {trackedOrder.status.replace(/_/g, " ")}
                  </Text>
                </View>
              </View>

              {/* Progress Steps */}
              {trackedOrder.driverFirstName || trackedOrder.pickupLocation ? (
                <View style={styles.liveMetaBox}>
                  {trackedOrder.pickupLocation ? (
                    <Text style={styles.liveMetaText}>
                      Kitchen: {trackedOrder.pickupLocation.name} (
                      {trackedOrder.pickupLocation.address})
                    </Text>
                  ) : null}
                  {trackedOrder.driverFirstName ? (
                    <Text style={styles.liveDriverText}>
                      Driver {trackedOrder.driverFirstName} —{" "}
                      {trackedOrder.driverStatusMessage ||
                        "handling your delivery"}
                    </Text>
                  ) : null}
                </View>
              ) : null}

              <View style={styles.stepsList}>
                {TRACK_STAGES.map((st, idx) => {
                  const activeIdx = getStageIndex(trackedOrder.status);
                  const done = idx <= activeIdx;
                  return (
                    <View key={st.key} style={styles.stepRow}>
                      <View
                        style={[
                          styles.stepCircle,
                          done && styles.stepCircleDone,
                        ]}
                      >
                        <Ionicons
                          name={done ? "checkmark" : "ellipse-outline"}
                          size={14}
                          color={done ? "#FFF" : KWALITY_COLORS.muted}
                        />
                      </View>
                      <Text
                        style={[styles.stepLabel, done && styles.stepLabelDone]}
                      >
                        {st.label}
                      </Text>
                    </View>
                  );
                })}
              </View>

              <View style={styles.orderItemsBox}>
                <Text style={styles.itemsTitle}>Items Ordered</Text>
                {trackedOrder.items.map((it, i) => (
                  <View key={i} style={styles.trackedItemRow}>
                    <Text style={styles.trackedItemName}>
                      {it.quantity}× {it.name}
                    </Text>
                    <Text style={styles.trackedItemPrice}>
                      ${(it.unitPrice * it.quantity).toFixed(2)}
                    </Text>
                  </View>
                ))}
                <View style={styles.trackedTotalRow}>
                  <Text style={styles.trackedTotalLabel}>
                    {trackedOrder.paymentStatus === "PENDING"
                      ? "Total Due (Awaiting Stripe)"
                      : "Total Paid"}
                  </Text>
                  <Text style={styles.trackedTotalVal}>
                    ${trackedOrder.total.toFixed(2)}
                  </Text>
                </View>
                {trackedOrder.paymentStatus === "PENDING" ? (
                  <View style={styles.pendingActionsRow}>
                    {pendingCheckout &&
                    pendingCheckout.orderNumber.toUpperCase() ===
                      trackedOrder.orderNumber.toUpperCase() ? (
                      <TouchableOpacity
                        onPress={() => {
                          void openStripeUrl(pendingCheckout.url).then((ok) => {
                            if (!ok) {
                              setTrackError(
                                "Unable to open Stripe Checkout on this device."
                              );
                            } else if (Platform.OS !== "web") {
                              void fetchTrackedOrder(
                                pendingCheckout.orderNumber,
                                false,
                                pendingCheckout.sessionId
                              );
                            }
                          });
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Complete payment in Stripe"
                        style={styles.resumeStripeBtn}
                      >
                        <Text style={styles.resumeStripeText}>
                          Complete Payment in Stripe
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                    <TouchableOpacity
                      onPress={() =>
                        fetchTrackedOrder(trackedOrder.orderNumber)
                      }
                      accessibilityRole="button"
                      accessibilityLabel="Verify Stripe payment"
                      style={[styles.applyBtn, { paddingVertical: 10 }]}
                    >
                      <Text style={styles.applyBtnText}>
                        Verify Payment
                      </Text>
                    </TouchableOpacity>
                    {pendingCheckout &&
                    pendingCheckout.orderNumber.toUpperCase() ===
                      trackedOrder.orderNumber.toUpperCase() ? (
                      <TouchableOpacity
                        onPress={() => {
                          setPendingCheckout(null);
                          setMode("CART");
                          setCheckoutError(null);
                        }}
                        accessibilityRole="button"
                        accessibilityLabel="Return to bag to edit order"
                        style={styles.cancelPendingBtn}
                      >
                        <Text style={styles.cancelPendingText}>
                          Back to Bag
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                ) : null}

                {/* Self-Service Order Support Request */}
                <View style={styles.helpSection}>
                  <TouchableOpacity
                    onPress={() => {
                      setHelpOpen((v) => !v);
                      setHelpStatus(null);
                    }}
                    accessibilityRole="button"
                    accessibilityLabel="Need help with this order"
                    accessibilityState={{ expanded: helpOpen }}
                    style={styles.helpToggleBtn}
                  >
                    <Ionicons
                      name="help-buoy-outline"
                      size={15}
                      color={KWALITY_COLORS.red}
                    />
                    <Text style={styles.helpToggleText}>
                      Need help with this order?
                    </Text>
                    <Ionicons
                      name={helpOpen ? "chevron-up" : "chevron-down"}
                      size={14}
                      color={KWALITY_COLORS.muted}
                    />
                  </TouchableOpacity>

                  {helpOpen ? (
                    <View style={styles.helpForm}>
                      <ScrollView
                        horizontal
                        showsHorizontalScrollIndicator={false}
                        contentContainerStyle={{ gap: 6 }}
                      >
                        {HELP_ISSUES.map((issue) => {
                          const active = helpIssue === issue;
                          return (
                            <TouchableOpacity
                              key={issue}
                              onPress={() => setHelpIssue(issue)}
                              accessibilityRole="button"
                              accessibilityState={{ selected: active }}
                              style={[
                                styles.slotChip,
                                active && styles.slotChipActive,
                              ]}
                            >
                              <Text
                                style={[
                                  styles.slotChipText,
                                  active && styles.slotChipTextActive,
                                ]}
                              >
                                {issue}
                              </Text>
                            </TouchableOpacity>
                          );
                        })}
                      </ScrollView>
                      <TextInput
                        value={helpMessage}
                        onChangeText={setHelpMessage}
                        accessibilityLabel="Message for restaurant support"
                        placeholder="Describe your request (e.g. gate code changed, missing naan)..."
                        placeholderTextColor={KWALITY_COLORS.muted}
                        multiline
                        style={[styles.input, { minHeight: 72, textAlignVertical: "top" }]}
                      />
                      {helpStatus ? (
                        <Text
                          accessibilityRole="alert"
                          style={
                            helpStatus.kind === "success"
                              ? styles.couponApplied
                              : styles.errorText
                          }
                        >
                          {helpStatus.text}
                        </Text>
                      ) : null}
                      <TouchableOpacity
                        onPress={() => void handleSubmitHelp()}
                        disabled={helpSending}
                        accessibilityRole="button"
                        accessibilityLabel="Send support request"
                        style={styles.applyBtn}
                      >
                        {helpSending ? (
                          <ActivityIndicator
                            size="small"
                            color={KWALITY_COLORS.champagne}
                            style={{ paddingVertical: 8 }}
                          />
                        ) : (
                          <Text
                            style={[
                              styles.applyBtnText,
                              { textAlign: "center", paddingVertical: 10 },
                            ]}
                          >
                            Send Support Request
                          </Text>
                        )}
                      </TouchableOpacity>
                    </View>
                  ) : null}
                </View>
              </View>
            </View>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: KWALITY_COLORS.ivory,
  },
  modeBar: {
    flexDirection: "row",
    padding: 8,
    marginHorizontal: 16,
    marginTop: 12,
    borderRadius: 999,
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    gap: 6,
  },
  modeBtn: {
    flex: 1,
    borderRadius: 999,
    paddingVertical: 8,
    alignItems: "center",
  },
  modeBtnActive: {
    backgroundColor: KWALITY_COLORS.red,
  },
  modeText: {
    fontSize: 12,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  modeTextActive: {
    color: "#FFF",
  },
  scrollContent: {
    padding: 16,
    gap: 14,
    paddingBottom: 140,
  },
  card: {
    backgroundColor: KWALITY_COLORS.white,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    padding: 15,
    gap: 10,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  toggleRow: {
    flexDirection: "row",
    gap: 8,
  },
  toggleBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
  },
  toggleBtnActive: {
    backgroundColor: KWALITY_COLORS.red,
    borderColor: KWALITY_COLORS.red,
  },
  toggleText: {
    fontSize: 12,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  toggleTextActive: {
    color: "#FFF",
  },
  branchChoice: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    alignItems: "center",
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
  },
  branchChoiceActive: {
    backgroundColor: KWALITY_COLORS.burgundyDark,
    borderColor: KWALITY_COLORS.burgundyDark,
  },
  branchChoiceText: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  branchChoiceTextActive: {
    color: KWALITY_COLORS.champagne,
  },
  emptyCard: {
    backgroundColor: KWALITY_COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    padding: 28,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  emptySub: {
    fontSize: 12,
    color: KWALITY_COLORS.muted,
    textAlign: "center",
  },
  browseBtn: {
    marginTop: 6,
    backgroundColor: KWALITY_COLORS.red,
    borderRadius: 999,
    paddingHorizontal: 22,
    paddingVertical: 10,
  },
  browseBtnText: {
    color: "#FFF",
    fontSize: 13,
    fontWeight: "800",
  },
  cartRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: KWALITY_COLORS.cream,
  },
  cartImg: {
    width: 54,
    height: 54,
    borderRadius: 12,
  },
  cartInfo: {
    flex: 1,
    gap: 2,
  },
  cartName: {
    fontSize: 14,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  cartMeta: {
    fontSize: 11,
    color: KWALITY_COLORS.muted,
  },
  cartPrice: {
    fontSize: 13,
    fontWeight: "800",
    color: KWALITY_COLORS.red,
  },
  qtyControl: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  qtySmallBtn: {
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  qtySmallText: {
    fontSize: 13,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  couponRow: {
    flexDirection: "row",
    gap: 8,
  },
  inputInline: {
    flex: 1,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: KWALITY_COLORS.ink,
  },
  applyBtn: {
    backgroundColor: KWALITY_COLORS.burgundyDark,
    borderRadius: 12,
    paddingHorizontal: 16,
    justifyContent: "center",
  },
  applyBtnText: {
    color: KWALITY_COLORS.champagne,
    fontSize: 12,
    fontWeight: "800",
  },
  couponApplied: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.vegGreen,
  },
  input: {
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: KWALITY_COLORS.ink,
  },
  errorText: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.red,
  },
  summaryCard: {
    backgroundColor: KWALITY_COLORS.burgundyDark,
    borderRadius: 20,
    padding: 18,
    gap: 8,
  },
  sumRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  sumLabel: {
    fontSize: 13,
    color: "rgba(255,255,255,0.8)",
  },
  sumVal: {
    fontSize: 13,
    fontWeight: "700",
    color: "#FFF",
  },
  totalRow: {
    marginTop: 6,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: "rgba(255,255,255,0.18)",
    flexDirection: "row",
    justifyContent: "space-between",
  },
  totalLabel: {
    fontSize: 16,
    fontWeight: "900",
    color: KWALITY_COLORS.champagne,
  },
  totalVal: {
    fontSize: 18,
    fontWeight: "900",
    color: "#FFF",
  },
  placeOrderBtn: {
    marginTop: 10,
    backgroundColor: KWALITY_COLORS.champagne,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: "center",
  },
  placeOrderText: {
    color: KWALITY_COLORS.ink,
    fontSize: 14,
    fontWeight: "900",
  },
  trackHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  trackNumber: {
    fontSize: 18,
    fontWeight: "900",
    color: KWALITY_COLORS.ink,
  },
  trackMeta: {
    fontSize: 12,
    color: KWALITY_COLORS.muted,
  },
  statusPill: {
    backgroundColor: "#DCFCE7",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#166534",
  },
  stepsList: {
    marginTop: 8,
    gap: 10,
  },
  liveMetaBox: {
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 12,
    padding: 10,
    gap: 4,
    marginTop: 6,
    marginBottom: 4,
  },
  liveMetaText: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  liveDriverText: {
    fontSize: 12,
    fontWeight: "800",
    color: KWALITY_COLORS.red,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  stepCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  stepCircleDone: {
    backgroundColor: "#15803D",
    borderColor: "#15803D",
  },
  stepLabel: {
    fontSize: 13,
    color: KWALITY_COLORS.muted,
    fontWeight: "600",
  },
  stepLabelDone: {
    color: KWALITY_COLORS.ink,
    fontWeight: "800",
  },
  orderItemsBox: {
    marginTop: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: KWALITY_COLORS.cream,
    gap: 6,
  },
  itemsTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
    marginBottom: 4,
  },
  trackedItemRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  trackedItemName: {
    fontSize: 12,
    color: KWALITY_COLORS.ink,
  },
  trackedItemPrice: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.muted,
  },
  trackedTotalRow: {
    marginTop: 6,
    paddingTop: 6,
    borderTopWidth: 1,
    borderTopColor: KWALITY_COLORS.cream,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  trackedTotalLabel: {
    fontSize: 14,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  trackedTotalVal: {
    fontSize: 15,
    fontWeight: "900",
    color: KWALITY_COLORS.red,
  },
  suggestionRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  suggestionText: {
    flex: 1,
    fontSize: 12,
    color: KWALITY_COLORS.ink,
  },
  distanceWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    paddingTop: 2,
  },
  distanceBadge: {
    fontSize: 11,
    fontWeight: "800",
  },
  switchBranchLink: {
    fontSize: 11,
    fontWeight: "800",
    color: KWALITY_COLORS.red,
    textDecorationLine: "underline",
  },
  pendingActionsRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 10,
  },
  resumeStripeBtn: {
    backgroundColor: KWALITY_COLORS.red,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: "center",
  },
  resumeStripeText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "800",
  },
  scheduleBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    borderRadius: 10,
    paddingHorizontal: 10,
    paddingVertical: 8,
    marginTop: 4,
    borderWidth: 1,
  },
  scheduleBannerOpen: {
    backgroundColor: "#F0FDF4",
    borderColor: "#BBF7D0",
  },
  scheduleBannerClosed: {
    backgroundColor: "#FFF7ED",
    borderColor: "#FED7AA",
  },
  scheduleBannerText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    lineHeight: 15,
  },
  slotChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
  },
  slotChipActive: {
    backgroundColor: KWALITY_COLORS.red,
    borderColor: KWALITY_COLORS.red,
  },
  slotChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  slotChipTextActive: {
    color: "#FFFFFF",
  },
  promoHint: {
    fontSize: 11,
    color: KWALITY_COLORS.muted,
    lineHeight: 15,
  },
  fieldGroup: {
    gap: 4,
  },
  fieldLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  inputInvalid: {
    borderColor: KWALITY_COLORS.red,
    backgroundColor: "#FEF2F2",
  },
  fieldErrorText: {
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.red,
  },
  errorSummaryBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
  },
  twoColRow: {
    flexDirection: "row",
    gap: 8,
  },
  zoneActionRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    alignItems: "center",
  },
  zoneCheckBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: KWALITY_COLORS.burgundyDark,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  zoneCheckBtnText: {
    color: KWALITY_COLORS.champagne,
    fontSize: 11,
    fontWeight: "800",
  },
  mapToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  mapToggleBtnText: {
    color: KWALITY_COLORS.red,
    fontSize: 11,
    fontWeight: "800",
  },
  outOfZoneBox: {
    backgroundColor: "#FEF2F2",
    borderWidth: 1,
    borderColor: "#FECACA",
    borderRadius: 12,
    padding: 11,
    gap: 8,
  },
  outOfZoneText: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.red,
    lineHeight: 17,
  },
  outOfZoneActions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  recoveryBtn: {
    backgroundColor: KWALITY_COLORS.red,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  recoveryBtnText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "800",
  },
  recoveryBtnOutline: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: KWALITY_COLORS.red,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  recoveryBtnOutlineText: {
    color: KWALITY_COLORS.red,
    fontSize: 11,
    fontWeight: "800",
  },
  customTipInput: {
    backgroundColor: "rgba(255,255,255,0.12)",
    borderWidth: 1,
    borderColor: "rgba(234,209,150,0.45)",
    borderRadius: 10,
    paddingHorizontal: 11,
    paddingVertical: 8,
    fontSize: 12,
    color: "#FFFFFF",
  },
  stripeNote: {
    fontSize: 10,
    color: "rgba(255,255,255,0.7)",
    textAlign: "center",
    marginTop: 4,
  },
  summaryErrorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    backgroundColor: "rgba(220,38,38,0.28)",
    borderWidth: 1,
    borderColor: "rgba(252,165,165,0.65)",
    borderRadius: 12,
    paddingHorizontal: 11,
    paddingVertical: 9,
    marginTop: 6,
  },
  summaryErrorText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
    color: "#FFFFFF",
    lineHeight: 16,
  },
  cancelPendingBtn: {
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    justifyContent: "center",
  },
  cancelPendingText: {
    color: KWALITY_COLORS.ink,
    fontSize: 12,
    fontWeight: "800",
  },
  helpSection: {
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: KWALITY_COLORS.cream,
    gap: 8,
  },
  helpToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  helpToggleText: {
    flex: 1,
    fontSize: 12,
    fontWeight: "800",
    color: KWALITY_COLORS.red,
  },
  helpForm: {
    gap: 8,
    marginTop: 4,
  },
});
