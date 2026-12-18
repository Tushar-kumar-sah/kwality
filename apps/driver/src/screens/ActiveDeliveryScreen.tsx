import React from "react";
import {
  Alert,
  Image,
  Linking,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import MapView, { Marker, Polyline } from "react-native-maps";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { DriverHeader } from "../components/DriverHeader";
import {
  type DriverScopedOrder,
  useDriverApp,
} from "../context/DriverAppContext";
import {
  DELIVERY_STEPS,
  DRIVER_COLORS,
  getDriverOrderMeta,
} from "../theme/driverTheme";
import type { DriverTabParamList } from "../types/navigation";

function getStepIndex(status: string): number {
  const idx = DELIVERY_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

function openNavigationPicker(opts: {
  label: string;
  address: string;
  lat?: number;
  lng?: number;
}) {
  const hasCoords =
    typeof opts.lat === "number" &&
    typeof opts.lng === "number" &&
    Number.isFinite(opts.lat) &&
    Number.isFinite(opts.lng);
  const query = hasCoords
    ? `${opts.lat},${opts.lng}`
    : encodeURIComponent(opts.address);

  const googleUrl = `https://www.google.com/maps/dir/?api=1&destination=${query}`;
  const appleUrl = `http://maps.apple.com/?daddr=${query}&dirflg=d`;
  const wazeUrl = `https://waze.com/ul?${
    hasCoords ? `ll=${opts.lat},${opts.lng}` : `q=${encodeURIComponent(opts.address)}`
  }&navigate=yes`;

  if (Platform.OS === "ios") {
    Alert.alert(`Navigate to ${opts.label}`, opts.address, [
      { text: "Apple Maps", onPress: () => void Linking.openURL(appleUrl) },
      { text: "Google Maps", onPress: () => void Linking.openURL(googleUrl) },
      { text: "Waze", onPress: () => void Linking.openURL(wazeUrl) },
      { text: "Cancel", style: "cancel" },
    ]);
    return;
  }

  Alert.alert(`Navigate to ${opts.label}`, opts.address, [
    { text: "Google Maps", onPress: () => void Linking.openURL(googleUrl) },
    { text: "Waze", onPress: () => void Linking.openURL(wazeUrl) },
    { text: "Cancel", style: "cancel" },
  ]);
}

function callNumber(phone: string) {
  const cleaned = phone.replace(/[^\d+]/g, "");
  if (!cleaned) return;
  void Linking.openURL(`tel:${cleaned}`);
}

export function ActiveDeliveryScreen() {
  const {
    state,
    driver,
    driverCoords,
    syncing,
    mutating,
    refreshState,
    mutate,
  } = useDriverApp();
  const navigation =
    useNavigation<BottomTabNavigationProp<DriverTabParamList>>();

  const assigned = state?.assignedOrders ?? [];
  const openCount = state?.openQueueOrders.length ?? 0;
  const branches = state?.branches ?? [];

  const getNextTransition = (
    status: string
  ): { next: "PICKED_UP" | "OUT_FOR_DELIVERY" | "DELIVERED"; label: string } => {
    if (status === "DRIVER_ASSIGNED" || status === "READY" || status === "PREPARING" || status === "ACCEPTED" || status === "PAID") {
      return { next: "PICKED_UP", label: "Confirm Food Picked Up" };
    }
    if (status === "PICKED_UP") {
      return { next: "OUT_FOR_DELIVERY", label: "Start Out for Delivery" };
    }
    return { next: "DELIVERED", label: "Complete Delivery" };
  };

  const completeWithPhoto = async (ord: DriverScopedOrder) => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (perm.status !== "granted") {
        Alert.alert(
          "Camera Permission Needed",
          "Enable camera access to capture drop-off proof, or complete without photo."
        );
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: ["images"],
        quality: 0.45,
        base64: true,
      });
      if (result.canceled || !result.assets?.[0]?.base64) return;
      const asset = result.assets[0];
      await mutate({
        action: "ADVANCE_DELIVERY",
        orderId: ord.id,
        status: "DELIVERED",
        deliveryPhotoBase64: asset.base64,
        deliveryPhotoMimeType: asset.mimeType || "image/jpeg",
      });
    } catch {
      Alert.alert("Camera Error", "Could not open camera on this device.");
    }
  };

  const handleAdvance = (ord: DriverScopedOrder) => {
    const { next } = getNextTransition(ord.status);
    if (next === "DELIVERED") {
      Alert.alert(
        "Complete Delivery",
        `Confirm order #${ord.orderNumber} was handed off to ${ord.customerName}.`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Take Drop-off Photo",
            onPress: () => void completeWithPhoto(ord),
          },
          {
            text: "Mark Delivered",
            onPress: () =>
              void mutate({
                action: "ADVANCE_DELIVERY",
                orderId: ord.id,
                status: "DELIVERED",
              }),
          },
        ]
      );
      return;
    }

    void mutate({
      action: "ADVANCE_DELIVERY",
      orderId: ord.id,
      status: next,
    });
  };

  return (
    <View style={styles.root}>
      <DriverHeader title="Active Run" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={() => void refreshState(false)}
            tintColor={DRIVER_COLORS.red}
          />
        }
      >
        {assigned.length === 0 ? (
          <View style={styles.idleCard}>
            <Image
              source={require("../../assets/images/kwality-rider.png")}
              style={styles.riderArtwork}
              resizeMode="contain"
            />
            <Text style={styles.idleTitle}>
              {driver?.status === "OFFLINE"
                ? "You Are Currently Offline"
                : "Ready for Next Delivery"}
            </Text>
            <Text style={styles.idleSub}>
              {driver?.status === "OFFLINE"
                ? "Tap ONLINE at the top right when you are ready to accept Bakersfield deliveries."
                : `${openCount} unassigned delivery order${openCount === 1 ? "" : "s"} waiting in the Open Queue.`}
            </Text>

            {driver?.status === "OFFLINE" ? (
              <TouchableOpacity
                disabled={mutating}
                onPress={() =>
                  void mutate({
                    action: "TOGGLE_AVAILABILITY",
                    status: "AVAILABLE",
                  })
                }
                style={styles.primaryBtn}
              >
                <Ionicons name="radio-button-on" size={16} color={DRIVER_COLORS.white} />
                <Text style={styles.primaryBtnText}>Go Online Now</Text>
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={() => navigation.navigate("Queue")}
                style={styles.primaryBtn}
              >
                <Ionicons name="list" size={16} color={DRIVER_COLORS.white} />
                <Text style={styles.primaryBtnText}>
                  Open Delivery Queue ({openCount})
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ) : (
          assigned.map((ord) => {
            const branch = branches.find((b) => b.id === ord.branchId);
            const stepIdx = getStepIndex(ord.status);
            const meta = getDriverOrderMeta(ord.status);
            const nextStep = getNextTransition(ord.status);
            const pickupAddress = branch
              ? `${branch.address}, ${branch.cityStateZip}`
              : "5625 California Ave, Bakersfield, CA";
            const dropoffAddress =
              ord.deliveryAddress || "Bakersfield, CA";

            return (
              <View key={ord.id} style={styles.runContainer}>
                {/* Order Summary Banner */}
                <View style={styles.runHeaderCard}>
                  <View style={styles.rowBetween}>
                    <View>
                      <Text style={styles.orderNum}>Order #{ord.orderNumber}</Text>
                      <Text style={styles.orderTime}>
                        Scheduled: {ord.scheduledTime} • ${ord.total.toFixed(2)}
                      </Text>
                    </View>
                    <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                      <Text style={[styles.badgeText, { color: meta.text }]}>
                        {meta.label}
                      </Text>
                    </View>
                  </View>

                  {/* 4-Step Delivery Progress Bar */}
                  <View style={styles.stepperRow}>
                    {DELIVERY_STEPS.map((st, idx) => {
                      const done = idx <= stepIdx;
                      return (
                        <View key={st.key} style={styles.stepItem}>
                          <View
                            style={[
                              styles.stepBar,
                              done ? styles.stepBarDone : styles.stepBarTodo,
                            ]}
                          />
                          <Text
                            style={[
                              styles.stepLabel,
                              done && styles.stepLabelDone,
                            ]}
                          >
                            {st.label}
                          </Text>
                        </View>
                      );
                    })}
                  </View>
                </View>

                {/* Embedded Live Pickup → Drop-off Map */}
                {Platform.OS !== "web" && branch ? (
                  <View style={styles.mapCard}>
                    <MapView
                      style={styles.mapView}
                      initialRegion={{
                        latitude:
                          ord.deliveryLat !== undefined
                            ? (branch.lat + ord.deliveryLat) / 2
                            : branch.lat,
                        longitude:
                          ord.deliveryLng !== undefined
                            ? (branch.lng + ord.deliveryLng) / 2
                            : branch.lng,
                        latitudeDelta: 0.08,
                        longitudeDelta: 0.08,
                      }}
                    >
                      <Marker
                        coordinate={{ latitude: branch.lat, longitude: branch.lng }}
                        title={`Pickup: ${branch.shortName}`}
                        description={branch.address}
                        pinColor="#A81820"
                      />
                      {typeof ord.deliveryLat === "number" &&
                      typeof ord.deliveryLng === "number" ? (
                        <Marker
                          coordinate={{
                            latitude: ord.deliveryLat,
                            longitude: ord.deliveryLng,
                          }}
                          title={`Drop-off: ${ord.customerName}`}
                          description={dropoffAddress}
                          pinColor="#15803D"
                        />
                      ) : null}
                      {driverCoords ? (
                        <Marker
                          coordinate={{
                            latitude: driverCoords.lat,
                            longitude: driverCoords.lng,
                          }}
                          title="Your Live Location"
                          pinColor="#2563EB"
                        />
                      ) : null}
                      {typeof ord.deliveryLat === "number" &&
                      typeof ord.deliveryLng === "number" ? (
                        <Polyline
                          coordinates={[
                            ...(driverCoords
                              ? [{ latitude: driverCoords.lat, longitude: driverCoords.lng }]
                              : []),
                            { latitude: branch.lat, longitude: branch.lng },
                            { latitude: ord.deliveryLat, longitude: ord.deliveryLng },
                          ]}
                          strokeColor="#A81820"
                          strokeWidth={3}
                        />
                      ) : null}
                    </MapView>
                  </View>
                ) : null}

                {/* Pickup Branch Card */}
                <View style={styles.locationCard}>
                  <View style={styles.locTagRow}>
                    <Ionicons
                      name="storefront"
                      size={14}
                      color={DRIVER_COLORS.red}
                    />
                    <Text style={styles.locTag}>PICKUP KITCHEN</Text>
                  </View>
                  <Text style={styles.locTitle}>
                    {branch?.name || "Kwality Bakersfield"}
                  </Text>
                  <Text style={styles.locSub}>{pickupAddress}</Text>
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      onPress={() =>
                        openNavigationPicker({
                          label: branch?.shortName || "Kwality Kitchen",
                          address: pickupAddress,
                          lat: branch?.lat,
                          lng: branch?.lng,
                        })
                      }
                      style={styles.outlineBtn}
                    >
                      <Ionicons
                        name="navigate-outline"
                        size={14}
                        color={DRIVER_COLORS.red}
                      />
                      <Text style={styles.outlineBtnText}>Navigate Store</Text>
                    </TouchableOpacity>
                    {branch?.phone ? (
                      <TouchableOpacity
                        onPress={() => callNumber(branch.phone)}
                        style={styles.outlineBtn}
                      >
                        <Ionicons
                          name="call-outline"
                          size={14}
                          color={DRIVER_COLORS.ink}
                        />
                        <Text
                          style={[
                            styles.outlineBtnText,
                            { color: DRIVER_COLORS.ink },
                          ]}
                        >
                          Call Kitchen
                        </Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>

                {/* Customer Dropoff Card */}
                <View style={styles.locationCard}>
                  <View style={styles.locTagRow}>
                    <Ionicons
                      name="location"
                      size={14}
                      color={DRIVER_COLORS.emerald}
                    />
                    <Text
                      style={[styles.locTag, { color: DRIVER_COLORS.emerald }]}
                    >
                      CUSTOMER DROP-OFF
                    </Text>
                  </View>
                  <Text style={styles.locTitle}>{ord.customerName}</Text>
                  <Text style={styles.locSub}>{dropoffAddress}</Text>
                  {ord.deliveryInstructions ? (
                    <View style={styles.noteBox}>
                      <Text style={styles.noteText}>
                        Drop-off Info: {ord.deliveryInstructions}
                      </Text>
                    </View>
                  ) : null}
                  {ord.notes ? (
                    <View style={styles.noteBox}>
                      <Text style={styles.noteText}>Note: {ord.notes}</Text>
                    </View>
                  ) : null}
                  <View style={styles.actionRow}>
                    <TouchableOpacity
                      onPress={() =>
                        openNavigationPicker({
                          label: ord.customerName,
                          address: dropoffAddress,
                          lat: ord.deliveryLat,
                          lng: ord.deliveryLng,
                        })
                      }
                      style={styles.outlineBtn}
                    >
                      <Ionicons
                        name="navigate-outline"
                        size={14}
                        color={DRIVER_COLORS.red}
                      />
                      <Text style={styles.outlineBtnText}>
                        Navigate Customer
                      </Text>
                    </TouchableOpacity>
                    <TouchableOpacity
                      onPress={() => callNumber(ord.customerPhone)}
                      style={styles.outlineBtn}
                    >
                      <Ionicons
                        name="call-outline"
                        size={14}
                        color={DRIVER_COLORS.ink}
                      />
                      <Text
                        style={[
                          styles.outlineBtnText,
                          { color: DRIVER_COLORS.ink },
                        ]}
                      >
                        Call Customer
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>

                {/* Bag Verification Checklist */}
                <View style={styles.locationCard}>
                  <Text style={styles.locTag}>
                    BAG CHECKLIST ({ord.items.length} ITEMS)
                  </Text>
                  <View style={styles.itemsList}>
                    {ord.items.map((it, idx) => (
                      <View key={`${it.menuItemId}-${idx}`} style={styles.itemRow}>
                        <Ionicons
                          name="checkmark-circle-outline"
                          size={16}
                          color={DRIVER_COLORS.emerald}
                        />
                        <View style={{ flex: 1 }}>
                          <Text style={styles.itemName}>
                            {it.quantity}x {it.name}
                          </Text>
                          {it.variation || it.spiceLevel || it.specialInstructions ? (
                            <Text style={styles.itemExtra}>
                              {[
                                it.variation,
                                it.spiceLevel,
                                it.specialInstructions,
                              ]
                                .filter(Boolean)
                                .join(" • ")}
                            </Text>
                          ) : null}
                        </View>
                      </View>
                    ))}
                  </View>
                </View>

                {/* Primary Thumb CTA */}
                <TouchableOpacity
                  disabled={mutating}
                  onPress={() => handleAdvance(ord)}
                  activeOpacity={0.85}
                  style={styles.advanceCta}
                >
                  <Ionicons
                    name={
                      nextStep.next === "DELIVERED"
                        ? "checkmark-done-circle"
                        : "arrow-forward-circle"
                    }
                    size={20}
                    color={DRIVER_COLORS.white}
                  />
                  <Text style={styles.advanceCtaText}>{nextStep.label}</Text>
                </TouchableOpacity>
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: DRIVER_COLORS.ivory,
  },
  scroll: {
    padding: 16,
    paddingBottom: 28,
    gap: 14,
  },
  idleCard: {
    backgroundColor: DRIVER_COLORS.white,
    borderRadius: 24,
    padding: 24,
    alignItems: "center",
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    gap: 12,
    marginTop: 12,
  },
  riderArtwork: {
    width: 150,
    height: 115,
  },
  idleTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
    textAlign: "center",
  },
  idleSub: {
    fontSize: 13,
    lineHeight: 19,
    color: DRIVER_COLORS.muted,
    textAlign: "center",
  },
  primaryBtn: {
    marginTop: 6,
    backgroundColor: DRIVER_COLORS.red,
    borderRadius: 14,
    paddingHorizontal: 20,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  primaryBtnText: {
    color: DRIVER_COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },
  runContainer: {
    gap: 12,
  },
  runHeaderCard: {
    backgroundColor: DRIVER_COLORS.burgundyDark,
    borderRadius: 20,
    padding: 16,
    gap: 14,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  orderNum: {
    color: DRIVER_COLORS.white,
    fontSize: 19,
    fontWeight: "800",
  },
  orderTime: {
    color: "rgba(250, 246, 240, 0.78)",
    fontSize: 12,
    marginTop: 2,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "800",
  },
  stepperRow: {
    flexDirection: "row",
    gap: 6,
  },
  stepItem: {
    flex: 1,
    gap: 5,
  },
  stepBar: {
    height: 5,
    borderRadius: 3,
  },
  stepBarDone: {
    backgroundColor: DRIVER_COLORS.champagne,
  },
  stepBarTodo: {
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  stepLabel: {
    color: "rgba(250, 246, 240, 0.55)",
    fontSize: 10,
    fontWeight: "700",
    textAlign: "center",
  },
  stepLabelDone: {
    color: DRIVER_COLORS.champagne,
  },
  mapCard: {
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    height: 190,
    backgroundColor: DRIVER_COLORS.cream,
  },
  mapView: {
    flex: 1,
  },
  locationCard: {
    backgroundColor: DRIVER_COLORS.white,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    gap: 6,
  },
  locTagRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  locTag: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: DRIVER_COLORS.red,
  },
  locTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
  },
  locSub: {
    fontSize: 13,
    color: DRIVER_COLORS.muted,
    lineHeight: 18,
  },
  noteBox: {
    backgroundColor: DRIVER_COLORS.amberBg,
    borderRadius: 10,
    padding: 9,
  },
  noteText: {
    fontSize: 12,
    fontWeight: "700",
    color: DRIVER_COLORS.amber,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 4,
  },
  outlineBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 12,
    paddingVertical: 10,
    backgroundColor: DRIVER_COLORS.ivory,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
  },
  outlineBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: DRIVER_COLORS.red,
  },
  itemsList: {
    gap: 8,
    marginTop: 4,
  },
  itemRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  itemName: {
    fontSize: 13,
    fontWeight: "700",
    color: DRIVER_COLORS.ink,
  },
  itemExtra: {
    fontSize: 11,
    color: DRIVER_COLORS.muted,
  },
  advanceCta: {
    backgroundColor: DRIVER_COLORS.emerald,
    borderRadius: 16,
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  advanceCtaText: {
    color: DRIVER_COLORS.white,
    fontSize: 16,
    fontWeight: "800",
  },
});
