import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Order, OrderStatus } from "@kwality/shared";
import { OwnerHeader } from "../components/OwnerHeader";
import { useOwnerApp } from "../context/OwnerAppContext";
import { useResponsive } from "../hooks/useResponsive";
import { getStatusMeta, OWNER_COLORS } from "../theme/ownerTheme";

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

type StageFilter = "ACTIVE" | "ALL" | "PAID" | "PREPARING" | "READY" | "COMPLETED";

export function OrdersScreen() {
  const { db, filteredOrders, syncing, mutating, refreshState, mutate } =
    useOwnerApp();
  const { horizontalPadding, maxContainerWidth, insets } = useResponsive();

  const [query, setQuery] = useState("");
  const [stage, setStage] = useState<StageFilter>("ACTIVE");
  const [typeFilter, setTypeFilter] = useState<"ALL" | "DELIVERY" | "PICKUP">("ALL");
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(null);

  const selectedOrder: Order | null = useMemo(
    () => filteredOrders.find((o) => o.id === selectedOrderId) ?? null,
    [filteredOrders, selectedOrderId]
  );

  const visibleOrders = useMemo(() => {
    const q = query.trim().toLowerCase();
    return filteredOrders.filter((ord) => {
      if (typeFilter !== "ALL" && ord.orderType !== typeFilter) return false;
      if (stage === "ACTIVE") {
        if (["DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED"].includes(ord.status)) {
          return false;
        }
      } else if (stage === "COMPLETED") {
        if (!["DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED"].includes(ord.status)) {
          return false;
        }
      } else if (stage !== "ALL" && ord.status !== stage) {
        return false;
      }

      if (!q) return true;
      return (
        ord.orderNumber.toLowerCase().includes(q) ||
        ord.customerName.toLowerCase().includes(q) ||
        ord.customerPhone.toLowerCase().includes(q)
      );
    });
  }, [filteredOrders, query, stage, typeFilter]);

  const updateStatus = (order: Order, nextStatus: OrderStatus) => {
    if (nextStatus === "CANCELLED" || nextStatus === "REFUNDED") {
      Alert.alert(
        nextStatus === "REFUNDED" ? "Issue Refund" : "Cancel Order",
        `Are you sure you want to mark #${order.orderNumber} as ${nextStatus}?`,
        [
          { text: "Keep Order", style: "cancel" },
          {
            text: `Confirm ${nextStatus}`,
            style: "destructive",
            onPress: () =>
              void mutate({
                action: "UPDATE_ORDER_STATUS",
                orderId: order.id,
                status: nextStatus,
              }),
          },
        ]
      );
      return;
    }

    void mutate({
      action: "UPDATE_ORDER_STATUS",
      orderId: order.id,
      status: nextStatus,
    });
  };

  const drivers = db?.drivers ?? [];

  return (
    <View style={styles.root}>
      <OwnerHeader title="Orders" />

      <View
        style={[
          styles.controlsOuter,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        <View style={[styles.controlsInner, { maxWidth: maxContainerWidth }]}>
          <View style={styles.searchBar}>
            <Ionicons name="search" size={16} color={OWNER_COLORS.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder="Search order #, customer, phone..."
              placeholderTextColor="#9A8984"
              style={styles.searchInput}
            />
            {query ? (
              <TouchableOpacity onPress={() => setQuery("")} hitSlop={8}>
                <Ionicons
                  name="close-circle"
                  size={16}
                  color={OWNER_COLORS.muted}
                />
              </TouchableOpacity>
            ) : null}
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.chipScroll}
            contentContainerStyle={styles.chipRow}
          >
            {(
              [
                ["ACTIVE", "Active Queue"],
                ["ALL", `All (${filteredOrders.length})`],
                ["PAID", "New Paid"],
                ["PREPARING", "Preparing"],
                ["READY", "Ready"],
                ["COMPLETED", "Past / Closed"],
              ] as Array<[StageFilter, string]>
            ).map(([id, label]) => {
              const active = stage === id;
              return (
                <TouchableOpacity
                  key={id}
                  onPress={() => setStage(id)}
                  style={[styles.chip, active && styles.chipActive]}
                >
                  <Text
                    style={[styles.chipText, active && styles.chipTextActive]}
                    numberOfLines={1}
                  >
                    {label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <View style={styles.typeRow}>
            {(["ALL", "DELIVERY", "PICKUP"] as const).map((t) => {
              const active = typeFilter === t;
              return (
                <TouchableOpacity
                  key={t}
                  onPress={() => setTypeFilter(t)}
                  style={[styles.typeBtn, active && styles.typeBtnActive]}
                >
                  <Text
                    style={[
                      styles.typeBtnText,
                      active && styles.typeBtnTextActive,
                    ]}
                    numberOfLines={1}
                  >
                    {t === "ALL" ? "All Types" : t}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </View>
      </View>

      <FlatList
        data={visibleOrders}
        keyExtractor={(item) => item.id}
        contentContainerStyle={[
          styles.listContent,
          { paddingHorizontal: horizontalPadding },
        ]}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={() => void refreshState(false)}
            tintColor={OWNER_COLORS.red}
          />
        }
        ListEmptyComponent={
          <View style={[styles.emptyBox, { maxWidth: maxContainerWidth }]}>
            <Ionicons
              name="receipt-outline"
              size={34}
              color={OWNER_COLORS.muted}
            />
            <Text style={styles.emptyTitle}>No matching orders</Text>
            <Text style={styles.emptySub}>
              Switch filter tabs or pull down to sync live orders.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const meta = getStatusMeta(item.status);
          return (
            <TouchableOpacity
              activeOpacity={0.85}
              onPress={() => setSelectedOrderId(item.id)}
              style={[styles.card, { maxWidth: maxContainerWidth }]}
            >
              <View style={styles.cardHeader}>
                <View style={styles.cardHeaderLeft}>
                  <Text style={styles.orderTitle} numberOfLines={1}>
                    #{item.orderNumber} — {item.customerName}
                  </Text>
                  <Text style={styles.orderSub} numberOfLines={1}>
                    {item.orderType} •{" "}
                    {item.branchId === "california-ave"
                      ? "Cal Ave"
                      : "Panama Ln"}{" "}
                    • {item.customerPhone}
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                  <Text
                    style={[styles.badgeText, { color: meta.text }]}
                    numberOfLines={1}
                  >
                    {meta.label}
                  </Text>
                </View>
              </View>

              <Text style={styles.itemsText} numberOfLines={2}>
                {item.items.map((i) => `${i.quantity}x ${i.name}`).join(", ")}
              </Text>

              <View style={styles.cardFooter}>
                <Text style={styles.totalText}>${item.total.toFixed(2)}</Text>
                <View style={styles.manageHint}>
                  <Text style={styles.manageHintText} numberOfLines={1}>
                    {item.driverName
                      ? `Driver: ${item.driverName}`
                      : "Tap to manage"}
                  </Text>
                  <Ionicons
                    name="chevron-forward"
                    size={14}
                    color={OWNER_COLORS.red}
                  />
                </View>
              </View>
            </TouchableOpacity>
          );
        }}
      />

      {/* Order Action Sheet Modal */}
      <Modal
        visible={Boolean(selectedOrder)}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedOrderId(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalSheet}>
            {selectedOrder ? (
              <ScrollView
                contentContainerStyle={[
                  styles.modalScroll,
                  { paddingBottom: Math.max(insets.bottom, 18) + 14 },
                ]}
              >
                <View style={styles.modalTop}>
                  <View style={styles.modalTitleCol}>
                    <Text style={styles.modalTitle} numberOfLines={1}>
                      Order #{selectedOrder.orderNumber}
                    </Text>
                    <Text style={styles.modalSub} numberOfLines={1}>
                      {selectedOrder.customerName} • {selectedOrder.customerPhone}
                    </Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => setSelectedOrderId(null)}
                    style={styles.closeBtn}
                  >
                    <Ionicons name="close" size={20} color={OWNER_COLORS.ink} />
                  </TouchableOpacity>
                </View>

                <View style={styles.detailBox}>
                  <Text style={styles.detailRow}>
                    <Text style={styles.bold}>Branch: </Text>
                    {selectedOrder.branchId === "california-ave"
                      ? "California Avenue"
                      : "Panama Lane"}
                  </Text>
                  <Text style={styles.detailRow}>
                    <Text style={styles.bold}>Type: </Text>
                    {selectedOrder.orderType} • Scheduled:{" "}
                    {selectedOrder.scheduledTime}
                  </Text>
                  {selectedOrder.deliveryAddress ? (
                    <Text style={styles.detailRow}>
                      <Text style={styles.bold}>Address: </Text>
                      {selectedOrder.deliveryAddress}
                    </Text>
                  ) : null}
                  <Text style={styles.detailRow}>
                    <Text style={styles.bold}>Payment: </Text>
                    {selectedOrder.paymentStatus} (${selectedOrder.total.toFixed(2)})
                  </Text>
                  {selectedOrder.notes ? (
                    <Text style={styles.detailRow}>
                      <Text style={styles.bold}>Notes: </Text>
                      {selectedOrder.notes}
                    </Text>
                  ) : null}
                </View>

                <Text style={styles.modalSectionLabel}>ITEMS ORDERED</Text>
                <View style={styles.itemsBox}>
                  {selectedOrder.items.map((it, idx) => (
                    <View key={`${it.menuItemId}-${idx}`} style={styles.itemLine}>
                      <View style={styles.itemLeftCol}>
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
                      <Text style={styles.itemPrice}>
                        ${(it.unitPrice * it.quantity).toFixed(2)}
                      </Text>
                    </View>
                  ))}
                </View>

                <Text style={styles.modalSectionLabel}>UPDATE STATUS</Text>
                <View style={styles.statusGrid}>
                  {ORDER_STATUSES.map((st) => {
                    const active = selectedOrder.status === st;
                    const danger = st === "CANCELLED" || st === "REFUNDED";
                    return (
                      <TouchableOpacity
                        key={st}
                        disabled={mutating || active}
                        onPress={() => updateStatus(selectedOrder, st)}
                        style={[
                          styles.statusOptionBtn,
                          active && styles.statusOptionActive,
                          danger && !active && styles.statusOptionDanger,
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusOptionText,
                            active && styles.statusOptionTextActive,
                            danger && !active && { color: OWNER_COLORS.danger },
                          ]}
                        >
                          {st.replace(/_/g, " ")}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>

                {selectedOrder.orderType === "DELIVERY" ? (
                  <>
                    <Text style={styles.modalSectionLabel}>
                      ASSIGN DELIVERY DRIVER
                    </Text>
                    <View style={styles.driverPickList}>
                      {drivers.map((drv) => {
                        const assigned = selectedOrder.driverId === drv.id;
                        return (
                          <TouchableOpacity
                            key={drv.id}
                            disabled={mutating}
                            onPress={() =>
                              void mutate({
                                action: "ASSIGN_DRIVER",
                                orderId: selectedOrder.id,
                                driverId: drv.id,
                              })
                            }
                            style={[
                              styles.driverPickCard,
                              assigned && styles.driverPickActive,
                            ]}
                          >
                            <View style={styles.driverPickInfo}>
                              <Text style={styles.driverName} numberOfLines={1}>
                                {drv.name}
                              </Text>
                              <Text style={styles.driverMeta} numberOfLines={1}>
                                {drv.status} • {drv.vehicle} • ⭐ {drv.rating}
                              </Text>
                            </View>
                            <Text
                              style={[
                                styles.assignLabel,
                                assigned && { color: OWNER_COLORS.emerald },
                              ]}
                            >
                              {assigned ? "Assigned ✓" : "Assign"}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </>
                ) : null}
              </ScrollView>
            ) : null}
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
  controlsOuter: {
    paddingTop: 12,
    paddingBottom: 6,
  },
  controlsInner: {
    width: "100%",
    alignSelf: "center",
    gap: 10,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    fontSize: 13,
    color: OWNER_COLORS.ink,
    paddingVertical: 0,
    textAlignVertical: "center",
  },
  chipScroll: {
    flexGrow: 0,
  },
  chipRow: {
    alignItems: "center",
    gap: 8,
  },
  chip: {
    paddingHorizontal: 12,
    minHeight: 34,
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  chipActive: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    borderColor: OWNER_COLORS.burgundyDark,
  },
  chipText: {
    fontSize: 12,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  chipTextActive: {
    color: OWNER_COLORS.champagne,
  },
  typeRow: {
    flexDirection: "row",
    gap: 8,
  },
  typeBtn: {
    flex: 1,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
  },
  typeBtnActive: {
    backgroundColor: OWNER_COLORS.red,
  },
  typeBtnText: {
    fontSize: 11,
    fontWeight: "800",
    color: OWNER_COLORS.muted,
  },
  typeBtnTextActive: {
    color: OWNER_COLORS.white,
  },
  listContent: {
    paddingTop: 10,
    paddingBottom: 28,
    gap: 10,
  },
  emptyBox: {
    width: "100%",
    alignSelf: "center",
    alignItems: "center",
    paddingVertical: 48,
    gap: 6,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  emptySub: {
    fontSize: 12,
    color: OWNER_COLORS.muted,
    textAlign: "center",
  },
  card: {
    width: "100%",
    alignSelf: "center",
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 8,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 10,
  },
  cardHeaderLeft: {
    flex: 1,
    minWidth: 0,
  },
  orderTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  orderSub: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
    marginTop: 2,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    flexShrink: 0,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
  },
  itemsText: {
    fontSize: 12,
    color: OWNER_COLORS.ink,
    lineHeight: 17,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: OWNER_COLORS.cream,
    paddingTop: 8,
    gap: 8,
  },
  totalText: {
    fontSize: 15,
    fontWeight: "800",
    color: OWNER_COLORS.red,
    flexShrink: 0,
  },
  manageHint: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 3,
    minWidth: 0,
  },
  manageHintText: {
    fontSize: 11,
    fontWeight: "700",
    color: OWNER_COLORS.red,
    flexShrink: 1,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(26, 6, 9, 0.55)",
    justifyContent: "flex-end",
    alignItems: "center",
  },
  modalSheet: {
    backgroundColor: OWNER_COLORS.ivory,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "88%",
    width: "100%",
    maxWidth: 580,
  },
  modalScroll: {
    padding: 18,
    gap: 12,
  },
  modalTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  modalTitleCol: {
    flex: 1,
    minWidth: 0,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  modalSub: {
    fontSize: 12,
    color: OWNER_COLORS.muted,
    marginTop: 1,
  },
  closeBtn: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: OWNER_COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    flexShrink: 0,
  },
  detailBox: {
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 4,
  },
  detailRow: {
    fontSize: 12,
    color: OWNER_COLORS.ink,
    lineHeight: 17,
  },
  bold: {
    fontWeight: "800",
  },
  modalSectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: OWNER_COLORS.muted,
    marginTop: 4,
  },
  itemsBox: {
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 8,
  },
  itemLine: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    gap: 8,
  },
  itemLeftCol: {
    flex: 1,
    minWidth: 0,
  },
  itemName: {
    fontSize: 13,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  itemExtra: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
  },
  itemPrice: {
    fontSize: 13,
    fontWeight: "800",
    color: OWNER_COLORS.red,
    flexShrink: 0,
  },
  statusGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  statusOptionBtn: {
    paddingHorizontal: 12,
    minHeight: 36,
    justifyContent: "center",
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  statusOptionActive: {
    backgroundColor: OWNER_COLORS.red,
    borderColor: OWNER_COLORS.red,
  },
  statusOptionDanger: {
    borderColor: "#FCA5A5",
    backgroundColor: "#FEF2F2",
  },
  statusOptionText: {
    fontSize: 11,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  statusOptionTextActive: {
    color: OWNER_COLORS.white,
  },
  driverPickList: {
    gap: 8,
  },
  driverPickCard: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  driverPickActive: {
    borderColor: OWNER_COLORS.emerald,
    backgroundColor: "#F0FDF4",
  },
  driverPickInfo: {
    flex: 1,
    minWidth: 0,
  },
  driverName: {
    fontSize: 13,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  driverMeta: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
  },
  assignLabel: {
    fontSize: 12,
    fontWeight: "800",
    color: OWNER_COLORS.red,
    flexShrink: 0,
  },
});
