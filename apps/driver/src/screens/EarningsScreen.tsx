import React from "react";
import { RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { DriverHeader } from "../components/DriverHeader";
import { useDriverApp } from "../context/DriverAppContext";
import { DRIVER_COLORS } from "../theme/driverTheme";

export function EarningsScreen() {
  const { state, driver, syncing, refreshState } = useDriverApp();

  const completed = state?.recentCompletedOrders ?? [];
  const sessionFees = completed.reduce((s, o) => s + (o.deliveryFee || 4.99), 0);

  return (
    <View style={styles.root}>
      <DriverHeader title="Trips & Pay" />

      <ScrollView
        contentContainerStyle={styles.scroll}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={() => void refreshState(false)}
            tintColor={DRIVER_COLORS.red}
          />
        }
      >
        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>RECENT DELIVERY FEES</Text>
          <Text style={styles.heroValue}>${sessionFees.toFixed(2)}</Text>
          <Text style={styles.heroFoot}>
            {driver?.completedDeliveries ?? 0} lifetime deliveries • ⭐{" "}
            {driver?.rating ?? 5.0} rating
          </Text>
        </View>

        <View style={styles.kpiRow}>
          <View style={styles.kpiCard}>
            <Ionicons name="checkmark-done" size={18} color={DRIVER_COLORS.emerald} />
            <Text style={styles.kpiNum}>{driver?.completedDeliveries ?? 0}</Text>
            <Text style={styles.kpiCaption}>Lifetime Drops</Text>
          </View>
          <View style={styles.kpiCard}>
            <Ionicons name="star" size={18} color={DRIVER_COLORS.gold} />
            <Text style={styles.kpiNum}>{driver?.rating ?? 5.0}</Text>
            <Text style={styles.kpiCaption}>Driver Rating</Text>
          </View>
        </View>

        <View style={styles.sectionCard}>
          <Text style={styles.sectionTitle}>
            Completed Deliveries ({completed.length})
          </Text>
          {completed.length === 0 ? (
            <Text style={styles.emptyText}>
              Completed deliveries will appear here as you mark orders
              Delivered.
            </Text>
          ) : (
            <View style={styles.listGap}>
              {completed.map((ord) => (
                <View key={ord.id} style={styles.tripRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.tripTitle}>
                      #{ord.orderNumber} — {ord.customerName}
                    </Text>
                    <Text style={styles.tripSub}>
                      {ord.deliveryAddress || "Bakersfield, CA"} •{" "}
                      {ord.items.length} item(s)
                    </Text>
                  </View>
                  <View style={styles.tripRight}>
                    <Text style={styles.feeVal}>
                      +${(ord.deliveryFee || 4.99).toFixed(2)}
                    </Text>
                    <Text style={styles.doneTag}>DELIVERED</Text>
                  </View>
                </View>
              ))}
            </View>
          )}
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
  heroCard: {
    backgroundColor: DRIVER_COLORS.burgundyDark,
    borderRadius: 20,
    padding: 18,
    gap: 6,
  },
  heroLabel: {
    color: DRIVER_COLORS.champagne,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  heroValue: {
    color: DRIVER_COLORS.white,
    fontSize: 30,
    fontWeight: "800",
  },
  heroFoot: {
    color: "rgba(250, 246, 240, 0.78)",
    fontSize: 12,
  },
  kpiRow: {
    flexDirection: "row",
    gap: 10,
  },
  kpiCard: {
    flex: 1,
    backgroundColor: DRIVER_COLORS.white,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    alignItems: "center",
    gap: 4,
  },
  kpiNum: {
    fontSize: 22,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
  },
  kpiCaption: {
    fontSize: 11,
    color: DRIVER_COLORS.muted,
  },
  sectionCard: {
    backgroundColor: DRIVER_COLORS.white,
    borderRadius: 20,
    padding: 15,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
  },
  emptyText: {
    fontSize: 12.5,
    color: DRIVER_COLORS.muted,
    textAlign: "center",
    paddingVertical: 14,
  },
  listGap: {
    gap: 8,
  },
  tripRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: DRIVER_COLORS.ivory,
    borderRadius: 13,
    padding: 12,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    gap: 8,
  },
  tripTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
  },
  tripSub: {
    fontSize: 11,
    color: DRIVER_COLORS.muted,
    marginTop: 2,
  },
  tripRight: {
    alignItems: "flex-end",
  },
  feeVal: {
    fontSize: 14,
    fontWeight: "800",
    color: DRIVER_COLORS.emerald,
  },
  doneTag: {
    fontSize: 9.5,
    fontWeight: "800",
    color: DRIVER_COLORS.muted,
  },
});
