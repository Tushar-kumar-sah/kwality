import React from "react";
import {
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useDriverApp } from "../context/DriverAppContext";
import { DRIVER_COLORS } from "../theme/driverTheme";
import { triggerDriverOrderBuzz } from "../utils/registerPush";

interface Props {
  onOpenActiveRun: () => void;
}

export function DriverOrderAlertModal({ onOpenActiveRun }: Props) {
  const { incomingAlert, dismissIncomingAlert, mutate, mutating, driver } =
    useDriverApp();

  if (!incomingAlert) return null;

  const isAssigned = incomingAlert.kind === "ASSIGNED";

  const handlePrimary = async () => {
    if (isAssigned) {
      dismissIncomingAlert();
      onOpenActiveRun();
      return;
    }

    if (driver?.status === "OFFLINE") {
      await mutate({ action: "TOGGLE_AVAILABILITY", status: "AVAILABLE" });
    }
    const ok = await mutate({
      action: "CLAIM_ORDER",
      orderId: incomingAlert.orderId,
    });
    dismissIncomingAlert();
    if (ok) onOpenActiveRun();
  };

  const handleBuzzAgain = () => {
    void triggerDriverOrderBuzz({
      title: isAssigned
        ? `Assigned Delivery #${incomingAlert.orderNumber}`
        : `New Delivery #${incomingAlert.orderNumber}`,
      body: `Pickup: ${incomingAlert.pickupAddress}\nDrop: ${incomingAlert.dropAddress}`,
      data: { orderId: incomingAlert.orderId, orderNumber: incomingAlert.orderNumber },
    });
  };

  return (
    <Modal
      visible={Boolean(incomingAlert)}
      animationType="slide"
      transparent
      onRequestClose={dismissIncomingAlert}
    >
      <View style={styles.overlay}>
        <View style={styles.card}>
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <View style={styles.bellCircle}>
                <Ionicons name="notifications" size={20} color={DRIVER_COLORS.burgundyDark} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.kicker}>
                  {isAssigned ? "ASSIGNED TO YOU" : "NEW DELIVERY ORDER"}
                </Text>
                <Text style={styles.title} numberOfLines={1}>
                  Order #{incomingAlert.orderNumber}
                </Text>
              </View>
            </View>
            <TouchableOpacity
              onPress={handleBuzzAgain}
              style={styles.buzzIconBtn}
              accessibilityLabel="Replay buzz alert"
            >
              <Ionicons name="volume-high" size={18} color={DRIVER_COLORS.champagne} />
            </TouchableOpacity>
          </View>

          <View style={styles.body}>
            <View style={styles.metaBar}>
              <Text style={styles.metaText}>
                {incomingAlert.itemCount} item{incomingAlert.itemCount === 1 ? "" : "s"} • Order $
                {incomingAlert.total.toFixed(2)}
              </Text>
              <Text style={styles.feeText}>
                Fee ${incomingAlert.deliveryFee.toFixed(2)}
              </Text>
            </View>

            {/* Pickup Location */}
            <View style={styles.locBox}>
              <View style={styles.locLabelRow}>
                <Ionicons name="storefront" size={14} color={DRIVER_COLORS.red} />
                <Text style={[styles.locLabel, { color: DRIVER_COLORS.red }]}>
                  PICKUP LOCATION
                </Text>
              </View>
              <Text style={styles.locTitle}>{incomingAlert.branchName}</Text>
              <Text style={styles.locAddress}>{incomingAlert.pickupAddress}</Text>
            </View>

            {/* Drop-off Location */}
            <View style={[styles.locBox, styles.dropBox]}>
              <View style={styles.locLabelRow}>
                <Ionicons name="location" size={14} color={DRIVER_COLORS.emerald} />
                <Text style={[styles.locLabel, { color: DRIVER_COLORS.emerald }]}>
                  DROP-OFF LOCATION
                </Text>
              </View>
              <Text style={styles.locTitle}>{incomingAlert.customerName}</Text>
              <Text style={styles.locAddress}>{incomingAlert.dropAddress}</Text>
            </View>

            <View style={styles.actions}>
              <TouchableOpacity
                onPress={dismissIncomingAlert}
                style={styles.laterBtn}
              >
                <Text style={styles.laterText}>Later</Text>
              </TouchableOpacity>
              <TouchableOpacity
                disabled={mutating}
                onPress={() => void handlePrimary()}
                style={styles.acceptBtn}
              >
                <Ionicons
                  name={isAssigned ? "navigate" : "checkmark-circle"}
                  size={18}
                  color={DRIVER_COLORS.white}
                />
                <Text style={styles.acceptText}>
                  {isAssigned ? "Open Route" : "Accept & Pick Up"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(26, 6, 9, 0.72)",
    justifyContent: "flex-end",
    padding: 16,
    paddingBottom: 28,
  },
  card: {
    backgroundColor: DRIVER_COLORS.white,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 1.5,
    borderColor: DRIVER_COLORS.gold,
  },
  header: {
    backgroundColor: DRIVER_COLORS.burgundyDark,
    paddingHorizontal: 18,
    paddingVertical: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  headerLeft: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  bellCircle: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: DRIVER_COLORS.champagne,
    alignItems: "center",
    justifyContent: "center",
  },
  kicker: {
    color: DRIVER_COLORS.champagne,
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.9,
  },
  title: {
    color: DRIVER_COLORS.white,
    fontSize: 20,
    fontWeight: "900",
    marginTop: 1,
  },
  buzzIconBtn: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: 18,
    gap: 12,
  },
  metaBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  metaText: {
    fontSize: 13,
    fontWeight: "700",
    color: DRIVER_COLORS.muted,
  },
  feeText: {
    fontSize: 14,
    fontWeight: "900",
    color: DRIVER_COLORS.emerald,
  },
  locBox: {
    backgroundColor: "#FEF2F2",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#FECACA",
    padding: 12,
    gap: 2,
  },
  dropBox: {
    backgroundColor: "#F0FDF4",
    borderColor: "#BBF7D0",
  },
  locLabelRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  locLabel: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.7,
  },
  locTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
    marginTop: 2,
  },
  locAddress: {
    fontSize: 12.5,
    color: DRIVER_COLORS.muted,
    lineHeight: 17,
  },
  actions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 4,
  },
  laterBtn: {
    flex: 1,
    height: 50,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    backgroundColor: DRIVER_COLORS.ivory,
    alignItems: "center",
    justifyContent: "center",
  },
  laterText: {
    fontSize: 14,
    fontWeight: "800",
    color: DRIVER_COLORS.muted,
  },
  acceptBtn: {
    flex: 2,
    height: 50,
    borderRadius: 14,
    backgroundColor: DRIVER_COLORS.emerald,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  acceptText: {
    fontSize: 14.5,
    fontWeight: "900",
    color: DRIVER_COLORS.white,
  },
});
