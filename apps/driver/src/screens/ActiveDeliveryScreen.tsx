import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Image,
  Linking,
  Modal,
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
  InAppNavigationModal,
  type NavLegMode,
} from "../components/InAppNavigationModal";
import {
  type DriverScopedOrder,
  useDriverApp,
} from "../context/DriverAppContext";
import {
  DELIVERY_STEPS,
  DRIVER_COLORS,
  getDriverOrderMeta,
} from "../theme/driverTheme";
import {
  type DrivingRouteResult,
  fetchDrivingRoute,
} from "../utils/driverRoute";
import type { DriverTabParamList } from "../types/navigation";

function getStepIndex(status: string): number {
  const idx = DELIVERY_STEPS.findIndex((s) => s.key === status);
  return idx >= 0 ? idx : 0;
}

function callNumber(phone: string) {
  const cleaned = phone.replace(/[^\d+]/g, "");
  if (!cleaned) return;
  void Linking.openURL(`tel:${cleaned}`);
}

function isAfterPickup(status: string): boolean {
  return status === "PICKED_UP" || status === "OUT_FOR_DELIVERY";
}

function DeliveryRouteMap({
  order,
  branch,
  driverCoords,
  onOpenFullNav,
}: {
  order: DriverScopedOrder;
  branch: { lat: number; lng: number; shortName: string; address: string };
  driverCoords: { lat: number; lng: number; heading?: number } | null;
  onOpenFullNav: (mode: NavLegMode) => void;
}) {
  const mapRef = useRef<MapView | null>(null);
  const pickedUp = isAfterPickup(order.status);
  const hasDrop =
    typeof order.deliveryLat === "number" &&
    typeof order.deliveryLng === "number";

  const [route, setRoute] = useState<DrivingRouteResult | null>(null);

  const originLat = driverCoords?.lat ?? branch.lat;
  const originLng = driverCoords?.lng ?? branch.lng;
  const destLat = pickedUp && hasDrop ? order.deliveryLat! : branch.lat;
  const destLng = pickedUp && hasDrop ? order.deliveryLng! : branch.lng;

  useEffect(() => {
    let active = true;
    const shouldFetch =
      (pickedUp && hasDrop) || (!pickedUp && Boolean(driverCoords));
    if (!shouldFetch) {
      setRoute(null);
      return;
    }

    fetchDrivingRoute(
      { latitude: originLat, longitude: originLng },
      { latitude: destLat, longitude: destLng },
      pickedUp ? order.customerName : branch.shortName
    ).then((res) => {
      if (!active) return;
      setRoute(res);
      if (mapRef.current && res.coordinates.length >= 2) {
        mapRef.current.fitToCoordinates(res.coordinates, {
          edgePadding: { top: 44, right: 36, bottom: 52, left: 36 },
          animated: true,
        });
      }
    });

    return () => {
      active = false;
    };
  }, [branch.shortName, destLat, destLng, driverCoords, hasDrop, order.customerName, originLat, originLng, pickedUp]);

  const fallbackCoords =
    hasDrop
      ? [
          ...(driverCoords
            ? [{ latitude: driverCoords.lat, longitude: driverCoords.lng }]
            : []),
          { latitude: branch.lat, longitude: branch.lng },
          { latitude: order.deliveryLat!, longitude: order.deliveryLng! },
        ]
      : [];

  return (
    <View style={[styles.mapCard, pickedUp && styles.mapCardLarge]}>
      <MapView
        ref={mapRef}
        style={styles.mapView}
        initialRegion={{
          latitude: pickedUp && hasDrop ? (originLat + destLat) / 2 : branch.lat,
          longitude: pickedUp && hasDrop ? (originLng + destLng) / 2 : branch.lng,
          latitudeDelta: pickedUp ? 0.055 : 0.075,
          longitudeDelta: pickedUp ? 0.055 : 0.075,
        }}
      >
        <Marker
          coordinate={{ latitude: branch.lat, longitude: branch.lng }}
          title={`Pickup: ${branch.shortName}`}
          description={branch.address}
          pinColor="#A81820"
        />
        {hasDrop ? (
          <Marker
            coordinate={{
              latitude: order.deliveryLat!,
              longitude: order.deliveryLng!,
            }}
            title={`Drop-off: ${order.customerName}`}
            description={order.deliveryAddress || "Customer drop-off"}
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
        {(route?.coordinates.length ?? 0) >= 2 ? (
          <Polyline
            coordinates={route!.coordinates}
            strokeColor={pickedUp ? "#15803D" : "#A81820"}
            strokeWidth={4}
          />
        ) : fallbackCoords.length >= 2 ? (
          <Polyline
            coordinates={fallbackCoords}
            strokeColor={pickedUp ? "#15803D" : "#A81820"}
            strokeWidth={3}
          />
        ) : null}
      </MapView>

      <View style={styles.mapOverlayBadge}>
        <Ionicons
          name={pickedUp ? "navigate" : "storefront"}
          size={12}
          color={DRIVER_COLORS.white}
        />
        <Text style={styles.mapOverlayText}>
          {pickedUp
            ? route
              ? `Drop Route • ${route.distanceMiles} mi • ${route.durationMinutes} min`
              : "Live Route to Customer Drop-off"
            : `Pickup at ${branch.shortName}`}
        </Text>
      </View>

      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => onOpenFullNav(pickedUp ? "DROPOFF" : "PICKUP")}
        style={[
          styles.fullNavOverlayBtn,
          { backgroundColor: pickedUp ? DRIVER_COLORS.emerald : DRIVER_COLORS.red },
        ]}
      >
        <Ionicons name="navigate" size={14} color={DRIVER_COLORS.white} />
        <Text style={styles.fullNavOverlayText}>
          Start Turn-by-Turn
        </Text>
      </TouchableOpacity>
    </View>
  );
}

export function ActiveDeliveryScreen() {
  const {
    state,
    driver,
    driverCoords,
    isDevPreview,
    syncing,
    mutating,
    refreshState,
    mutate,
    triggerTestBuzzAlert,
  } = useDriverApp();
  const navigation =
    useNavigation<BottomTabNavigationProp<DriverTabParamList>>();

  const [photoProof, setPhotoProof] = useState<{
    order: DriverScopedOrder;
    uri: string;
    base64: string;
    mimeType: string;
  } | null>(null);
  const [activeNav, setActiveNav] = useState<{
    orderId: string;
    mode: NavLegMode;
  } | null>(null);

  const assigned = state?.assignedOrders ?? [];
  const openCount = state?.openQueueOrders.length ?? 0;
  const branches = state?.branches ?? [];
  const navOrder = activeNav
    ? assigned.find((o) => o.id === activeNav.orderId) ?? null
    : null;
  const navBranch = navOrder
    ? branches.find((b) => b.id === navOrder.branchId) ?? null
    : null;

  const getNextTransition = (
    status: string
  ): { next: "PICKED_UP" | "DELIVERED"; label: string } => {
    if (isAfterPickup(status)) {
      return {
        next: "DELIVERED",
        label: "Take Drop-off Photo & Complete Order",
      };
    }
    return { next: "PICKED_UP", label: "Confirm Food Picked Up" };
  };

  const openCameraForProof = async (ord: DriverScopedOrder) => {
    try {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (perm.status !== "granted") {
        Alert.alert(
          "Camera Permission Needed",
          "Allow camera access to take the drop-off picture, or choose a photo from gallery.",
          [
            { text: "Cancel", style: "cancel" },
            {
              text: "Choose from Gallery",
              onPress: () => void openGalleryForProof(ord),
            },
          ]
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
      setPhotoProof({
        order: ord,
        uri: asset.uri,
        base64: asset.base64!,
        mimeType: asset.mimeType || "image/jpeg",
      });
    } catch {
      Alert.alert("Camera Unavailable", "Select a drop-off picture from gallery instead.", [
        { text: "Cancel", style: "cancel" },
        {
          text: "Open Gallery",
          onPress: () => void openGalleryForProof(ord),
        },
      ]);
    }
  };

  const openGalleryForProof = async (ord: DriverScopedOrder) => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (perm.status !== "granted") {
        Alert.alert("Permission Needed", "Allow photo access to attach drop-off proof.");
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.45,
        base64: true,
      });
      if (result.canceled || !result.assets?.[0]?.base64) return;
      const asset = result.assets[0];
      setPhotoProof({
        order: ord,
        uri: asset.uri,
        base64: asset.base64!,
        mimeType: asset.mimeType || "image/jpeg",
      });
    } catch {
      Alert.alert("Photo Error", "Could not open gallery on this device.");
    }
  };

  const submitPhotoCompletion = async () => {
    if (!photoProof) return;
    const ord = photoProof.order;
    const ok = await mutate({
      action: "ADVANCE_DELIVERY",
      orderId: ord.id,
      status: "DELIVERED",
      deliveryPhotoBase64: photoProof.base64,
      deliveryPhotoMimeType: photoProof.mimeType,
    });
    if (ok) {
      setPhotoProof(null);
      Alert.alert(
        "Order Completed!",
        `Drop-off photo saved and Order #${ord.orderNumber} is marked DELIVERED. Owner & customer have been notified.`
      );
    }
  };

  const handleAdvance = async (ord: DriverScopedOrder) => {
    const { next } = getNextTransition(ord.status);
    if (next === "DELIVERED") {
      // Open camera directly so driver takes the drop-off picture and completes the order
      void openCameraForProof(ord);
      return;
    }

    const ok = await mutate({
      action: "ADVANCE_DELIVERY",
      orderId: ord.id,
      status: "PICKED_UP",
    });
    if (ok) {
      // Immediately launch full-screen in-app turn-by-turn route to customer drop-off!
      setActiveNav({ orderId: ord.id, mode: "DROPOFF" });
    }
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

            {isDevPreview ? (
              <TouchableOpacity
                onPress={triggerTestBuzzAlert}
                style={styles.testBuzzBtn}
              >
                <Ionicons name="notifications-outline" size={15} color={DRIVER_COLORS.red} />
                <Text style={styles.testBuzzText}>
                  Test Buzz Alert (Pickup &amp; Drop Popup)
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          assigned.map((ord) => {
            const branch = branches.find((b) => b.id === ord.branchId);
            const stepIdx = getStepIndex(ord.status);
            const meta = getDriverOrderMeta(ord.status);
            const nextStep = getNextTransition(ord.status);
            const pickedUp = isAfterPickup(ord.status);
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

                {/* Embedded Live Route Map (tapping Start Turn-by-Turn opens full-screen guidance inside the app) */}
                {Platform.OS !== "web" && branch ? (
                  <DeliveryRouteMap
                    order={ord}
                    branch={branch}
                    driverCoords={driverCoords}
                    onOpenFullNav={(mode) =>
                      setActiveNav({ orderId: ord.id, mode })
                    }
                  />
                ) : null}

                {/* After pickup, elevate Customer Drop-off Card right under the route map */}
                {pickedUp ? (
                  <View style={[styles.locationCard, styles.dropFocusCard]}>
                    <View style={styles.locTagRow}>
                      <Ionicons
                        name="location"
                        size={15}
                        color={DRIVER_COLORS.emerald}
                      />
                      <Text
                        style={[styles.locTag, { color: DRIVER_COLORS.emerald }]}
                      >
                        NEXT STOP: CUSTOMER DROP-OFF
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
                    <View style={styles.actionRow}>
                      <TouchableOpacity
                        onPress={() =>
                          setActiveNav({ orderId: ord.id, mode: "DROPOFF" })
                        }
                        style={[styles.outlineBtn, styles.inAppNavBtnEmerald]}
                      >
                        <Ionicons
                          name="navigate"
                          size={14}
                          color={DRIVER_COLORS.white}
                        />
                        <Text
                          style={[
                            styles.outlineBtnText,
                            { color: DRIVER_COLORS.white },
                          ]}
                        >
                          Guide Me (In-App)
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
                ) : (
                  <>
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
                            setActiveNav({ orderId: ord.id, mode: "PICKUP" })
                          }
                          style={[styles.outlineBtn, styles.inAppNavBtnRed]}
                        >
                          <Ionicons
                            name="navigate"
                            size={14}
                            color={DRIVER_COLORS.white}
                          />
                          <Text
                            style={[
                              styles.outlineBtnText,
                              { color: DRIVER_COLORS.white },
                            ]}
                          >
                            Guide to Store
                          </Text>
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

                    {/* Customer Dropoff Preview */}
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
                          DROP-OFF PREVIEW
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
                    </View>
                  </>
                )}

                {ord.notes ? (
                  <View style={styles.noteBox}>
                    <Text style={styles.noteText}>Order Note: {ord.notes}</Text>
                  </View>
                ) : null}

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
                  onPress={() => void handleAdvance(ord)}
                  activeOpacity={0.85}
                  style={styles.advanceCta}
                >
                  <Ionicons
                    name={
                      nextStep.next === "DELIVERED"
                        ? "camera"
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

      {/* Proof-of-Delivery Photo Confirmation Modal */}
      <Modal
        visible={Boolean(photoProof)}
        transparent
        animationType="slide"
        onRequestClose={() => setPhotoProof(null)}
      >
        <View style={styles.photoModalOverlay}>
          <View style={styles.photoModalCard}>
            <Text style={styles.photoModalTitle}>
              Confirm Drop-off Photo #{photoProof?.order.orderNumber}
            </Text>
            <Text style={styles.photoModalSub}>
              Verify the picture clearly shows the delivered Kwality bag at the customer&apos;s door.
            </Text>
            {photoProof ? (
              <Image
                source={{ uri: photoProof.uri }}
                style={styles.photoPreview}
                resizeMode="cover"
              />
            ) : null}
            <View style={styles.photoActionsRow}>
              <TouchableOpacity
                disabled={mutating}
                onPress={() =>
                  photoProof ? void openCameraForProof(photoProof.order) : undefined
                }
                style={styles.photoRetakeBtn}
              >
                <Text style={styles.photoRetakeText}>Retake</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={mutating}
                onPress={() => void submitPhotoCompletion()}
                style={styles.photoConfirmBtn}
              >
                <Ionicons
                  name="checkmark-done-circle"
                  size={18}
                  color={DRIVER_COLORS.white}
                />
                <Text style={styles.photoConfirmText}>
                  {mutating ? "Completing..." : "Complete Order"}
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              onPress={() => setPhotoProof(null)}
              style={styles.photoCancelLink}
            >
              <Text style={styles.photoCancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Full-Screen In-App Turn-by-Turn Navigation (strictly inside Kwality Driver app) */}
      {navOrder && navBranch && activeNav ? (
        <InAppNavigationModal
          visible={Boolean(activeNav)}
          mode={activeNav.mode}
          orderNumber={navOrder.orderNumber}
          destinationTitle={
            activeNav.mode === "DROPOFF"
              ? navOrder.customerName
              : navBranch.shortName
          }
          destinationAddress={
            activeNav.mode === "DROPOFF"
              ? navOrder.deliveryAddress || "Bakersfield, CA"
              : `${navBranch.address}, ${navBranch.cityStateZip}`
          }
          destinationCoords={
            activeNav.mode === "DROPOFF"
              ? {
                  latitude:
                    typeof navOrder.deliveryLat === "number"
                      ? navOrder.deliveryLat
                      : navBranch.lat + 0.012,
                  longitude:
                    typeof navOrder.deliveryLng === "number"
                      ? navOrder.deliveryLng
                      : navBranch.lng - 0.012,
                }
              : { latitude: navBranch.lat, longitude: navBranch.lng }
          }
          branchCoords={{ latitude: navBranch.lat, longitude: navBranch.lng }}
          driverCoords={driverCoords}
          isDevPreview={isDevPreview}
          mutating={mutating}
          onClose={() => setActiveNav(null)}
          onPrimaryAction={() => {
            if (activeNav.mode === "PICKUP") {
              void handleAdvance(navOrder);
            } else {
              setActiveNav(null);
              void openCameraForProof(navOrder);
            }
          }}
        />
      ) : null}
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
    height: 195,
    backgroundColor: DRIVER_COLORS.cream,
  },
  mapCardLarge: {
    height: 290,
    borderColor: DRIVER_COLORS.emerald,
    borderWidth: 1.5,
  },
  mapOverlayBadge: {
    position: "absolute",
    top: 10,
    left: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(61, 7, 13, 0.9)",
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    alignSelf: "flex-start",
  },
  mapOverlayText: {
    color: DRIVER_COLORS.white,
    fontSize: 11.5,
    fontWeight: "800",
  },
  fullNavOverlayBtn: {
    position: "absolute",
    bottom: 10,
    right: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 5,
    elevation: 4,
  },
  fullNavOverlayText: {
    color: DRIVER_COLORS.white,
    fontSize: 11.5,
    fontWeight: "900",
  },
  inAppNavBtnEmerald: {
    backgroundColor: DRIVER_COLORS.emerald,
    borderColor: DRIVER_COLORS.emerald,
  },
  inAppNavBtnRed: {
    backgroundColor: DRIVER_COLORS.red,
    borderColor: DRIVER_COLORS.red,
  },
  dropFocusCard: {
    borderColor: DRIVER_COLORS.emerald,
    borderWidth: 1.5,
    backgroundColor: "#F0FDF4",
  },
  testBuzzBtn: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    backgroundColor: DRIVER_COLORS.ivory,
  },
  testBuzzText: {
    fontSize: 12,
    fontWeight: "800",
    color: DRIVER_COLORS.red,
  },
  photoModalOverlay: {
    flex: 1,
    backgroundColor: "rgba(26, 6, 9, 0.72)",
    justifyContent: "center",
    padding: 18,
  },
  photoModalCard: {
    backgroundColor: DRIVER_COLORS.white,
    borderRadius: 22,
    padding: 18,
    gap: 12,
  },
  photoModalTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: DRIVER_COLORS.ink,
  },
  photoModalSub: {
    fontSize: 12.5,
    color: DRIVER_COLORS.muted,
    lineHeight: 17,
  },
  photoPreview: {
    width: "100%",
    height: 240,
    borderRadius: 14,
    backgroundColor: DRIVER_COLORS.cream,
  },
  photoActionsRow: {
    flexDirection: "row",
    gap: 10,
  },
  photoRetakeBtn: {
    flex: 1,
    height: 48,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    backgroundColor: DRIVER_COLORS.ivory,
    alignItems: "center",
    justifyContent: "center",
  },
  photoRetakeText: {
    fontSize: 14,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
  },
  photoConfirmBtn: {
    flex: 2,
    height: 48,
    borderRadius: 13,
    backgroundColor: DRIVER_COLORS.emerald,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  photoConfirmText: {
    fontSize: 14,
    fontWeight: "900",
    color: DRIVER_COLORS.white,
  },
  photoCancelLink: {
    alignItems: "center",
    paddingVertical: 4,
  },
  photoCancelText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: DRIVER_COLORS.muted,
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
