import React from "react";
import {
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useNavigation } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import { DriverHeader } from "../components/DriverHeader";
import {
  type DriverScopedOrder,
  useDriverApp,
} from "../context/DriverAppContext";
import { DRIVER_COLORS, getDriverOrderMeta } from "../theme/driverTheme";
import type { DriverTabParamList } from "../types/navigation";

export function DeliveryQueueScreen() {
  const { state, driver, syncing, mutating, refreshState, mutate } =
    useDriverApp();
  const navigation =
    useNavigation<BottomTabNavigationProp<DriverTabParamList>>();

  const queue = state?.openQueueOrders ?? [];
  const branches = state?.branches ?? [];

  const handleClaim = (ord: DriverScopedOrder) => {
    if (driver?.status === "OFFLINE") {
      Alert.alert(
        "Go Online First",
        "Switch your driver shift status to ONLINE at the top right before claiming deliveries."
      );
      return;
    }

    Alert.alert(
      `Claim #${ord.orderNumber}?`,
      `Pickup at ${
        ord.branchId === "california-ave" ? "California Ave" : "Panama Lane"
      } and deliver to ${ord.deliveryAddress || "Bakersfield customer"}.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Accept Delivery",
          onPress: async () => {
            const ok = await mutate({ action: "CLAIM_ORDER", orderId: ord.id });
            if (ok) {
              navigation.navigate("ActiveRun");
            }
          },
        },
      ]
    );
  };

  return (
    <View style={styles.root}>
      <DriverHeader title="Open Queue" />

      <FlatList
        data={queue}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={() => void refreshState(false)}
            tintColor={DRIVER_COLORS.red}
          />
        }
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons
              name="checkmark-done-circle-outline"
              size={38}
              color={DRIVER_COLORS.muted}
            />
            <Text style={styles.emptyTitle}>All Delivery Orders Covered</Text>
            <Text style={styles.emptySub}>
              Pull down to check for new paid delivery orders from California Ave
              or Panama Lane.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const branch = branches.find((b) => b.id === item.branchId);
          const meta = getDriverOrderMeta(item.status);
          return (
            <View style={styles.card}>
              <View style={styles.rowBetween}>
                <View>
                  <Text style={styles.orderTitle}>
                    #{item.orderNumber} • {branch?.shortName || item.branchId}
                  </Text>
                  <Text style={styles.orderSub}>
                    Scheduled {item.scheduledTime} • {item.items.length} item(s)
                  </Text>
                </View>
                <View style={[styles.badge, { backgroundColor: meta.bg }]}>
                  <Text style={[styles.badgeText, { color: meta.text }]}>
                    {meta.label}
                  </Text>
                </View>
              </View>

              <View style={styles.routeBox}>
                <Text style={styles.routeLine}>
                  <Text style={styles.bold}>Pickup: </Text>
                  {branch?.address || "Kwality Bakersfield"}
                </Text>
                <Text style={styles.routeLine}>
                  <Text style={styles.bold}>Drop-off: </Text>
                  {item.deliveryAddress || "Bakersfield, CA"}
                </Text>
              </View>

              <View style={styles.rowBetween}>
                <Text style={styles.payoutText}>
                  Order ${item.total.toFixed(2)} • Fee ${item.deliveryFee.toFixed(2)}
                </Text>
                <TouchableOpacity
                  disabled={mutating}
                  onPress={() => handleClaim(item)}
                  style={styles.claimBtn}
                >
                  <Ionicons
                    name="hand-right-outline"
                    size={14}
                    color={DRIVER_COLORS.white}
                  />
                  <Text style={styles.claimBtnText}>Claim Run</Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: DRIVER_COLORS.ivory,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 12,
  },
  emptyBox: {
    alignItems: "center",
    paddingVertical: 56,
    paddingHorizontal: 20,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
  },
  emptySub: {
    fontSize: 12.5,
    color: DRIVER_COLORS.muted,
    textAlign: "center",
    lineHeight: 18,
  },
  card: {
    backgroundColor: DRIVER_COLORS.white,
    borderRadius: 18,
    padding: 14,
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
  orderTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
  },
  orderSub: {
    fontSize: 11.5,
    color: DRIVER_COLORS.muted,
    marginTop: 2,
  },
  badge: {
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  badgeText: {
    fontSize: 10.5,
    fontWeight: "800",
  },
  routeBox: {
    backgroundColor: DRIVER_COLORS.ivory,
    borderRadius: 12,
    padding: 10,
    gap: 4,
  },
  routeLine: {
    fontSize: 12,
    color: DRIVER_COLORS.ink,
  },
  bold: {
    fontWeight: "800",
  },
  payoutText: {
    fontSize: 12.5,
    fontWeight: "800",
    color: DRIVER_COLORS.emerald,
  },
  claimBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: DRIVER_COLORS.red,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  claimBtnText: {
    color: DRIVER_COLORS.white,
    fontSize: 12,
    fontWeight: "800",
  },
});
