import React from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import type { BranchId } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { useOwnerApp } from "../context/OwnerAppContext";
import { useResponsive } from "../hooks/useResponsive";
import { OWNER_COLORS } from "../theme/ownerTheme";

const BRANCH_OPTIONS: Array<{ id: BranchId | "ALL"; label: string }> = [
  { id: "ALL", label: "All Stores" },
  { id: "california-ave", label: "California Ave" },
  { id: "panama-ln", label: "Panama Lane" },
];

export function OwnerHeader({ title }: { title: string }) {
  const {
    branchFilter,
    setBranchFilter,
    syncing,
    mutating,
    realtimeStatus,
    refreshState,
    lastSyncedAt,
    lastError,
    clearError,
    signOut,
    adminSub,
  } = useOwnerApp();

  const { horizontalPadding, maxContainerWidth, isCompact } = useResponsive();

  const confirmSignOut = () => {
    Alert.alert("Sign Out", `Sign out from ${adminSub || "Owner Portal"}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: () => void signOut() },
    ]);
  };

  return (
    <SafeAreaView edges={["top", "left", "right"]} style={styles.safeTop}>
      <View
        style={[
          styles.headerContainer,
          {
            paddingHorizontal: horizontalPadding,
            maxWidth: maxContainerWidth,
            width: "100%",
            alignSelf: "center",
          },
        ]}
      >
        <View style={styles.topRow}>
          <View style={styles.brandGroup}>
            <Image
              source={resolveMedia("/images/kwality-logo.png")}
              style={[styles.logo, isCompact && { width: 38, height: 25 }]}
              resizeMode="contain"
            />
            <View style={styles.titleBlock}>
              <View style={styles.titleRow}>
                <Text
                  style={[styles.title, isCompact && { fontSize: 16 }]}
                  numberOfLines={1}
                >
                  {title}
                </Text>
                <View style={styles.liveBadge}>
                  <View
                    style={[
                      styles.liveDot,
                      {
                        backgroundColor:
                          realtimeStatus === "connected" ? "#4ADE80" : "#F59E0B",
                      },
                    ]}
                  />
                  <Text style={styles.liveText}>
                    {realtimeStatus === "connected" ? "LIVE WS" : "OWNER"}
                  </Text>
                </View>
              </View>
              <Text style={styles.subtitle} numberOfLines={1}>
                {lastSyncedAt ? `Synced ${lastSyncedAt}` : "Kwality Central"}
              </Text>
            </View>
          </View>

          <View style={styles.actionGroup}>
            <TouchableOpacity
              onPress={() => void refreshState(false)}
              activeOpacity={0.8}
              style={styles.iconBtn}
              accessibilityLabel="Sync data"
            >
              {syncing || mutating ? (
                <ActivityIndicator size="small" color={OWNER_COLORS.champagne} />
              ) : (
                <Ionicons
                  name="refresh"
                  size={17}
                  color={OWNER_COLORS.champagne}
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={confirmSignOut}
              activeOpacity={0.8}
              style={styles.iconBtn}
              accessibilityLabel="Sign Out"
            >
              <Ionicons
                name="log-out-outline"
                size={17}
                color={OWNER_COLORS.champagne}
              />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
          style={styles.filterScroll}
        >
          {BRANCH_OPTIONS.map((opt) => {
            const active = branchFilter === opt.id;
            return (
              <TouchableOpacity
                key={opt.id}
                onPress={() => setBranchFilter(opt.id)}
                activeOpacity={0.8}
                style={[styles.branchChip, active && styles.branchChipActive]}
              >
                <Text
                  style={[
                    styles.branchChipText,
                    active && styles.branchChipTextActive,
                  ]}
                  numberOfLines={1}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>

        {lastError ? (
          <TouchableOpacity
            onPress={clearError}
            activeOpacity={0.85}
            style={styles.errorBanner}
          >
            <Ionicons
              name="alert-circle"
              size={15}
              color={OWNER_COLORS.danger}
            />
            <Text style={styles.errorText} numberOfLines={2}>
              {lastError}
            </Text>
            <Ionicons name="close" size={14} color={OWNER_COLORS.danger} />
          </TouchableOpacity>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeTop: {
    backgroundColor: OWNER_COLORS.burgundyDark,
  },
  headerContainer: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    paddingTop: 8,
    paddingBottom: 12,
    gap: 10,
  },
  topRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  brandGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    flex: 1,
    minWidth: 0,
  },
  titleBlock: {
    flex: 1,
    minWidth: 0,
  },
  logo: {
    width: 44,
    height: 28,
    flexShrink: 0,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  title: {
    color: OWNER_COLORS.ivory,
    fontSize: 18,
    fontWeight: "800",
    letterSpacing: -0.3,
    flexShrink: 1,
  },
  liveBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: "rgba(234, 209, 150, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(234, 209, 150, 0.35)",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
    flexShrink: 0,
  },
  liveDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: "#4ADE80",
  },
  liveText: {
    color: OWNER_COLORS.champagne,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  subtitle: {
    color: "rgba(250, 246, 240, 0.72)",
    fontSize: 11,
    marginTop: 1,
  },
  actionGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    flexShrink: 0,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  filterScroll: {
    flexGrow: 0,
  },
  filterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  branchChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.09)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.12)",
  },
  branchChipActive: {
    backgroundColor: OWNER_COLORS.red,
    borderColor: OWNER_COLORS.champagne,
  },
  branchChipText: {
    color: "rgba(250,246,240,0.8)",
    fontSize: 12,
    fontWeight: "700",
  },
  branchChipTextActive: {
    color: OWNER_COLORS.white,
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: OWNER_COLORS.dangerBg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: {
    flex: 1,
    color: OWNER_COLORS.danger,
    fontSize: 11,
    fontWeight: "600",
  },
});
