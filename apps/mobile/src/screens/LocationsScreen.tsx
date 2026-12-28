import React from "react";
import {
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { SERVICE_TIMING } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { KwalityHeader } from "../components/KwalityHeader";
import { useMobileApp } from "../context/MobileAppContext";
import { KWALITY_COLORS } from "../theme/kwalityTheme";
import type { MainTabParamList } from "../types/navigation";

export function LocationsScreen() {
  const { branches, setBranchId, setOrderType } = useMobileApp();
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();

  return (
    <View style={styles.screen}>
      <KwalityHeader title="Locations" />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        <View style={styles.heroBox}>
          <Text style={styles.eyebrow}>Bakersfield Dining Rooms</Text>
          <Text style={styles.title}>Visit Kwality Near You</Text>
          <Text style={styles.subtitle}>
            Open daily for Dine-In, Takeout, Local Delivery &amp; Artisanal Ice
            Cream across both Bakersfield neighborhoods.
          </Text>
        </View>

        {branches.map((b, idx) => {
          const imgPath =
            idx === 0
              ? "/images/location-interior.jpg"
              : "/images/location-exterior.jpg";
          return (
            <View key={b.id} style={styles.branchCard}>
              <Image
                source={resolveMedia(imgPath)}
                style={styles.branchImg}
                resizeMode="cover"
              />
              <View style={styles.branchBody}>
                <Text style={styles.branchName}>{b.name}</Text>

                <View style={styles.infoRow}>
                  <Ionicons
                    name="location"
                    size={16}
                    color={KWALITY_COLORS.red}
                  />
                  <Text style={styles.infoText}>
                    {b.address}, {b.cityStateZip}
                  </Text>
                </View>

                <View style={styles.infoRow}>
                  <Ionicons name="time" size={16} color={KWALITY_COLORS.red} />
                  <Text style={styles.infoText}>{b.hours}</Text>
                </View>

                <View style={styles.infoRow}>
                  <Ionicons
                    name="bicycle"
                    size={16}
                    color={KWALITY_COLORS.red}
                  />
                  <Text style={styles.infoText}>
                    Pickup ready: {SERVICE_TIMING.PICKUP.rangeLabel} · Delivery:{" "}
                    {SERVICE_TIMING.DELIVERY.rangeLabel} ({b.deliveryRadiusMiles}{" "}
                    mi · ${b.deliveryFee.toFixed(2)} fee)
                  </Text>
                </View>

                <View style={styles.actionGrid}>
                  <TouchableOpacity
                    onPress={() => {
                      setBranchId(b.id);
                      navigation.navigate("Menu");
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Order menu from ${b.name}`}
                    style={styles.primaryBtn}
                  >
                    <Text style={styles.primaryBtnText}>Order From Here</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() =>
                      Linking.openURL(`tel:${b.phone.replace(/[^+\d]/g, "")}`)
                    }
                    accessibilityRole="button"
                    accessibilityLabel={`Call ${b.name}`}
                    style={styles.outlineBtn}
                  >
                    <Ionicons
                      name="call"
                      size={14}
                      color={KWALITY_COLORS.red}
                    />
                    <Text style={styles.outlineBtnText}>Call</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    onPress={() => Linking.openURL(b.mapsUrl)}
                    accessibilityRole="button"
                    accessibilityLabel={`Get directions to ${b.name}`}
                    style={styles.outlineBtn}
                  >
                    <Ionicons
                      name="navigate"
                      size={14}
                      color={KWALITY_COLORS.red}
                    />
                    <Text style={styles.outlineBtnText}>Maps</Text>
                  </TouchableOpacity>
                </View>

                <View style={styles.partnerRow}>
                  <TouchableOpacity
                    onPress={() => {
                      setBranchId(b.id);
                      setOrderType("PICKUP");
                      navigation.navigate("Order", { initialMode: "CART" });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Direct pickup order at ${b.name}`}
                    style={styles.partnerChip}
                  >
                    <Text style={styles.partnerText}>Direct Pickup →</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => {
                      setBranchId(b.id);
                      setOrderType("DELIVERY");
                      navigation.navigate("Order", { initialMode: "CART" });
                    }}
                    accessibilityRole="button"
                    accessibilityLabel={`Direct delivery order from ${b.name}`}
                    style={styles.partnerChip}
                  >
                    <Text style={styles.partnerText}>Local Delivery →</Text>
                  </TouchableOpacity>
                </View>
              </View>
            </View>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: KWALITY_COLORS.ivory,
  },
  scrollContent: {
    padding: 16,
    gap: 16,
    paddingBottom: 140,
  },
  heroBox: {
    gap: 4,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: KWALITY_COLORS.red,
  },
  title: {
    fontSize: 26,
    fontWeight: "900",
    color: KWALITY_COLORS.ink,
  },
  subtitle: {
    fontSize: 13,
    lineHeight: 19,
    color: KWALITY_COLORS.muted,
  },
  branchCard: {
    backgroundColor: KWALITY_COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    overflow: "hidden",
  },
  branchImg: {
    width: "100%",
    height: 175,
  },
  branchBody: {
    padding: 16,
    gap: 9,
  },
  branchName: {
    fontSize: 19,
    fontWeight: "900",
    color: KWALITY_COLORS.ink,
  },
  infoRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  infoText: {
    flex: 1,
    fontSize: 13,
    color: KWALITY_COLORS.muted,
  },
  actionGrid: {
    marginTop: 6,
    flexDirection: "row",
    gap: 8,
  },
  primaryBtn: {
    flex: 1,
    backgroundColor: KWALITY_COLORS.red,
    borderRadius: 999,
    paddingVertical: 10,
    alignItems: "center",
  },
  primaryBtnText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "800",
  },
  outlineBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 14,
  },
  outlineBtnText: {
    fontSize: 12,
    fontWeight: "800",
    color: KWALITY_COLORS.red,
  },
  partnerRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 2,
  },
  partnerChip: {
    backgroundColor: KWALITY_COLORS.cream,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  partnerText: {
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
});
