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
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={() => void refreshState(false)}
            tintColor={OWNER_COLORS.red}
          />
        }
      >
        {/* 2x2 Executive KPI Grid */}
        <View style={styles.kpiGrid}>
          <View style={[styles.kpiCard, styles.kpiPrimary]}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabelLight}>GROSS REVENUE</Text>
              <Ionicons
                name="cash-outline"
                size={16}
                color={OWNER_COLORS.champagne}
              />
            </View>
            <Text style={styles.kpiValueLight}>${totalSales.toFixed(2)}</Text>
            <Text style={styles.kpiFootLight}>
              Avg ticket ${avgOrder.toFixed(2)}
            </Text>
          </View>

          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>ACTIVE QUEUE</Text>
              <Ionicons
                name="flame-outline"
                size={16}
                color={OWNER_COLORS.red}
              />
            </View>
            <Text style={styles.kpiValue}>{activeOrderCount}</Text>
            <Text style={styles.kpiFoot}>
              {filteredOrders.length} total orders
            </Text>
          </View>

          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>DELIVERY / PICKUP</Text>
              <Ionicons
                name="bicycle-outline"
                size={16}
                color={OWNER_COLORS.sky}
              />
            </View>
            <Text style={styles.kpiValue}>
              {deliveryCount} / {pickupCount}
            </Text>
            <Text style={styles.kpiFoot}>
              {availableDrivers} drivers free now
            </Text>
          </View>

          <View style={styles.kpiCard}>
            <View style={styles.kpiTop}>
              <Text style={styles.kpiLabel}>CATERING LEADS</Text>
              <Ionicons
                name="sparkles-outline"
                size={16}
                color={OWNER_COLORS.amber}
              />
            </View>
            <Text style={styles.kpiValue}>{newCatering}</Text>
            <Text style={styles.kpiFoot}>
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

          <View style={styles.branchList}>
            {branches.map((branch) => {
              const paused = branch.isOrderingPaused;
              return (
                <View key={branch.id} style={styles.branchRow}>
                  <View style={styles.branchInfo}>
                    <Text style={styles.branchName}>{branch.shortName}</Text>
                    <Text style={styles.branchAddress} numberOfLines={1}>
                      {branch.address}
                    </Text>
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
                      name={paused ? "pause-circle" : "checkmark-circle"}
                      size={15}
                      color={paused ? OWNER_COLORS.danger : OWNER_COLORS.emerald}
                    />
                    <Text
                      style={[
                        styles.pauseToggleText,
                        {
                          color: paused
                            ? OWNER_COLORS.danger
                            : OWNER_COLORS.emerald,
                        },
                      ]}
                    >
                      {paused ? "Paused • Tap Resume" : "Accepting Orders"}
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
                      <View>
                        <Text style={styles.orderNumber}>
                          #{ord.orderNumber} • {ord.customerName}
                        </Text>
                        <Text style={styles.orderMeta}>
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
            <Text style={styles.sectionTitle}>Top Signatures ({menuItems.length} Menu Items)</Text>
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
                  <Text style={styles.popularCat}>{item.category}</Text>
                </View>
                <Text style={styles.popularPrice}>
                  ${item.price.toFixed(2)}
                </Text>
              </View>
            ))}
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
    padding: 16,
    paddingBottom: 28,
    gap: 14,
  },
  kpiGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  kpiCard: {
    width: "48.4%",
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 6,
  },
  kpiPrimary: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    borderColor: OWNER_COLORS.burgundy,
  },
  kpiTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  kpiLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: OWNER_COLORS.muted,
  },
  kpiLabelLight: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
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
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  linkText: {
    fontSize: 12,
    fontWeight: "700",
    color: OWNER_COLORS.red,
  },
  branchList: {
    gap: 10,
  },
  branchRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 10,
  },
  branchInfo: {
    flex: 1,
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
  pauseToggleBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 7,
    borderWidth: 1,
  },
  liveBtn: {
    backgroundColor: OWNER_COLORS.emeraldBg,
    borderColor: "#BBF7D0",
  },
  resumeBtn: {
    backgroundColor: OWNER_COLORS.dangerBg,
    borderColor: "#FECACA",
  },
  pauseToggleText: {
    fontSize: 11,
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
  },
  statusPillText: {
    fontSize: 10,
    fontWeight: "800",
  },
  itemsSummary: {
    fontSize: 12,
    color: OWNER_COLORS.ink,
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
    paddingHorizontal: 13,
    paddingVertical: 7,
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
    width: 40,
    height: 40,
    borderRadius: 10,
  },
  popularBody: {
    flex: 1,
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
  },
});
