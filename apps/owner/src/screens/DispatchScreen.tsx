import React, { useState } from "react";
import {
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Order } from "@kwality/shared";
import { OwnerHeader } from "../components/OwnerHeader";
import { useOwnerApp } from "../context/OwnerAppContext";
import { getStatusMeta, OWNER_COLORS } from "../theme/ownerTheme";

export function DispatchScreen() {
  const { db, filteredOrders, syncing, mutating, refreshState, mutate } =
    useOwnerApp();

  const [assigningOrder, setAssigningOrder] = useState<Order | null>(null);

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
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={() => void refreshState(false)}
            tintColor={OWNER_COLORS.red}
          />
        }
      >
        {/* Fleet Summary Strip */}
        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>AVAILABLE</Text>
            <Text style={[styles.statVal, { color: OWNER_COLORS.emerald }]}>
              {availableDrivers.length}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>ON ROUTE</Text>
            <Text style={[styles.statVal, { color: OWNER_COLORS.red }]}>
              {busyDrivers.length}
            </Text>
          </View>
          <View style={styles.statCard}>
            <Text style={styles.statLabel}>DELIVERIES</Text>
            <Text style={styles.statVal}>{activeDeliveries.length}</Text>
          </View>
        </View>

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
                      <Text style={styles.ordTitle}>
                        #{ord.orderNumber} — {ord.customerName}
                      </Text>
                      <View
                        style={[
                          styles.pill,
                          { backgroundColor: meta.bg },
                        ]}
                      >
                        <Text style={[styles.pillText, { color: meta.text }]}>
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
                      <Text style={styles.driverTag}>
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
          <Text style={styles.sectionTitle}>
            Driver Fleet ({drivers.length})
          </Text>

          <View style={styles.listGap}>
            {drivers.map((d) => (
              <View key={d.id} style={styles.driverCard}>
                <View style={styles.rowBetween}>
                  <View>
                    <Text style={styles.driverName}>{d.name}</Text>
                    <Text style={styles.driverSub}>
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

                <View style={styles.rowBetween}>
                  <Text style={styles.metricsText}>
                    {d.completedDeliveries} deliveries • ⭐ {d.rating}
                  </Text>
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
                    >
                      {d.verified ? "Verified Driver" : "Approve Driver"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            ))}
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
              <Text style={styles.modalTitle}>
                Assign Driver • #{assigningOrder?.orderNumber}
              </Text>
              <TouchableOpacity onPress={() => setAssigningOrder(null)}>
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
                  <View>
                    <Text style={styles.driverName}>{d.name}</Text>
                    <Text style={styles.driverSub}>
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
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: OWNER_COLORS.ivory,
  },
  scroll: {
    padding: 16,
    paddingBottom: 28,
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
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  statLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: OWNER_COLORS.muted,
  },
  statVal: {
    fontSize: 22,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
    marginTop: 4,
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
    gap: 7,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  ordTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
    flex: 1,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  pillText: {
    fontSize: 10,
    fontWeight: "800",
  },
  addressText: {
    fontSize: 12,
    color: OWNER_COLORS.muted,
  },
  driverTag: {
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
    paddingVertical: 7,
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
    gap: 8,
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
    paddingVertical: 6,
    borderWidth: 1,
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
    padding: 20,
  },
  modalCard: {
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 22,
    padding: 18,
    gap: 14,
  },
  modalTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  pickRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
});
