import React, { useCallback, useEffect, useState } from "react";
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
import {
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import {
  kwalityOrderTopic,
  subscribeKwalityRealtime,
  type Order,
} from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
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

export function OrderScreen() {
  const route = useRoute<RouteProp<MainTabParamList, "Order">>();
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();
  const {
    apiBaseUrl,
    branches,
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

  // Checkout state
  const [couponInput, setCouponInput] = useState("");
  const [appliedCode, setAppliedCode] = useState<string | null>(null);
  const [tipPct, setTipPct] = useState<0 | 10 | 15 | 20>(15);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerEmail, setCustomerEmail] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [deliveryLat, setDeliveryLat] = useState<number | null>(null);
  const [deliveryLng, setDeliveryLng] = useState<number | null>(null);
  const [addrSuggestions, setAddrSuggestions] = useState<
    Array<{ placeId: string; text: string }>
  >([]);
  const [branchDistances, setBranchDistances] = useState<
    Array<{
      branchId: "california-ave" | "panama-ln";
      shortName: string;
      distanceMiles: number;
      withinRadius: boolean;
    }>
  >([]);
  const [recommendedBranchId, setRecommendedBranchId] = useState<
    "california-ave" | "panama-ln" | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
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

  useEffect(() => {
    if (route.params?.initialMode) {
      setMode(route.params.initialMode);
    }
  }, [route.params?.initialMode]);

  const activeBranch =
    branches.find((b) => b.id === branchId) ?? branches[0];

  const matchedCoupon = appliedCode
    ? coupons.find(
        (c) =>
          c.active &&
          c.code.toLowerCase() === appliedCode.toLowerCase() &&
          (c.branchId === "ALL" || c.branchId === branchId) &&
          subtotal >= c.minOrder
      )
    : undefined;

  const discount = matchedCoupon
    ? matchedCoupon.discountType === "PERCENT"
      ? Number((subtotal * (matchedCoupon.value / 100)).toFixed(2))
      : matchedCoupon.value
    : 0;

  const deliveryFee =
    orderType === "DELIVERY" && items.length > 0 ? activeBranch.deliveryFee : 0;
  const taxable = Math.max(0, subtotal - discount);
  const tax = Number((taxable * 0.0825).toFixed(2));
  const tip = items.length > 0 ? Number((taxable * (tipPct / 100)).toFixed(2)) : 0;
  const total = Number((taxable + tax + deliveryFee + tip).toFixed(2));

  const openStripeUrl = useCallback(async (url: string): Promise<boolean> => {
    try {
      if (Platform.OS === "web" && typeof window !== "undefined") {
        window.location.href = url;
        return true;
      }
      await Linking.openURL(url);
      return true;
    } catch {
      return false;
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
                setAppliedCode(null);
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

  const handleSelectSuggestion = async (s: { placeId: string; text: string }) => {
    setDeliveryAddress(s.text);
    setAddrSuggestions([]);
    try {
      const res = await fetch(
        `${apiBaseUrl}/api/maps/geocode?placeId=${encodeURIComponent(s.placeId)}`
      );
      if (!res.ok) return;
      const geo = await res.json();
      if (typeof geo.lat === "number" && typeof geo.lng === "number") {
        setDeliveryLat(geo.lat);
        setDeliveryLng(geo.lng);
        if (geo.formattedAddress) setDeliveryAddress(geo.formattedAddress);
      }
      if (Array.isArray(geo.branches)) setBranchDistances(geo.branches);
      if (geo.recommendedBranchId) setRecommendedBranchId(geo.recommendedBranchId);
    } catch {
      // ignore geocode failure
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

  const handlePlaceOrder = async () => {
    if (items.length === 0 || submitting) return;
    if (activeBranch?.isOrderingPaused) {
      setCheckoutError(
        `${activeBranch.shortName} has temporarily paused online ordering.`
      );
      return;
    }
    if (!customerName.trim() || !customerPhone.trim()) {
      setCheckoutError("Please enter your name and phone number.");
      return;
    }
    if (orderType === "DELIVERY" && !deliveryAddress.trim()) {
      setCheckoutError("Please enter your Bakersfield delivery address.");
      return;
    }

    setCheckoutError(null);
    setSubmitting(true);

    const payload = {
      branchId,
      orderType,
      customerName: customerName.trim(),
      customerPhone: customerPhone.trim(),
      customerEmail: customerEmail.trim() || "guest@example.com",
      deliveryAddress: orderType === "DELIVERY" ? deliveryAddress.trim() : "",
      ...(orderType === "DELIVERY" && deliveryLat !== null && deliveryLng !== null
        ? { deliveryLat, deliveryLng }
        : {}),
      scheduledTime: "ASAP (30–40 mins)",
      couponCode: matchedCoupon?.code,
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
          data.error || `Unable to start Stripe checkout (${res.status}). Please retry.`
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

      const opened = await openStripeUrl(data.url);
      setMode("TRACK");
      if (!opened) {
        setTrackError(
          "Could not open Stripe Checkout automatically. Tap 'Complete Payment in Stripe' below."
        );
      }
    } catch {
      setCheckoutError(
        `Cannot reach payment server (${apiBaseUrl}). Your bag is saved—please check your connection and try again.`
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <KwalityHeader title="Order" />

      {/* Segmented Switcher */}
      <View style={styles.modeBar}>
        <TouchableOpacity
          onPress={() => setMode("CART")}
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
                Explore our 66 Indian curries, chaats, dosas, and artisanal ice
                creams.
              </Text>
              <TouchableOpacity
                onPress={() => navigation.navigate("Menu")}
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
                <View style={styles.couponRow}>
                  <TextInput
                    value={couponInput}
                    onChangeText={setCouponInput}
                    placeholder="Enter code (e.g. KWALITY10)"
                    autoCapitalize="characters"
                    placeholderTextColor={KWALITY_COLORS.muted}
                    style={styles.inputInline}
                  />
                  <TouchableOpacity
                    onPress={() => setAppliedCode(couponInput.trim())}
                    style={styles.applyBtn}
                  >
                    <Text style={styles.applyBtnText}>Apply</Text>
                  </TouchableOpacity>
                </View>
                {matchedCoupon ? (
                  <Text style={styles.couponApplied}>
                    ✓ {matchedCoupon.code} applied (-${discount.toFixed(2)})
                  </Text>
                ) : null}
              </View>

              {/* Guest Details */}
              <View style={styles.card}>
                <Text style={styles.cardTitle}>Contact &amp; Delivery Info</Text>
                <TextInput
                  value={customerName}
                  onChangeText={setCustomerName}
                  placeholder="Full Name *"
                  placeholderTextColor={KWALITY_COLORS.muted}
                  style={styles.input}
                />
                <TextInput
                  value={customerPhone}
                  onChangeText={setCustomerPhone}
                  placeholder="Phone Number *"
                  keyboardType="phone-pad"
                  placeholderTextColor={KWALITY_COLORS.muted}
                  style={styles.input}
                />
                <TextInput
                  value={customerEmail}
                  onChangeText={setCustomerEmail}
                  placeholder="Email (optional for receipt)"
                  keyboardType="email-address"
                  autoCapitalize="none"
                  placeholderTextColor={KWALITY_COLORS.muted}
                  style={styles.input}
                />
                {orderType === "DELIVERY" ? (
                  <View style={{ gap: 6 }}>
                    <TextInput
                      value={deliveryAddress}
                      onChangeText={(val) => {
                        setDeliveryAddress(val);
                        setDeliveryLat(null);
                        setDeliveryLng(null);
                        setBranchDistances([]);
                      }}
                      placeholder="Bakersfield Delivery Street Address *"
                      placeholderTextColor={KWALITY_COLORS.muted}
                      style={styles.input}
                    />
                    {addrSuggestions.map((s) => (
                      <TouchableOpacity
                        key={s.placeId}
                        onPress={() => void handleSelectSuggestion(s)}
                        style={styles.suggestionRow}
                      >
                        <Ionicons name="location-outline" size={14} color={KWALITY_COLORS.red} />
                        <Text style={styles.suggestionText} numberOfLines={1}>
                          {s.text}
                        </Text>
                      </TouchableOpacity>
                    ))}
                    {branchDistances.length > 0 ? (
                      <View style={styles.distanceWrap}>
                        {branchDistances.map((bd) => (
                          <Text
                            key={bd.branchId}
                            style={[
                              styles.distanceBadge,
                              { color: bd.withinRadius ? "#15803D" : KWALITY_COLORS.red },
                            ]}
                          >
                            {bd.shortName}: {bd.distanceMiles.toFixed(1)} mi
                            {bd.withinRadius ? " ✓" : " (far)"}
                          </Text>
                        ))}
                        {recommendedBranchId && recommendedBranchId !== branchId ? (
                          <TouchableOpacity onPress={() => setBranchId(recommendedBranchId)}>
                            <Text style={styles.switchBranchLink}>
                              Use closer store →
                            </Text>
                          </TouchableOpacity>
                        ) : null}
                      </View>
                    ) : null}
                  </View>
                ) : null}
                {checkoutError ? (
                  <Text style={styles.errorText}>{checkoutError}</Text>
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
                    {([0, 10, 15, 20] as const).map((pct) => (
                      <TouchableOpacity
                        key={pct}
                        onPress={() => setTipPct(pct)}
                        style={{
                          flex: 1,
                          paddingVertical: 6,
                          borderRadius: 8,
                          alignItems: "center",
                          backgroundColor:
                            tipPct === pct
                              ? KWALITY_COLORS.champagne
                              : "rgba(255,255,255,0.12)",
                        }}
                      >
                        <Text
                          style={{
                            fontSize: 11,
                            fontWeight: "800",
                            color: tipPct === pct ? KWALITY_COLORS.ink : "#FFF",
                          }}
                        >
                          {pct === 0 ? "None" : `${pct}%`}
                        </Text>
                      </TouchableOpacity>
                    ))}
                  </View>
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

                <TouchableOpacity
                  onPress={handlePlaceOrder}
                  disabled={submitting}
                  style={styles.placeOrderBtn}
                >
                  {submitting ? (
                    <ActivityIndicator color={KWALITY_COLORS.ink} />
                  ) : (
                    <Text style={styles.placeOrderText}>
                      Pay via Stripe · ${total.toFixed(2)}
                    </Text>
                  )}
                </TouchableOpacity>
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
                            }
                          });
                        }}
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
                      style={[styles.applyBtn, { paddingVertical: 10 }]}
                    >
                      <Text style={styles.applyBtnText}>
                        Verify Payment
                      </Text>
                    </TouchableOpacity>
                  </View>
                ) : null}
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
});
