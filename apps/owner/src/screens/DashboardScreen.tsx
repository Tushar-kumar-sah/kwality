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
import type { BranchId, OrderStatus } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { OwnerHeader } from "../components/OwnerHeader";
import { useOwnerApp } from "../context/OwnerAppContext";
import { useResponsive } from "../hooks/useResponsive";
import {
  BRANCH_BADGE_META,
  getBranchBadgeMeta,
  getStatusMeta,
  OWNER_COLORS,
} from "../theme/ownerTheme";
import type { OwnerTabParamList } from "../types/navigation";

const CLOSED_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
]);

const EXCLUDED_SALES_STATUSES: ReadonlySet<OrderStatus> = new Set([
  "CANCELLED",
  "REFUNDED",
]);

const SHOP_ORDER: ReadonlyArray<"california-ave" | "panama-ln"> = [
  "california-ave",
  "panama-ln",
];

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
    branchFilter,
    setBranchFilter,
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

  const allOrders = db?.orders ?? [];
  const branches = db?.branches ?? [];
  const drivers = db?.drivers ?? [];
  const enquiries = db?.cateringEnquiries ?? [];
  const menuItems = db?.menuItems ?? [];

  const totalAllOrders = allOrders.length;
  const totalAllActive = allOrders.filter(
    (o) => !CLOSED_STATUSES.has(o.status)
  ).length;

  const shopBreakdown = SHOP_ORDER.map((id) => {
    const ordersForShop = allOrders.filter((o) => o.branchId === id);
    const activeForShop = ordersForShop.filter(
      (o) => !CLOSED_STATUSES.has(o.status)
    ).length;
    const salesForShop = ordersForShop
      .filter((o) => !EXCLUDED_SALES_STATUSES.has(o.status))
      .reduce((sum, o) => sum + o.total, 0);
    return {
      meta: BRANCH_BADGE_META[id],
      count: ordersForShop.length,
      activeCount: activeForShop,
      sales: salesForShop,
    };
  });

  const calSharePct =
    totalAllOrders > 0
      ? Math.round((shopBreakdown[0].count / totalAllOrders) * 100)
      : 50;

  const handleSelectShop = (id: BranchId | "ALL") => {
    if (id === "ALL") {
      setBranchFilter("ALL");
      return;
    }
    setBranchFilter(branchFilter === id ? "ALL" : id);
  };

  const handleOpenShopOrders = (id: BranchId) => {
    setBranchFilter(id);
    navigation.navigate("Orders");
  };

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
          {/* Total Orders + 2-Location Shop Breakdown Card */}
          <View style={styles.sectionCard}>
            <View style={styles.shopCardHeader}>
              <View style={styles.shopCardTitleCol}>
                <Text style={styles.sectionTitle} numberOfLines={1}>
                  Orders by Location
                </Text>
                <Text style={styles.shopCardSub} numberOfLines={1}>
                  {totalAllOrders} total{" "}
                  {totalAllOrders === 1 ? "order" : "orders"} • {totalAllActive}{" "}
                  active across both shops
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => handleSelectShop("ALL")}
                activeOpacity={0.85}
                style={[
                  styles.totalPill,
                  branchFilter === "ALL" && styles.totalPillActive,
                ]}
              >
                <Text
                  style={[
                    styles.totalPillText,
                    branchFilter === "ALL" && styles.totalPillTextActive,
                  ]}
                  numberOfLines={1}
                >
                  All: {totalAllOrders}
                </Text>
              </TouchableOpacity>
            </View>

            <View style={styles.shopGrid}>
              {shopBreakdown.map(({ meta, count, activeCount, sales }) => {
                const selected = branchFilter === meta.id;
                return (
                  <TouchableOpacity
                    key={meta.id}
                    activeOpacity={0.86}
                    onPress={() => handleSelectShop(meta.id)}
                    style={[
                      styles.shopTile,
                      {
                        borderColor: selected ? meta.accent : meta.border,
                        backgroundColor: selected ? meta.bg : OWNER_COLORS.ivory,
                      },
                    ]}
                  >
                    <View style={styles.shopTileTop}>
                      <View
                        style={[
                          styles.shopDot,
                          { backgroundColor: meta.accent },
                        ]}
                      />
                      <Text
                        style={[
                          styles.shopTileName,
                          { color: selected ? meta.text : OWNER_COLORS.ink },
                        ]}
                        numberOfLines={1}
                      >
                        {isCompact ? meta.shortLabel : meta.label}
                      </Text>
                    </View>

                    <View style={styles.shopTileCountRow}>
                      <Text
                        style={[
                          styles.shopTileCount,
                          isCompact && { fontSize: 22 },
                          { color: meta.text },
                        ]}
                      >
                        {count}
                      </Text>
                      <Text style={styles.shopTileCountUnit} numberOfLines={1}>
                        {count === 1 ? "order" : "orders"}
                      </Text>
                    </View>

                    <View style={styles.shopTileStats}>
                      <View
                        style={[
                          styles.shopActivePill,
                          {
                            backgroundColor:
                              activeCount > 0 ? OWNER_COLORS.white : OWNER_COLORS.sand,
                            borderColor:
                              activeCount > 0 ? meta.border : OWNER_COLORS.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.shopActiveText,
                            {
                              color:
                                activeCount > 0 ? meta.text : OWNER_COLORS.muted,
                            },
                          ]}
                          numberOfLines={1}
                        >
                          {activeCount} active
                        </Text>
                      </View>
                      <Text style={styles.shopSalesText} numberOfLines={1}>
                        ${sales.toFixed(0)}
                      </Text>
                    </View>

                    <TouchableOpacity
                      onPress={() => handleOpenShopOrders(meta.id)}
                      activeOpacity={0.8}
                      hitSlop={{ top: 6, bottom: 6, left: 4, right: 4 }}
                      style={[
                        styles.shopTileFoot,
                        { borderTopColor: selected ? meta.border : OWNER_COLORS.border },
                      ]}
                    >
                      <Text
                        style={[styles.shopTileFootHint, { color: meta.text }]}
                        numberOfLines={1}
                      >
                        {selected ? "Filtering ✓" : "Tap to filter"}
                      </Text>
                      <Text
                        style={[styles.shopTileFootLink, { color: meta.accent }]}
                        numberOfLines={1}
                      >
                        Orders →
                      </Text>
                    </TouchableOpacity>
                  </TouchableOpacity>
                );
              })}
            </View>

            {totalAllOrders > 0 ? (
              <View style={styles.splitWrap}>
                <View style={styles.splitTrack}>
                  {shopBreakdown[0].count > 0 ? (
                    <View
                      style={{
                        flex: shopBreakdown[0].count,
                        backgroundColor: BRANCH_BADGE_META["california-ave"].accent,
                      }}
                    />
                  ) : null}
                  {shopBreakdown[1].count > 0 ? (
                    <View
                      style={{
                        flex: shopBreakdown[1].count,
                        backgroundColor: BRANCH_BADGE_META["panama-ln"].accent,
                      }}
                    />
                  ) : null}
                </View>
                <View style={styles.splitLegendRow}>
                  <Text style={styles.splitLegendText} numberOfLines={1}>
                    California {calSharePct}%
                  </Text>
                  <Text style={styles.splitLegendText} numberOfLines={1}>
                    Panama {100 - calSharePct}%
                  </Text>
                </View>
              </View>
            ) : null}
          </View>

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
              <View style={styles.incomingTitleRow}>
                <Text style={styles.sectionTitle} numberOfLines={1}>
                  Live Incoming Orders
                </Text>
                {branchFilter !== "ALL" ? (
                  <View
                    style={[
                      styles.shopBadgePill,
                      {
                        backgroundColor: getBranchBadgeMeta(branchFilter).bg,
                        borderColor: getBranchBadgeMeta(branchFilter).border,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.shopBadgeText,
                        { color: getBranchBadgeMeta(branchFilter).text },
                      ]}
                      numberOfLines={1}
                    >
                      {getBranchBadgeMeta(branchFilter).shortLabel}
                    </Text>
                  </View>
                ) : null}
              </View>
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
                  const branchMeta = getBranchBadgeMeta(ord.branchId);
                  const nextAction = NEXT_STEP_MAP[ord.status];

                  return (
                    <View key={ord.id} style={styles.orderCard}>
                      <View style={styles.orderTopRow}>
                        <View style={styles.orderLeft}>
                          <Text style={styles.orderNumber} numberOfLines={1}>
                            #{ord.orderNumber} • {ord.customerName}
                          </Text>
                          <View style={styles.orderBadgeMetaRow}>
                            <View
                              style={[
                                styles.shopBadgePill,
                                {
                                  backgroundColor: branchMeta.bg,
                                  borderColor: branchMeta.border,
                                },
                              ]}
                            >
                              <Ionicons
                                name="location"
                                size={10}
                                color={branchMeta.text}
                              />
                              <Text
                                style={[
                                  styles.shopBadgeText,
                                  { color: branchMeta.text },
                                ]}
                                numberOfLines={1}
                              >
                                {branchMeta.label}
                              </Text>
                            </View>
                            <Text style={styles.orderMetaInline} numberOfLines={1}>
                              {ord.orderType} • {ord.items.length} item(s) • $
                              {ord.total.toFixed(2)}
                            </Text>
                          </View>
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
  shopCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  shopCardTitleCol: {
    flex: 1,
    minWidth: 0,
    gap: 2,
  },
  shopCardSub: {
    fontSize: 11.5,
    color: OWNER_COLORS.muted,
  },
  totalPill: {
    borderRadius: 999,
    paddingHorizontal: 11,
    paddingVertical: 5,
    backgroundColor: OWNER_COLORS.cream,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    flexShrink: 0,
  },
  totalPillActive: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    borderColor: OWNER_COLORS.burgundyDark,
  },
  totalPillText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  totalPillTextActive: {
    color: OWNER_COLORS.champagne,
  },
  shopGrid: {
    flexDirection: "row",
    gap: 10,
  },
  shopTile: {
    flex: 1,
    minWidth: 0,
    borderRadius: 15,
    borderWidth: 1.5,
    padding: 11,
    gap: 8,
  },
  shopTileTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  shopDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    flexShrink: 0,
  },
  shopTileName: {
    flex: 1,
    minWidth: 0,
    fontSize: 12.5,
    fontWeight: "800",
  },
  shopTileCountRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: 5,
  },
  shopTileCount: {
    fontSize: 26,
    fontWeight: "900",
    lineHeight: 28,
  },
  shopTileCountUnit: {
    fontSize: 11.5,
    fontWeight: "700",
    color: OWNER_COLORS.muted,
  },
  shopTileStats: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 6,
  },
  shopActivePill: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    flexShrink: 1,
  },
  shopActiveText: {
    fontSize: 10,
    fontWeight: "800",
  },
  shopSalesText: {
    fontSize: 11.5,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
    flexShrink: 0,
  },
  shopTileFoot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    paddingTop: 7,
    gap: 4,
  },
  shopTileFootHint: {
    fontSize: 10,
    fontWeight: "700",
    flexShrink: 1,
  },
  shopTileFootLink: {
    fontSize: 10.5,
    fontWeight: "800",
    flexShrink: 0,
  },
  splitWrap: {
    gap: 4,
  },
  splitTrack: {
    flexDirection: "row",
    height: 6,
    borderRadius: 999,
    overflow: "hidden",
    backgroundColor: OWNER_COLORS.sand,
    gap: 2,
  },
  splitLegendRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  splitLegendText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: OWNER_COLORS.muted,
  },
  incomingTitleRow: {
    flex: 1,
    minWidth: 0,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  orderBadgeMetaRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 4,
  },
  shopBadgePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 3,
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 7,
    paddingVertical: 2,
    flexShrink: 0,
  },
  shopBadgeText: {
    fontSize: 10,
    fontWeight: "800",
  },
  orderMetaInline: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
    flexShrink: 1,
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
    fontSize: 16,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
    flexShrink: 1,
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
