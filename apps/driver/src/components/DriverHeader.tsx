import React from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useDriverApp } from "../context/DriverAppContext";
import { DRIVER_COLORS } from "../theme/driverTheme";

export function DriverHeader({ title }: { title: string }) {
  const {
    driver,
    syncing,
    mutating,
    realtimeStatus,
    refreshState,
    mutate,
    lastSyncedAt,
    lastError,
    clearError,
    signOut,
  } = useDriverApp();

  const isBusy = driver?.status === "BUSY";
  const isAvailable = driver?.status === "AVAILABLE";

  const handleToggleShift = () => {
    if (!driver) return;
    if (isBusy) {
      Alert.alert(
        "Active Delivery in Progress",
        "Complete your assigned delivery before switching offline."
      );
      return;
    }
    void mutate({
      action: "TOGGLE_AVAILABILITY",
      status: isAvailable ? "OFFLINE" : "AVAILABLE",
    });
  };

  const confirmSignOut = () => {
    Alert.alert("Sign Out", `End session for ${driver?.name || "Driver"}?`, [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: () => void signOut() },
    ]);
  };

  return (
    <SafeAreaView edges={["top"]} style={styles.safeTop}>
      <View style={styles.container}>
        <View style={styles.topRow}>
          <View style={styles.leftGroup}>
            <Image
              source={require("../../assets/images/kwality-logo.png")}
              style={styles.logo}
              resizeMode="contain"
            />
            <View>
              <Text style={styles.title}>{title}</Text>
              <Text style={styles.sub}>
                {driver?.name || "Driver"}
                {realtimeStatus === "connected"
                  ? " • Live"
                  : lastSyncedAt
                  ? ` • ${lastSyncedAt}`
                  : ""}
              </Text>
            </View>
          </View>

          <View style={styles.rightGroup}>
            <TouchableOpacity
              disabled={mutating || !driver}
              onPress={handleToggleShift}
              activeOpacity={0.85}
              style={[
                styles.statusPill,
                isBusy
                  ? styles.pillBusy
                  : isAvailable
                  ? styles.pillOnline
                  : styles.pillOffline,
              ]}
            >
              <View
                style={[
                  styles.statusDot,
                  {
                    backgroundColor: isBusy
                      ? "#F59E0B"
                      : isAvailable
                      ? "#4ADE80"
                      : "#9CA3AF",
                  },
                ]}
              />
              <Text style={styles.statusText}>
                {isBusy ? "ON RUN" : isAvailable ? "ONLINE" : "OFFLINE"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => void refreshState(false)}
              style={styles.iconBtn}
              accessibilityLabel="Sync deliveries"
            >
              {syncing || mutating ? (
                <ActivityIndicator size="small" color={DRIVER_COLORS.champagne} />
              ) : (
                <Ionicons
                  name="refresh"
                  size={17}
                  color={DRIVER_COLORS.champagne}
                />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={confirmSignOut}
              style={styles.iconBtn}
              accessibilityLabel="Sign Out"
            >
              <Ionicons
                name="log-out-outline"
                size={17}
                color={DRIVER_COLORS.champagne}
              />
            </TouchableOpacity>
          </View>
        </View>

        {lastError ? (
          <TouchableOpacity onPress={clearError} style={styles.errorBanner}>
            <Ionicons
              name="alert-circle"
              size={15}
              color={DRIVER_COLORS.danger}
            />
            <Text style={styles.errorText} numberOfLines={2}>
              {lastError}
            </Text>
            <Ionicons name="close" size={14} color={DRIVER_COLORS.danger} />
          </TouchableOpacity>
        ) : null}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeTop: {
    backgroundColor: DRIVER_COLORS.burgundyDark,
  },
  container: {
    backgroundColor: DRIVER_COLORS.burgundyDark,
    paddingHorizontal: 16,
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
  leftGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    flex: 1,
  },
  logo: {
    width: 42,
    height: 28,
  },
  title: {
    color: DRIVER_COLORS.ivory,
    fontSize: 17,
    fontWeight: "800",
  },
  sub: {
    color: "rgba(250, 246, 240, 0.72)",
    fontSize: 11,
  },
  rightGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
  },
  statusPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderWidth: 1,
  },
  pillOnline: {
    backgroundColor: "rgba(21, 128, 61, 0.25)",
    borderColor: "rgba(74, 222, 128, 0.5)",
  },
  pillBusy: {
    backgroundColor: "rgba(180, 83, 9, 0.35)",
    borderColor: "rgba(245, 158, 11, 0.6)",
  },
  pillOffline: {
    backgroundColor: "rgba(255,255,255,0.08)",
    borderColor: "rgba(255,255,255,0.2)",
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  statusText: {
    color: DRIVER_COLORS.ivory,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.6,
  },
  iconBtn: {
    width: 34,
    height: 34,
    borderRadius: 11,
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.14)",
    alignItems: "center",
    justifyContent: "center",
  },
  errorBanner: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: DRIVER_COLORS.dangerBg,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  errorText: {
    flex: 1,
    color: DRIVER_COLORS.danger,
    fontSize: 11,
    fontWeight: "600",
  },
});
