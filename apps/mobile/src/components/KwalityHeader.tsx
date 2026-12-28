import React from "react";
import { Image, StyleSheet, Text, TouchableOpacity, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { resolveMedia } from "../assets/mediaMap";
import { useMobileApp } from "../context/MobileAppContext";
import { KWALITY_COLORS } from "../theme/kwalityTheme";
import type { MainTabParamList } from "../types/navigation";

export function KwalityHeader({ title }: { title?: string }) {
  const { branchId, setBranchId, itemCount } = useMobileApp();
  const navigation = useNavigation<BottomTabNavigationProp<MainTabParamList>>();

  return (
    <SafeAreaView edges={["top"]} style={styles.safeTop}>
      <View style={styles.bar}>
        <View style={styles.brandRow}>
          <Image
            source={resolveMedia("/images/kwality-logo.png")}
            style={styles.logo}
            resizeMode="contain"
          />
          {title ? <Text style={styles.screenTitle}>{title}</Text> : null}
        </View>

        <View style={styles.rightRow}>
          <TouchableOpacity
            onPress={() =>
              setBranchId(
                branchId === "california-ave" ? "panama-ln" : "california-ave"
              )
            }
            activeOpacity={0.8}
            accessibilityRole="button"
            accessibilityLabel={`Switch branch, currently ${
              branchId === "california-ave" ? "California Avenue" : "Panama Lane"
            }`}
            style={styles.branchPill}
          >
            <Ionicons name="location" size={12} color={KWALITY_COLORS.red} />
            <Text style={styles.branchText}>
              {branchId === "california-ave" ? "Cal Ave" : "Panama Ln"}
            </Text>
            <Ionicons
              name="swap-horizontal"
              size={11}
              color={KWALITY_COLORS.muted}
            />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => navigation.navigate("Order", { initialMode: "CART" })}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`Open cart with ${itemCount} ${
              itemCount === 1 ? "item" : "items"
            }`}
            style={styles.cartButton}
          >
            <Ionicons name="cart" size={16} color={KWALITY_COLORS.white} />
            {itemCount > 0 ? (
              <View style={styles.badge}>
                <Text style={styles.badgeText}>{itemCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeTop: {
    backgroundColor: KWALITY_COLORS.ivory,
    borderBottomWidth: 1,
    borderBottomColor: KWALITY_COLORS.border,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  logo: {
    width: 96,
    height: 36,
  },
  screenTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  rightRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  branchPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  branchText: {
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  cartButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: KWALITY_COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  badge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: KWALITY_COLORS.gold,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: {
    fontSize: 10,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
});
