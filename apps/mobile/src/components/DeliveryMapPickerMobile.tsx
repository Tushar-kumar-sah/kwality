import React, { useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { Branch, BranchId } from "@kwality/shared";
import { KWALITY_COLORS } from "../theme/kwalityTheme";

export interface DeliveryMapPickerMobileProps {
  branches: Branch[];
  activeBranchId: BranchId;
  selectedLat: number | null;
  selectedLng: number | null;
  resolvingAddress: boolean;
  onPickCoords: (lat: number, lng: number) => void;
}

export function DeliveryMapPickerMobile({
  branches,
  activeBranchId,
  selectedLat,
  selectedLng,
  resolvingAddress,
  onPickCoords,
}: DeliveryMapPickerMobileProps) {
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const activeBranch =
    branches.find((b) => b.id === activeBranchId) ?? branches[0];

  const handleUseCurrentLocation = () => {
    const nav =
      typeof navigator !== "undefined" ? navigator : undefined;
    if (!nav?.geolocation) {
      setGpsError(
        "GPS is not available here. Enter your street address above or open on iOS/Android to drop a map pin."
      );
      return;
    }
    setGpsError(null);
    setLocating(true);
    nav.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onPickCoords(lat, lng);
      },
      () => {
        setLocating(false);
        setGpsError(
          "Location permission denied. Allow location access or type your street address above."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTextWrap}>
          <Ionicons name="location" size={14} color={KWALITY_COLORS.red} />
          <Text style={styles.headerText}>
            Use GPS or type your address to verify your delivery zone
          </Text>
        </View>
        <TouchableOpacity
          onPress={handleUseCurrentLocation}
          disabled={locating}
          accessibilityRole="button"
          accessibilityLabel="Use my current GPS location for delivery"
          style={styles.gpsBtn}
        >
          {locating ? (
            <ActivityIndicator size="small" color={KWALITY_COLORS.champagne} />
          ) : (
            <Ionicons
              name="locate"
              size={13}
              color={KWALITY_COLORS.champagne}
            />
          )}
          <Text style={styles.gpsBtnText}>
            {locating ? "Locating..." : "Use My Location"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.webPlaceholder}>
        <Ionicons name="map-outline" size={28} color={KWALITY_COLORS.burgundy} />
        <Text style={styles.webPlaceholderTitle}>
          Interactive pin map available on iOS &amp; Android
        </Text>
        <Text style={styles.webPlaceholderSub}>
          Active zone: {activeBranch.shortName} ({activeBranch.deliveryRadiusMiles}{" "}
          mi radius). Tap &ldquo;Use My Location&rdquo; or search your street
          address above.
        </Text>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerHint}>
          Delivery zone checked against {activeBranch.shortName}
        </Text>
        {resolvingAddress ? (
          <View style={styles.statusInline}>
            <ActivityIndicator size="small" color={KWALITY_COLORS.red} />
            <Text style={styles.statusLoading}>Finding address...</Text>
          </View>
        ) : selectedLat !== null && selectedLng !== null ? (
          <Text style={styles.statusSet}>Exact pin set ✓</Text>
        ) : (
          <Text style={styles.footerHint}>No pin placed yet</Text>
        )}
      </View>

      {gpsError ? (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {gpsError}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    backgroundColor: KWALITY_COLORS.ivory,
    overflow: "hidden",
  },
  header: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: KWALITY_COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: KWALITY_COLORS.border,
    gap: 8,
  },
  headerTextWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  gpsBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: KWALITY_COLORS.burgundyDark,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  gpsBtnText: {
    color: KWALITY_COLORS.champagne,
    fontSize: 11,
    fontWeight: "800",
  },
  webPlaceholder: {
    height: 150,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 20,
    gap: 6,
  },
  webPlaceholderTitle: {
    fontSize: 13,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
    textAlign: "center",
  },
  webPlaceholderSub: {
    fontSize: 11,
    color: KWALITY_COLORS.muted,
    textAlign: "center",
    lineHeight: 16,
  },
  footer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: KWALITY_COLORS.white,
    borderTopWidth: 1,
    borderTopColor: KWALITY_COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  footerHint: {
    fontSize: 10,
    color: KWALITY_COLORS.muted,
    fontWeight: "600",
  },
  statusInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statusLoading: {
    fontSize: 10,
    fontWeight: "700",
    color: KWALITY_COLORS.red,
  },
  statusSet: {
    fontSize: 10,
    fontWeight: "800",
    color: "#15803D",
  },
  errorText: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 11,
    fontWeight: "600",
    color: KWALITY_COLORS.red,
    backgroundColor: "#FEF2F2",
    borderTopWidth: 1,
    borderTopColor: "#FECACA",
  },
});
