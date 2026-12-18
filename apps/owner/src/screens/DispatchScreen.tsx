import React, { useState } from "react";
import {
  Modal,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import MapView, { Marker } from "react-native-maps";
import type { BranchId, Order } from "@kwality/shared";
import { OwnerHeader } from "../components/OwnerHeader";
import { useOwnerApp } from "../context/OwnerAppContext";
import { useResponsive } from "../hooks/useResponsive";
import { getStatusMeta, OWNER_COLORS } from "../theme/ownerTheme";

export function DispatchScreen() {
  const { db, filteredOrders, syncing, mutating, refreshState, mutate } =
    useOwnerApp();
  const { horizontalPadding, maxContainerWidth, isCompact } = useResponsive();

  const [assigningOrder, setAssigningOrder] = useState<Order | null>(null);
  const [showAddDriver, setShowAddDriver] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newVehicle, setNewVehicle] = useState("");
  const [newPlate, setNewPlate] = useState("");
  const [newBranch, setNewBranch] = useState<BranchId>("california-ave");
  const [newPin, setNewPin] = useState("");

  const [pinTargetId, setPinTargetId] = useState<string | null>(null);
  const [pinDraft, setPinDraft] = useState("");

  const drivers = db?.drivers ?? [];
  const availableDrivers = drivers.filter((d) => d.status === "AVAILABLE");
  const busyDrivers = drivers.filter((d) => d.status === "BUSY");

  const activeDeliveries = filteredOrders.filter(
    (o) =>
      o.orderType === "DELIVERY" &&
      !["DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED"].includes(o.status)
  );

  return (
    <View style={styles.root}>
      <OwnerHeader title="Dispatch" />

      <ScrollView
        contentContainerStyle={[
          styles.scroll,
          { paddingHorizontal: horizontalPadding },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={() => void refreshState(false)}
            tintColor={OWNER_COLORS.red}
          />
        }
      >
        <View style={[styles.containerFrame, { maxWidth: maxContainerWidth }]}>
          {/* Fleet Summary Strip */}
          <View style={styles.statsRow}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel} numberOfLines={1}>
                AVAILABLE
              </Text>
              <Text
                style={[
                  styles.statVal,
                  isCompact && { fontSize: 19 },
                  { color: OWNER_COLORS.emerald },
                ]}
              >
                {availableDrivers.length}
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel} numberOfLines={1}>
                ON ROUTE
              </Text>
              <Text
                style={[
                  styles.statVal,
                  isCompact && { fontSize: 19 },
                  { color: OWNER_COLORS.red },
                ]}
              >
                {busyDrivers.length}
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel} numberOfLines={1}>
                DELIVERIES
              </Text>
              <Text style={[styles.statVal, isCompact && { fontSize: 19 }]}>
                {activeDeliveries.length}
              </Text>
            </View>
          </View>

          {/* Live Bakersfield Fleet Map */}
          {Platform.OS !== "web" ? (
            <View style={styles.fleetMapCard}>
              <MapView
                style={styles.fleetMapView}
                initialRegion={{
                  latitude: 35.335,
                  longitude: -119.055,
                  latitudeDelta: 0.14,
                  longitudeDelta: 0.14,
                }}
              >
                {(db?.branches ?? []).map((b) => (
                  <Marker
                    key={`br-${b.id}`}
                    coordinate={{ latitude: b.lat, longitude: b.lng }}
                    title={b.shortName}
                    description={b.address}
                    pinColor="#A81820"
                  />
                ))}
                {drivers
                  .filter(
                    (d) =>
                      typeof d.currentLat === "number" &&
                      typeof d.currentLng === "number"
                  )
                  .map((d) => (
                    <Marker
                      key={`drv-${d.id}`}
                      coordinate={{
                        latitude: d.currentLat!,
                        longitude: d.currentLng!,
                      }}
                      title={`${d.name} (${d.status})`}
                      description={d.vehicle}
                      pinColor={d.status === "AVAILABLE" ? "#15803D" : "#D97706"}
                    />
                  ))}
                {activeDeliveries
                  .filter(
                    (o) =>
                      typeof o.deliveryLat === "number" &&
                      typeof o.deliveryLng === "number"
                  )
                  .map((o) => (
                    <Marker
                      key={`ord-${o.id}`}
                      coordinate={{
                        latitude: o.deliveryLat!,
                        longitude: o.deliveryLng!,
                      }}
                      title={`#${o.orderNumber} Drop-off`}
                      description={o.deliveryAddress || o.customerName}
                      pinColor="#2563EB"
                    />
                  ))}
              </MapView>
            </View>
          ) : null}

          {/* Delivery Queue */}
          <View style={styles.sectionCard}>
            <Text style={styles.sectionTitle}>
              Active Delivery Queue ({activeDeliveries.length})
            </Text>

            {activeDeliveries.length === 0 ? (
              <Text style={styles.emptyText}>
                No pending delivery dispatches right now.
              </Text>
            ) : (
              <View style={styles.listGap}>
                {activeDeliveries.map((ord) => {
                  const meta = getStatusMeta(ord.status);
                  return (
                    <View key={ord.id} style={styles.deliveryCard}>
                      <View style={styles.rowBetween}>
                        <Text style={styles.ordTitle} numberOfLines={1}>
                          #{ord.orderNumber} — {ord.customerName}
                        </Text>
                        <View style={[styles.pill, { backgroundColor: meta.bg }]}>
                          <Text
                            style={[styles.pillText, { color: meta.text }]}
                            numberOfLines={1}
                          >
                            {meta.label}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.addressText}>
                        {ord.deliveryAddress || "Bakersfield, CA"} •{" "}
                        {ord.branchId === "california-ave"
                          ? "Cal Ave"
                          : "Panama Ln"}
                      </Text>

                      <View style={styles.rowBetween}>
                        <Text style={styles.driverTag} numberOfLines={1}>
                          {ord.driverName
                            ? `Assigned: ${ord.driverName}`
                            : "Unassigned"}
                        </Text>
                        <TouchableOpacity
                          disabled={mutating}
                          onPress={() => setAssigningOrder(ord)}
                          style={styles.assignBtn}
                        >
                          <Ionicons
                            name="car-outline"
                            size={14}
                            color={OWNER_COLORS.white}
                          />
                          <Text style={styles.assignBtnText}>
                            {ord.driverName ? "Reassign" : "Assign Driver"}
                          </Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Driver Fleet & Verification */}
          <View style={styles.sectionCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionTitle}>
                Driver Fleet ({drivers.length})
              </Text>
              <TouchableOpacity
                onPress={() => setShowAddDriver(true)}
                style={styles.addFleetBtn}
              >
                <Ionicons name="person-add" size={13} color={OWNER_COLORS.white} />
                <Text style={styles.addFleetText}>Add Driver</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.listGap}>
              {drivers.map((d) => (
                <View key={d.id} style={styles.driverCard}>
                  <View style={styles.rowBetween}>
                    <View style={styles.leftCol}>
                      <Text style={styles.driverName} numberOfLines={1}>
                        {d.name}
                      </Text>
                      <Text style={styles.driverSub} numberOfLines={1}>
                        {d.vehicle} ({d.licensePlate}) • {d.phone}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.pill,
                        {
                          backgroundColor:
                            d.status === "AVAILABLE"
                              ? OWNER_COLORS.emeraldBg
                              : d.status === "BUSY"
                              ? OWNER_COLORS.amberBg
                              : OWNER_COLORS.sand,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillText,
                          {
                            color:
                              d.status === "AVAILABLE"
                                ? OWNER_COLORS.emerald
                                : d.status === "BUSY"
                                ? OWNER_COLORS.amber
                                : OWNER_COLORS.muted,
                          },
                        ]}
                      >
                        {d.status}
                      </Text>
                    </View>
                  </View>

                  <View style={styles.driverBottomRow}>
                    <Text style={styles.metricsText}>
                      {d.completedDeliveries} deliveries • ⭐ {d.rating}
                    </Text>
                    <View style={styles.driverActionsRow}>
                      <TouchableOpacity
                        disabled={mutating}
                        onPress={() => {
                          setPinTargetId(d.id);
                          setPinDraft("");
                        }}
                        style={styles.pinBtn}
                      >
                        <Ionicons
                          name="keypad-outline"
                          size={13}
                          color={OWNER_COLORS.ink}
                        />
                        <Text style={styles.pinBtnText}>PIN</Text>
                      </TouchableOpacity>
                      <TouchableOpacity
                        disabled={mutating}
                        onPress={() =>
                          void mutate({
                            action: "TOGGLE_DRIVER_VERIFY",
                            driverId: d.id,
                          })
                        }
                        style={[
                          styles.verifyBtn,
                          d.verified ? styles.verifiedBg : styles.pendingVerifyBg,
                        ]}
                      >
                        <Ionicons
                          name={d.verified ? "checkmark-circle" : "time-outline"}
                          size={14}
                          color={
                            d.verified ? OWNER_COLORS.emerald : OWNER_COLORS.red
                          }
                        />
                        <Text
                          style={[
                            styles.verifyText,
                            {
                              color: d.verified
                                ? OWNER_COLORS.emerald
                                : OWNER_COLORS.red,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {d.verified ? "Verified" : "Approve Driver"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>

      {/* Driver Picker Modal */}
      <Modal
        visible={Boolean(assigningOrder)}
        transparent
        animationType="fade"
        onRequestClose={() => setAssigningOrder(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                Assign Driver • #{assigningOrder?.orderNumber}
              </Text>
              <TouchableOpacity
                onPress={() => setAssigningOrder(null)}
                hitSlop={8}
              >
                <Ionicons name="close" size={20} color={OWNER_COLORS.ink} />
              </TouchableOpacity>
            </View>

            <View style={styles.listGap}>
              {drivers.map((d) => (
                <TouchableOpacity
                  key={d.id}
                  disabled={mutating}
                  onPress={async () => {
                    if (!assigningOrder) return;
                    const ok = await mutate({
                      action: "ASSIGN_DRIVER",
                      orderId: assigningOrder.id,
                      driverId: d.id,
                    });
                    if (ok) setAssigningOrder(null);
                  }}
                  style={styles.pickRow}
                >
                  <View style={styles.leftCol}>
                    <Text style={styles.driverName} numberOfLines={1}>
                      {d.name}
                    </Text>
                    <Text style={styles.driverSub} numberOfLines={1}>
                      {d.status} • {d.vehicle} • ⭐ {d.rating}
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={OWNER_COLORS.red}
                  />
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      </Modal>

      {/* Add Driver Modal */}
      <Modal
        visible={showAddDriver}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddDriver(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Add Fleet Driver</Text>
              <TouchableOpacity onPress={() => setShowAddDriver(false)}>
                <Ionicons name="close" size={20} color={OWNER_COLORS.ink} />
              </TouchableOpacity>
            </View>

            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Full Name"
              placeholderTextColor="#9A8984"
              style={styles.modalInput}
            />
            <TextInput
              value={newPhone}
              onChangeText={setNewPhone}
              placeholder="Phone e.g. (661) 555-0199"
              placeholderTextColor="#9A8984"
              keyboardType="phone-pad"
              style={styles.modalInput}
            />
            <TextInput
              value={newVehicle}
              onChangeText={setNewVehicle}
              placeholder="Vehicle e.g. Toyota Camry (Silver)"
              placeholderTextColor="#9A8984"
              style={styles.modalInput}
            />
            <TextInput
              value={newPlate}
              onChangeText={setNewPlate}
              placeholder="License Plate e.g. 9KWAL01"
              placeholderTextColor="#9A8984"
              autoCapitalize="characters"
              style={styles.modalInput}
            />
            <TextInput
              value={newPin}
              onChangeText={setNewPin}
              placeholder="4–8 Digit Driver Login PIN"
              placeholderTextColor="#9A8984"
              keyboardType="number-pad"
              secureTextEntry
              style={styles.modalInput}
            />

            <View style={styles.branchRow}>
              {(["california-ave", "panama-ln"] as const).map((bId) => (
                <TouchableOpacity
                  key={bId}
                  onPress={() => setNewBranch(bId)}
                  style={[
                    styles.branchChoiceBtn,
                    newBranch === bId && styles.branchChoiceActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.branchChoiceText,
                      newBranch === bId && { color: OWNER_COLORS.white },
                    ]}
                  >
                    {bId === "california-ave" ? "California Ave" : "Panama Lane"}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <TouchableOpacity
              disabled={mutating}
              onPress={async () => {
                const ok = await mutate({
                  action: "CREATE_DRIVER",
                  name: newName,
                  phone: newPhone,
                  vehicle: newVehicle,
                  licensePlate: newPlate,
                  branchId: newBranch,
                  pin: newPin,
                });
                if (ok) {
                  setNewName("");
                  setNewPhone("");
                  setNewVehicle("");
                  setNewPlate("");
                  setNewPin("");
                  setShowAddDriver(false);
                }
              }}
              style={styles.submitModalBtn}
            >
              <Text style={styles.submitModalText}>Create &amp; Verify Driver</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Reset Driver PIN Modal */}
      <Modal
        visible={Boolean(pinTargetId)}
        transparent
        animationType="fade"
        onRequestClose={() => setPinTargetId(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.rowBetween}>
              <Text style={styles.modalTitle}>Set Driver Login PIN</Text>
              <TouchableOpacity onPress={() => setPinTargetId(null)}>
                <Ionicons name="close" size={20} color={OWNER_COLORS.ink} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={pinDraft}
              onChangeText={setPinDraft}
              placeholder="Enter new 4–8 digit PIN"
              placeholderTextColor="#9A8984"
              keyboardType="number-pad"
              secureTextEntry
              style={styles.modalInput}
            />
            <TouchableOpacity
              disabled={mutating}
              onPress={async () => {
                if (!pinTargetId) return;
                const ok = await mutate({
                  action: "SET_DRIVER_PIN",
                  driverId: pinTargetId,
                  pin: pinDraft,
                });
                if (ok) {
                  setPinDraft("");
                  setPinTargetId(null);
                }
              }}
              style={styles.submitModalBtn}
            >
              <Text style={styles.submitModalText}>Save New Driver PIN</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: OWNER_COLORS.ivory,
  },
  scroll: {
    paddingTop: 14,
    paddingBottom: 28,
  },
  containerFrame: {
    width: "100%",
    alignSelf: "center",
    gap: 14,
  },
  statsRow: {
    flexDirection: "row",
    gap: 10,
  },
  statCard: {
    flex: 1,
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 16,
    padding: 13,
    minHeight: 76,
    justifyContent: "space-between",
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    color: OWNER_COLORS.muted,
  },
  statVal: {
    fontSize: 22,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
    marginTop: 4,
  },
  fleetMapCard: {
    borderRadius: 18,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    height: 195,
    backgroundColor: OWNER_COLORS.cream,
  },
  fleetMapView: {
    flex: 1,
  },
  sectionCard: {
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  emptyText: {
    fontSize: 13,
    color: OWNER_COLORS.muted,
    textAlign: "center",
    paddingVertical: 14,
  },
  listGap: {
    gap: 10,
  },
  deliveryCard: {
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 8,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  leftCol: {
    flex: 1,
    minWidth: 0,
  },
  ordTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
    flex: 1,
    minWidth: 0,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    flexShrink: 0,
  },
  pillText: {
    fontSize: 10,
    fontWeight: "800",
  },
  addressText: {
    fontSize: 12,
    color: OWNER_COLORS.muted,
    lineHeight: 17,
  },
  driverTag: {
    flex: 1,
    minWidth: 0,
    fontSize: 12,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  assignBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: OWNER_COLORS.red,
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 32,
    flexShrink: 0,
  },
  assignBtnText: {
    color: OWNER_COLORS.white,
    fontSize: 11,
    fontWeight: "800",
  },
  driverCard: {
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 9,
  },
  driverBottomRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    flexWrap: "wrap",
  },
  driverName: {
    fontSize: 14,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  driverSub: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
    marginTop: 2,
  },
  metricsText: {
    fontSize: 12,
    color: OWNER_COLORS.muted,
    fontWeight: "600",
  },
  verifyBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    minHeight: 30,
    borderWidth: 1,
    flexShrink: 0,
  },
  verifiedBg: {
    backgroundColor: OWNER_COLORS.emeraldBg,
    borderColor: "#BBF7D0",
  },
  pendingVerifyBg: {
    backgroundColor: OWNER_COLORS.dangerBg,
    borderColor: "#FECACA",
  },
  verifyText: {
    fontSize: 11,
    fontWeight: "800",
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(26, 6, 9, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 480,
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 22,
    padding: 18,
    gap: 14,
  },
  modalTitle: {
    flex: 1,
    minWidth: 0,
    fontSize: 17,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  pickRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  addFleetBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: OWNER_COLORS.red,
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 32,
  },
  addFleetText: {
    color: OWNER_COLORS.white,
    fontSize: 11,
    fontWeight: "800",
  },
  driverActionsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  pinBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: OWNER_COLORS.white,
    borderColor: OWNER_COLORS.border,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    minHeight: 30,
  },
  pinBtnText: {
    fontSize: 11,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  modalInput: {
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 13,
    color: OWNER_COLORS.ink,
  },
  branchRow: {
    flexDirection: "row",
    gap: 8,
  },
  branchChoiceBtn: {
    flex: 1,
    minHeight: 38,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  branchChoiceActive: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    borderColor: OWNER_COLORS.burgundyDark,
  },
  branchChoiceText: {
    fontSize: 12,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  submitModalBtn: {
    backgroundColor: OWNER_COLORS.red,
    borderRadius: 12,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
  },
  submitModalText: {
    color: OWNER_COLORS.white,
    fontSize: 14,
    fontWeight: "800",
  },
});
