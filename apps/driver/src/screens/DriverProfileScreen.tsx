import React, { useState } from "react";
import {
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DriverHeader } from "../components/DriverHeader";
import {
  detectLocalApiUrl,
  PRODUCTION_API_URL,
  useDriverApp,
} from "../context/DriverAppContext";
import { DRIVER_COLORS } from "../theme/driverTheme";

export function DriverProfileScreen() {
  const {
    driver,
    state,
    apiBaseUrl,
    serverPreset,
    customUrl,
    setServerConfig,
    mutating,
    mutate,
    signOut,
  } = useDriverApp();

  const [urlDraft, setUrlDraft] = useState(customUrl);

  const homeBranch = state?.branches.find((b) => b.id === driver?.branchId);
  const isAvailable = driver?.status === "AVAILABLE";

  const confirmSignOut = () => {
    Alert.alert("Sign Out", "Sign out of Kwality Driver App?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign Out", style: "destructive", onPress: () => void signOut() },
    ]);
  };

  return (
    <View style={styles.root}>
      <DriverHeader title="Driver Profile" />

      <ScrollView contentContainerStyle={styles.scroll}>
        {/* Driver Identity Card */}
        <View style={styles.card}>
          <View style={styles.rowBetween}>
            <View>
              <Text style={styles.name}>{driver?.name || "Driver"}</Text>
              <Text style={styles.sub}>
                ID: {driver?.id} • {driver?.phone}
              </Text>
            </View>
            <View style={styles.verifiedBadge}>
              <Ionicons
                name="checkmark-circle"
                size={14}
                color={DRIVER_COLORS.emerald}
              />
              <Text style={styles.verifiedText}>
                {driver?.verified ? "Verified" : "Pending"}
              </Text>
            </View>
          </View>

          <View style={styles.infoBox}>
            <Text style={styles.infoLine}>
              <Text style={styles.bold}>Home Branch: </Text>
              {homeBranch?.name || driver?.branchId}
            </Text>
            <Text style={styles.infoLine}>
              <Text style={styles.bold}>Vehicle: </Text>
              {driver?.vehicle}
            </Text>
            <Text style={styles.infoLine}>
              <Text style={styles.bold}>License Plate: </Text>
              {driver?.licensePlate}
            </Text>
          </View>

          <TouchableOpacity
            disabled={mutating || driver?.status === "BUSY"}
            onPress={() =>
              void mutate({
                action: "TOGGLE_AVAILABILITY",
                status: isAvailable ? "OFFLINE" : "AVAILABLE",
              })
            }
            style={[
              styles.shiftBtn,
              {
                backgroundColor: isAvailable
                  ? DRIVER_COLORS.muted
                  : DRIVER_COLORS.emerald,
              },
            ]}
          >
            <Ionicons
              name={isAvailable ? "moon-outline" : "flash"}
              size={16}
              color={DRIVER_COLORS.white}
            />
            <Text style={styles.shiftBtnText}>
              {driver?.status === "BUSY"
                ? "Active Delivery In Progress"
                : isAvailable
                ? "Switch Shift Offline"
                : "Go Online for Deliveries"}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Connection Settings */}
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Server Connection</Text>
          <Text style={styles.sub}>Connected: {apiBaseUrl}</Text>

          <View style={styles.presetRow}>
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
              >
                Local Dev
              </Text>
            </TouchableOpacity>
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
              >
                Live Site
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
            <Text style={styles.sub}>
              Target:{" "}
              {serverPreset === "production"
                ? PRODUCTION_API_URL
                : detectLocalApiUrl()}
            </Text>
          )}

          <TouchableOpacity onPress={confirmSignOut} style={styles.signOutBtn}>
            <Ionicons
              name="log-out-outline"
              size={16}
              color={DRIVER_COLORS.white}
            />
            <Text style={styles.signOutText}>Sign Out</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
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
  card: {
    backgroundColor: DRIVER_COLORS.white,
    borderRadius: 20,
    padding: 16,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    gap: 10,
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  name: {
    fontSize: 18,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
  },
  sub: {
    fontSize: 12,
    color: DRIVER_COLORS.muted,
  },
  verifiedBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: DRIVER_COLORS.emeraldBg,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  verifiedText: {
    fontSize: 11,
    fontWeight: "800",
    color: DRIVER_COLORS.emerald,
  },
  infoBox: {
    backgroundColor: DRIVER_COLORS.ivory,
    borderRadius: 12,
    padding: 12,
    gap: 5,
  },
  infoLine: {
    fontSize: 12.5,
    color: DRIVER_COLORS.ink,
  },
  bold: {
    fontWeight: "800",
  },
  shiftBtn: {
    borderRadius: 13,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  shiftBtnText: {
    color: DRIVER_COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
  },
  presetRow: {
    flexDirection: "row",
    gap: 6,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: DRIVER_COLORS.ivory,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    alignItems: "center",
  },
  presetBtnActive: {
    backgroundColor: DRIVER_COLORS.burgundyDark,
    borderColor: DRIVER_COLORS.burgundyDark,
  },
  presetText: {
    fontSize: 11,
    fontWeight: "700",
    color: DRIVER_COLORS.ink,
  },
  presetTextActive: {
    color: DRIVER_COLORS.champagne,
  },
  customRow: {
    flexDirection: "row",
    gap: 6,
  },
  customInput: {
    flex: 1,
    backgroundColor: DRIVER_COLORS.ivory,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    color: DRIVER_COLORS.ink,
  },
  saveUrlBtn: {
    backgroundColor: DRIVER_COLORS.red,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  saveUrlText: {
    color: DRIVER_COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  signOutBtn: {
    marginTop: 4,
    backgroundColor: DRIVER_COLORS.red,
    borderRadius: 13,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  signOutText: {
    color: DRIVER_COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },
});
