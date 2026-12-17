import React, { useState } from "react";
import {
  Alert,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { CateringEnquiry } from "@kwality/shared";
import { OwnerHeader } from "../components/OwnerHeader";
import {
  detectLocalApiUrl,
  PRODUCTION_API_URL,
  useOwnerApp,
} from "../context/OwnerAppContext";
import { useResponsive } from "../hooks/useResponsive";
import { OWNER_COLORS } from "../theme/ownerTheme";

type HubSection =
  | "branches"
  | "catering"
  | "promos"
  | "payments"
  | "customers"
  | "staff";

const HUB_TABS: Array<{ id: HubSection; label: string }> = [
  { id: "branches", label: "Branches" },
  { id: "catering", label: "Catering" },
  { id: "promos", label: "Promotions" },
  { id: "payments", label: "Payments" },
  { id: "customers", label: "Customers" },
  { id: "staff", label: "Staff & Settings" },
];

const CATERING_STATUSES: CateringEnquiry["status"][] = [
  "NEW",
  "CONTACTED",
  "QUOTED",
  "CONFIRMED",
  "ARCHIVED",
];

export function OperationsScreen() {
  const {
    db,
    filteredOrders,
    syncing,
    mutating,
    refreshState,
    mutate,
    adminSub,
    apiBaseUrl,
    serverPreset,
    customUrl,
    setServerConfig,
    signOut,
  } = useOwnerApp();

  const { horizontalPadding, maxContainerWidth, isTablet } = useResponsive();

  const [section, setSection] = useState<HubSection>("branches");
  const [urlDraft, setUrlDraft] = useState(customUrl);

  const branches = db?.branches ?? [];
  const enquiries = db?.cateringEnquiries ?? [];
  const coupons = db?.coupons ?? [];
  const customers = db?.customers ?? [];
  const staff = db?.staff ?? [];

  const confirmRefund = (orderId: string, orderNumber: string, total: number) => {
    Alert.alert(
      "Issue Refund",
      `Mark Order #${orderNumber} ($${total.toFixed(2)}) as REFUNDED in Kwality system?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Issue Refund",
          style: "destructive",
          onPress: () =>
            void mutate({
              action: "UPDATE_ORDER_STATUS",
              orderId,
              status: "REFUNDED",
            }),
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <OwnerHeader title="Operations" />

      <View
        style={[
          styles.tabStripOuter,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={[styles.tabScroll, { maxWidth: maxContainerWidth }]}
          contentContainerStyle={styles.tabStrip}
        >
          {HUB_TABS.map((tab) => {
            const active = section === tab.id;
            return (
              <TouchableOpacity
                key={tab.id}
                onPress={() => setSection(tab.id)}
                style={[styles.hubChip, active && styles.hubChipActive]}
              >
                <Text
                  style={[styles.hubChipText, active && styles.hubChipTextActive]}
                  numberOfLines={1}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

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
          {section === "branches" ? (
            <View style={[styles.listGap, isTablet && styles.twoColRow]}>
              {branches.map((branch) => {
                const paused = branch.isOrderingPaused;
                return (
                  <View
                    key={branch.id}
                    style={[styles.card, isTablet && { flex: 1 }]}
                  >
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {branch.name}
                      </Text>
                      <View
                        style={[
                          styles.pill,
                          {
                            backgroundColor: paused
                              ? OWNER_COLORS.dangerBg
                              : OWNER_COLORS.emeraldBg,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.pillText,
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

                    <Text style={styles.metaText}>
                      {branch.address}, {branch.cityStateZip}
                    </Text>
                    <Text style={styles.metaText}>Phone: {branch.phone}</Text>
                    <Text style={styles.metaText}>Hours: {branch.hours}</Text>
                    <Text style={styles.metaText}>
                      Delivery: {branch.deliveryRadiusMiles} mi radius • $
                      {branch.deliveryFee.toFixed(2)} fee
                    </Text>

                    <TouchableOpacity
                      disabled={mutating}
                      onPress={() =>
                        void mutate({
                          action: "TOGGLE_BRANCH_PAUSE",
                          branchId: branch.id,
                        })
                      }
                      style={[
                        styles.primaryBtn,
                        {
                          backgroundColor: paused
                            ? OWNER_COLORS.emerald
                            : OWNER_COLORS.red,
                        },
                      ]}
                    >
                      <Ionicons
                        name={paused ? "play-circle" : "pause-circle"}
                        size={16}
                        color={OWNER_COLORS.white}
                      />
                      <Text style={styles.primaryBtnText}>
                        {paused
                          ? "Resume Online Ordering"
                          : "Pause Online Ordering"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>
          ) : null}

          {section === "catering" ? (
            <View style={styles.listGap}>
              {enquiries.length === 0 ? (
                <Text style={styles.emptyText}>No catering enquiries yet.</Text>
              ) : (
                enquiries.map((enq) => (
                  <View key={enq.id} style={styles.card}>
                    <View style={styles.rowBetween}>
                      <Text style={styles.cardTitle} numberOfLines={1}>
                        {enq.customerName}
                      </Text>
                      <Text style={styles.redBadge}>{enq.guestCount} guests</Text>
                    </View>
                    <Text style={styles.metaText}>
                      {enq.eventType} • {enq.eventDate}
                    </Text>
                    <Text style={styles.metaText}>
                      {enq.phone} • {enq.email}
                    </Text>
                    {enq.notes ? (
                      <Text style={styles.noteText}>“{enq.notes}”</Text>
                    ) : null}

                    <View style={styles.statusRow}>
                      {CATERING_STATUSES.map((st) => {
                        const active = enq.status === st;
                        return (
                          <TouchableOpacity
                            key={st}
                            disabled={mutating || active}
                            onPress={() =>
                              void mutate({
                                action: "UPDATE_CATERING_STATUS",
                                enquiryId: enq.id,
                                status: st,
                              })
                            }
                            style={[
                              styles.miniStatusBtn,
                              active && styles.miniStatusBtnActive,
                            ]}
                          >
                            <Text
                              style={[
                                styles.miniStatusText,
                                active && styles.miniStatusTextActive,
                              ]}
                            >
                              {st}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ))
              )}
            </View>
          ) : null}

          {section === "promos" ? (
            <View style={styles.listGap}>
              {coupons.map((cpn) => (
                <View key={cpn.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <View style={styles.leftCol}>
                      <Text style={styles.promoCode}>{cpn.code}</Text>
                      <Text style={styles.cardTitle}>{cpn.description}</Text>
                      <Text style={styles.metaText}>
                        Branch: {cpn.branchId} • Used {cpn.usageCount} time(s)
                      </Text>
                    </View>
                    <TouchableOpacity
                      disabled={mutating}
                      onPress={() =>
                        void mutate({ action: "TOGGLE_COUPON", couponId: cpn.id })
                      }
                      style={[
                        styles.pillBtn,
                        {
                          backgroundColor: cpn.active
                            ? OWNER_COLORS.emerald
                            : OWNER_COLORS.sand,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.pillBtnText,
                          {
                            color: cpn.active
                              ? OWNER_COLORS.white
                              : OWNER_COLORS.ink,
                          },
                        ]}
                      >
                        {cpn.active ? "Active" : "Paused"}
                      </Text>
                    </TouchableOpacity>
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {section === "payments" ? (
            <View style={styles.listGap}>
              {filteredOrders.map((ord) => (
                <View key={ord.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      #{ord.orderNumber} • {ord.customerName}
                    </Text>
                    <Text style={styles.amountText}>
                      ${ord.total.toFixed(2)}
                    </Text>
                  </View>
                  <Text
                    style={styles.monoText}
                    numberOfLines={1}
                    ellipsizeMode="middle"
                  >
                    {ord.paymentIntentId}
                  </Text>
                  <View style={styles.rowBetween}>
                    <View style={styles.neutralPill}>
                      <Text style={styles.neutralPillText}>
                        {ord.paymentStatus}
                      </Text>
                    </View>
                    {ord.paymentStatus === "PAID" ? (
                      <TouchableOpacity
                        disabled={mutating}
                        onPress={() =>
                          confirmRefund(ord.id, ord.orderNumber, ord.total)
                        }
                        style={styles.refundBtn}
                      >
                        <Text style={styles.refundBtnText}>Issue Refund</Text>
                      </TouchableOpacity>
                    ) : null}
                  </View>
                </View>
              ))}
            </View>
          ) : null}

          {section === "customers" ? (
            <View style={styles.listGap}>
              {customers.map((cust) => (
                <View key={cust.id} style={styles.card}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.cardTitle} numberOfLines={1}>
                      {cust.name}
                    </Text>
                    <Text style={styles.amountText}>
                      ${cust.totalSpent.toFixed(2)}
                    </Text>
                  </View>
                  <Text style={styles.metaText} numberOfLines={1}>
                    {cust.phone} • {cust.email}
                  </Text>
                  <Text style={styles.metaText}>
                    {cust.totalOrders} orders •{" "}
                    {cust.savedAddresses[0] ?? "No saved address"}
                  </Text>
                </View>
              ))}
            </View>
          ) : null}

          {section === "staff" ? (
            <View style={styles.listGap}>
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  Staff & Permissions ({staff.length})
                </Text>
                <View style={styles.listGap}>
                  {staff.map((st) => (
                    <View key={st.id} style={styles.staffRow}>
                      <View style={styles.leftCol}>
                        <Text style={styles.staffName} numberOfLines={1}>
                          {st.name}
                        </Text>
                        <Text style={styles.metaText} numberOfLines={1}>
                          {st.email} • {st.branchAccess}
                        </Text>
                      </View>
                      <View style={styles.roleBadge}>
                        <Text style={styles.roleBadgeText}>{st.role}</Text>
                      </View>
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.card}>
                <Text style={styles.cardTitle}>Owner Connection & Session</Text>
                <Text style={styles.metaText}>
                  Signed in as: {adminSub || "Owner"}
                </Text>
                <Text style={styles.metaText} numberOfLines={1}>
                  Connected to: {apiBaseUrl}
                </Text>

                <View style={styles.presetRow}>
                  <TouchableOpacity
                    onPress={() => void setServerConfig("production")}
                    style={[
                      styles.presetBtn,
                      serverPreset === "production" && styles.presetBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        serverPreset === "production" && styles.presetTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      Live Site
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void setServerConfig("local")}
                    style={[
                      styles.presetBtn,
                      serverPreset === "local" && styles.presetBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        serverPreset === "local" && styles.presetTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      Local Dev
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => void setServerConfig("custom", urlDraft)}
                    style={[
                      styles.presetBtn,
                      serverPreset === "custom" && styles.presetBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        serverPreset === "custom" && styles.presetTextActive,
                      ]}
                      numberOfLines={1}
                    >
                      Custom
                    </Text>
                  </TouchableOpacity>
                </View>

                {serverPreset === "custom" ? (
                  <View style={styles.customRow}>
                    <TextInput
                      value={urlDraft}
                      onChangeText={setUrlDraft}
                      placeholder={PRODUCTION_API_URL}
                      autoCapitalize="none"
                      style={styles.customInput}
                    />
                    <TouchableOpacity
                      onPress={() => void setServerConfig("custom", urlDraft)}
                      style={styles.saveUrlBtn}
                    >
                      <Text style={styles.saveUrlText}>Save</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={styles.metaText} numberOfLines={1}>
                    Target:{" "}
                    {serverPreset === "production"
                      ? PRODUCTION_API_URL
                      : detectLocalApiUrl()}
                  </Text>
                )}

                <TouchableOpacity
                  onPress={() => void signOut()}
                  style={styles.signOutBtn}
                >
                  <Ionicons
                    name="log-out-outline"
                    size={16}
                    color={OWNER_COLORS.white}
                  />
                  <Text style={styles.signOutBtnText}>
                    Sign Out of Owner App
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ) : null}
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
  tabStripOuter: {
    paddingTop: 10,
    paddingBottom: 4,
  },
  tabScroll: {
    width: "100%",
    alignSelf: "center",
    flexGrow: 0,
  },
  tabStrip: {
    alignItems: "center",
    gap: 8,
  },
  hubChip: {
    paddingHorizontal: 13,
    minHeight: 34,
    justifyContent: "center",
    borderRadius: 999,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  hubChipActive: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    borderColor: OWNER_COLORS.burgundyDark,
  },
  hubChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  hubChipTextActive: {
    color: OWNER_COLORS.champagne,
  },
  scroll: {
    paddingTop: 12,
    paddingBottom: 30,
  },
  containerFrame: {
    width: "100%",
    alignSelf: "center",
  },
  listGap: {
    gap: 10,
  },
  twoColRow: {
    flexDirection: "row",
  },
  card: {
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 18,
    padding: 14,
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
  cardTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
    flex: 1,
    minWidth: 0,
  },
  metaText: {
    fontSize: 12,
    color: OWNER_COLORS.muted,
    lineHeight: 17,
  },
  noteText: {
    fontSize: 12,
    fontStyle: "italic",
    color: OWNER_COLORS.ink,
    backgroundColor: OWNER_COLORS.ivory,
    padding: 8,
    borderRadius: 10,
  },
  pill: {
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexShrink: 0,
  },
  pillText: {
    fontSize: 11,
    fontWeight: "800",
  },
  primaryBtn: {
    marginTop: 4,
    borderRadius: 12,
    minHeight: 42,
    paddingHorizontal: 14,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  primaryBtnText: {
    color: OWNER_COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },
  emptyText: {
    textAlign: "center",
    color: OWNER_COLORS.muted,
    marginTop: 28,
  },
  redBadge: {
    fontSize: 11,
    fontWeight: "800",
    color: OWNER_COLORS.red,
    flexShrink: 0,
  },
  statusRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 6,
    marginTop: 2,
  },
  miniStatusBtn: {
    paddingHorizontal: 10,
    minHeight: 32,
    justifyContent: "center",
    borderRadius: 8,
    backgroundColor: OWNER_COLORS.ivory,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  miniStatusBtnActive: {
    backgroundColor: OWNER_COLORS.red,
    borderColor: OWNER_COLORS.red,
  },
  miniStatusText: {
    fontSize: 10,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  miniStatusTextActive: {
    color: OWNER_COLORS.white,
  },
  promoCode: {
    fontSize: 13,
    fontWeight: "800",
    color: OWNER_COLORS.red,
    letterSpacing: 0.6,
  },
  pillBtn: {
    borderRadius: 999,
    paddingHorizontal: 14,
    minHeight: 34,
    justifyContent: "center",
    flexShrink: 0,
  },
  pillBtnText: {
    fontSize: 12,
    fontWeight: "800",
  },
  amountText: {
    fontSize: 15,
    fontWeight: "800",
    color: OWNER_COLORS.red,
    flexShrink: 0,
  },
  monoText: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
  },
  neutralPill: {
    backgroundColor: OWNER_COLORS.cream,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  neutralPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  refundBtn: {
    backgroundColor: OWNER_COLORS.dangerBg,
    borderRadius: 999,
    paddingHorizontal: 12,
    minHeight: 30,
    justifyContent: "center",
    flexShrink: 0,
  },
  refundBtnText: {
    fontSize: 11,
    fontWeight: "800",
    color: OWNER_COLORS.danger,
  },
  staffRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 12,
    padding: 10,
  },
  staffName: {
    fontSize: 13,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  roleBadge: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
    flexShrink: 0,
  },
  roleBadgeText: {
    color: OWNER_COLORS.champagne,
    fontSize: 10,
    fontWeight: "800",
  },
  presetRow: {
    flexDirection: "row",
    gap: 6,
    marginTop: 4,
  },
  presetBtn: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.ivory,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  presetBtnActive: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    borderColor: OWNER_COLORS.burgundyDark,
  },
  presetText: {
    fontSize: 11,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  presetTextActive: {
    color: OWNER_COLORS.champagne,
  },
  customRow: {
    flexDirection: "row",
    gap: 6,
  },
  customInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: OWNER_COLORS.ivory,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    color: OWNER_COLORS.ink,
    paddingVertical: 0,
  },
  saveUrlBtn: {
    backgroundColor: OWNER_COLORS.red,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 38,
    justifyContent: "center",
    alignItems: "center",
  },
  saveUrlText: {
    color: OWNER_COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  signOutBtn: {
    marginTop: 6,
    backgroundColor: OWNER_COLORS.red,
    borderRadius: 12,
    minHeight: 44,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  signOutBtnText: {
    color: OWNER_COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },
});
