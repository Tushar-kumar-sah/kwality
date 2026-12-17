import React from "react";
import {
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { OrderStatus } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { OwnerHeader } from "../components/OwnerHeader";
import { useOwnerApp } from "../context/OwnerAppContext";
import { useResponsive } from "../hooks/useResponsive";
import { getStatusMeta, OWNER_COLORS } from "../theme/ownerTheme";
import type { OwnerTabParamList } from "../types/navigation";

const NEXT_STEP_MAP: Partial<Record<OrderStatus, { next: OrderStatus; label: string }>> = {
  PAID: { next: "ACCEPTED", label: "Accept" },
  ACCEPTED: { next: "PREPARING", label: "Start Cooking" },
  PREPARING: { next: "READY", label: "Mark Ready" },
  READY: { next: "COMPLETED", label: "Complete" },
  DRIVER_ASSIGNED: { next: "OUT_FOR_DELIVERY", label: "Out for Delivery" },
  OUT_FOR_DELIVERY: { next: "DELIVERED", label: "Delivered" },
};

export function DashboardScreen() {
  const {
    db,
    filteredOrders,
    totalSales,
    activeOrderCount,
    deliveryCount,
    pickupCount,
    syncing,
    mutating,
    refreshState,
    mutate,
  } = useOwnerApp();

  const {
    horizontalPadding,
    maxContainerWidth,
    kpiCardWidth,
    kpiGap,
    isTablet,
    isCompact,
  } = useResponsive();

  const navigation =
    useNavigation<BottomTabNavigationProp<OwnerTabParamList>>();

  const branches = db?.branches ?? [];
  const drivers = db?.drivers ?? [];
  const enquiries = db?.cateringEnquiries ?? [];
  const menuItems = db?.menuItems ?? [];

  const availableDrivers = drivers.filter((d) => d.status === "AVAILABLE").length;
  const newCatering = enquiries.filter((e) => e.status === "NEW").length;
  const popularItems = menuItems.filter((m) => m.popular).slice(0, 4);

  const avgOrder =
    filteredOrders.length > 0 ? totalSales / filteredOrders.length : 0;

  return (
    <View style={styles.root}>
      <OwnerHeader title="Command" />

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
          {/* Responsive 2x2 (Phone) or 4x1 (Tablet) Executive KPI Grid */}
          <View style={[styles.kpiGrid, { gap: kpiGap }]}>
            <View
              style={[
                styles.kpiCard,
                styles.kpiPrimary,
                { width: kpiCardWidth },
              ]}
            >
              <View style={styles.kpiTop}>
                <Text style={styles.kpiLabelLight} numberOfLines={1}>
                  GROSS REVENUE
                </Text>
                <Ionicons
                  name="cash-outline"
                  size={16}
                  color={OWNER_COLORS.champagne}
                />
              </View>
              <Text
                style={[styles.kpiValueLight, isCompact && { fontSize: 19 }]}
                numberOfLines={1}
              >
                ${totalSales.toFixed(2)}
              </Text>
              <Text style={styles.kpiFootLight} numberOfLines={1}>
                Avg ticket ${avgOrder.toFixed(2)}
              </Text>
            </View>

            <View style={[styles.kpiCard, { width: kpiCardWidth }]}>
              <View style={styles.kpiTop}>
                <Text style={styles.kpiLabel} numberOfLines={1}>
                  ACTIVE QUEUE
                </Text>
                <Ionicons
                  name="flame-outline"
                  size={16}
                  color={OWNER_COLORS.red}
                />
              </View>
              <Text
                style={[styles.kpiValue, isCompact && { fontSize: 19 }]}
                numberOfLines={1}
              >
                {activeOrderCount}
              </Text>
              <Text style={styles.kpiFoot} numberOfLines={1}>
                {filteredOrders.length} total orders
              </Text>
            </View>

            <View style={[styles.kpiCard, { width: kpiCardWidth }]}>
              <View style={styles.kpiTop}>
                <Text style={styles.kpiLabel} numberOfLines={1}>
                  DELIVERY / PICKUP
                </Text>
                <Ionicons
                  name="bicycle-outline"
                  size={16}
                  color={OWNER_COLORS.sky}
                />
              </View>
              <Text
                style={[styles.kpiValue, isCompact && { fontSize: 19 }]}
                numberOfLines={1}
              >
                {deliveryCount} / {pickupCount}
              </Text>
              <Text style={styles.kpiFoot} numberOfLines={1}>
                {availableDrivers} drivers free now
              </Text>
            </View>

            <View style={[styles.kpiCard, { width: kpiCardWidth }]}>
              <View style={styles.kpiTop}>
                <Text style={styles.kpiLabel} numberOfLines={1}>
                  CATERING LEADS
                </Text>
                <Ionicons
                  name="sparkles-outline"
                  size={16}
                  color={OWNER_COLORS.amber}
                />
              </View>
              <Text
                style={[styles.kpiValue, isCompact && { fontSize: 19 }]}
                numberOfLines={1}
              >
                {newCatering}
              </Text>
              <Text style={styles.kpiFoot} numberOfLines={1}>
                {enquiries.length} total enquiries
              </Text>
            </View>
          </View>

          {/* Live Branch Control Strip */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Store Online Ordering</Text>
              <TouchableOpacity onPress={() => navigation.navigate("Operations")}>
                <Text style={styles.linkText}>Details →</Text>
              </TouchableOpacity>
            </View>

            <View
              style={[
                styles.branchList,
                isTablet && styles.branchListTablet,
              ]}
            >
              {branches.map((branch) => {
                const paused = branch.isOrderingPaused;
                return (
                  <View
                    key={branch.id}
                    style={[
                      styles.branchRow,
                      isTablet && { flex: 1 },
                    ]}
                  >
                    <View style={styles.branchTopRow}>
                      <View style={styles.branchInfo}>
                        <Text style={styles.branchName} numberOfLines={1}>
                          {branch.shortName}
                        </Text>
                        <Text style={styles.branchAddress} numberOfLines={1}>
                          {branch.address}
                        </Text>
                      </View>
                      <View
                        style={[
                          styles.statusChip,
                          {
                            backgroundColor: paused
                              ? OWNER_COLORS.dangerBg
                              : OWNER_COLORS.emeraldBg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusChipText,
                            {
                              color: paused
                                ? OWNER_COLORS.danger
                                : OWNER_COLORS.emerald,
                            },
                          ]}
                        >
                          {paused ? "Paused" : "Live"}
                        </Text>
                      </View>
                    </View>

                    <TouchableOpacity
                      disabled={mutating}
                      onPress={() =>
                        void mutate({
                          action: "TOGGLE_BRANCH_PAUSE",
                          branchId: branch.id,
                        })
                      }
                      activeOpacity={0.85}
                      style={[
                        styles.pauseToggleBtn,
                        paused ? styles.resumeBtn : styles.liveBtn,
                      ]}
                    >
                      <Ionicons
                        name={paused ? "play-circle" : "pause-circle"}
                        size={15}
                        color={paused ? OWNER_COLORS.emerald : OWNER_COLORS.red}
                      />
                      <Text
                        style={[
                          styles.pauseToggleText,
                          {
                            color: paused
                              ? OWNER_COLORS.emerald
                              : OWNER_COLORS.red,
                          },
                        ]}
                      >
                        {paused
                          ? "Resume Online Ordering"
                          : "Pause Online Ordering"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Incoming Orders Queue with 1-Tap Action */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>Live Incoming Orders</Text>
              <TouchableOpacity onPress={() => navigation.navigate("Orders")}>
                <Text style={styles.linkText}>View All →</Text>
              </TouchableOpacity>
            </View>

            {filteredOrders.length === 0 ? (
              <Text style={styles.emptyText}>
                No orders in the selected branch filter yet.
              </Text>
            ) : (
              <View style={styles.orderList}>
                {filteredOrders.slice(0, 6).map((ord) => {
                  const meta = getStatusMeta(ord.status);
                  const nextAction = NEXT_STEP_MAP[ord.status];

                  return (
                    <View key={ord.id} style={styles.orderCard}>
                      <View style={styles.orderTopRow}>
                        <View style={styles.orderLeft}>
                          <Text style={styles.orderNumber} numberOfLines={1}>
                            #{ord.orderNumber} • {ord.customerName}
                          </Text>
                          <Text style={styles.orderMeta} numberOfLines={1}>
                            {ord.orderType} •{" "}
                            {ord.branchId === "california-ave"
                              ? "Cal Ave"
                              : "Panama Ln"}{" "}
                            • {ord.items.length} item(s) • $
                            {ord.total.toFixed(2)}
                          </Text>
                        </View>
                        <View
                          style={[
                            styles.statusPill,
                            { backgroundColor: meta.bg },
                          ]}
                        >
                          <Text
                            style={[styles.statusPillText, { color: meta.text }]}
                            numberOfLines={1}
                          >
                            {meta.label}
                          </Text>
                        </View>
                      </View>

                      <Text style={styles.itemsSummary} numberOfLines={2}>
                        {ord.items
                          .map((i) => `${i.quantity}x ${i.name}`)
                          .join(", ")}
                      </Text>

                      {nextAction ? (
                        <View style={styles.orderActions}>
                          <TouchableOpacity
                            disabled={mutating}
                            onPress={() =>
                              void mutate({
                                action: "UPDATE_ORDER_STATUS",
                                orderId: ord.id,
                                status: nextAction.next,
                              })
                            }
                            activeOpacity={0.85}
                            style={styles.quickActionBtn}
                          >
                            <Ionicons
                              name="flash"
                              size={13}
                              color={OWNER_COLORS.white}
                            />
                            <Text style={styles.quickActionText}>
                              {nextAction.label}
                            </Text>
                          </TouchableOpacity>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </View>
            )}
          </View>

          {/* Popular Menu Snapshot */}
          <View style={styles.sectionCard}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle} numberOfLines={1}>
                Top Signatures ({menuItems.length} Items)
              </Text>
              <TouchableOpacity onPress={() => navigation.navigate("Menu")}>
                <Text style={styles.linkText}>Manage →</Text>
              </TouchableOpacity>
            </View>

            <View style={styles.popularList}>
              {popularItems.map((item) => (
                <View key={item.id} style={styles.popularRow}>
                  <Image
                    source={resolveMedia(item.image)}
                    style={styles.popularImg}
                  />
                  <View style={styles.popularBody}>
                    <Text style={styles.popularName} numberOfLines={1}>
                      {item.name}
                    </Text>
                    <Text style={styles.popularCat} numberOfLines={1}>
                      {item.category}
                    </Text>
                  </View>
                  <Text style={styles.popularPrice}>
                    ${item.price.toFixed(2)}
                  </Text>
                </View>
              ))}
            </View>
          </View>
        </View>
      </ScrollView>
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
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  kpiCard: {
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    minHeight: 102,
    justifyContent: "space-between",
  },
  kpiPrimary: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    borderColor: OWNER_COLORS.burgundy,
  },
  kpiTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  kpiLabel: {
    flex: 1,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    color: OWNER_COLORS.muted,
  },
  kpiLabelLight: {
    flex: 1,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
    color: OWNER_COLORS.champagne,
  },
  kpiValue: {
    fontSize: 22,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  kpiValueLight: {
    fontSize: 22,
    fontWeight: "800",
    color: OWNER_COLORS.white,
  },
  kpiFoot: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
  },
  kpiFootLight: {
    fontSize: 11,
    color: "rgba(250, 246, 240, 0.76)",
  },
  sectionCard: {
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 12,
  },
  sectionHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  linkText: {
    fontSize: 12,
    fontWeight: "700",
    color: OWNER_COLORS.red,
    flexShrink: 0,
  },
  branchList: {
    gap: 10,
  },
  branchListTablet: {
    flexDirection: "row",
  },
  branchRow: {
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 10,
  },
  branchTopRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  branchInfo: {
    flex: 1,
    minWidth: 0,
  },
  branchName: {
    fontSize: 14,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  branchAddress: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
    marginTop: 2,
  },
  statusChip: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    flexShrink: 0,
  },
  statusChipText: {
    fontSize: 10.5,
    fontWeight: "800",
  },
  pauseToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    borderRadius: 11,
    minHeight: 38,
    paddingHorizontal: 12,
    borderWidth: 1,
  },
  liveBtn: {
    backgroundColor: OWNER_COLORS.white,
    borderColor: "#FECACA",
  },
  resumeBtn: {
    backgroundColor: OWNER_COLORS.emeraldBg,
    borderColor: "#BBF7D0",
  },
  pauseToggleText: {
    fontSize: 12,
    fontWeight: "800",
  },
  emptyText: {
    fontSize: 13,
    color: OWNER_COLORS.muted,
    textAlign: "center",
    paddingVertical: 14,
  },
  orderList: {
    gap: 10,
  },
  orderCard: {
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 7,
  },
  orderTopRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 8,
  },
  orderLeft: {
    flex: 1,
    minWidth: 0,
  },
  orderNumber: {
    fontSize: 14,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  orderMeta: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
    marginTop: 2,
  },
  statusPill: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
    flexShrink: 0,
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: "800",
  },
  itemsSummary: {
    fontSize: 12,
    color: OWNER_COLORS.ink,
    lineHeight: 17,
  },
  orderActions: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  quickActionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: OWNER_COLORS.red,
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: 32,
  },
  quickActionText: {
    color: OWNER_COLORS.white,
    fontSize: 11,
    fontWeight: "800",
  },
  popularList: {
    gap: 8,
  },
  popularRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 12,
    padding: 8,
  },
  popularImg: {
    width: 42,
    height: 42,
    borderRadius: 10,
    flexShrink: 0,
  },
  popularBody: {
    flex: 1,
    minWidth: 0,
  },
  popularName: {
    fontSize: 13,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  popularCat: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
  },
  popularPrice: {
    fontSize: 13,
    fontWeight: "800",
    color: OWNER_COLORS.red,
    flexShrink: 0,
  },
});
