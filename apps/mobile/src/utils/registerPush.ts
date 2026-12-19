import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerCustomerPushToken(
  apiBaseUrl: string,
  orderNumber: string
): Promise<boolean> {
  if (Platform.OS === "web" || !orderNumber.trim()) return false;
  try {
    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== "granted") {
      const asked = await Notifications.requestPermissionsAsync();
      finalStatus = asked.status;
    }
    if (finalStatus !== "granted") return false;

    if (Platform.OS === "android") {
      try {
        await Notifications.setNotificationChannelAsync("kwality-customer-orders", {
          name: "Kwality Order Updates",
          importance: Notifications.AndroidImportance.HIGH,
          sound: "default",
          enableVibrate: true,
        });
      } catch {
        // ignore
      }
    }

    // 1. Prefer direct Firebase Cloud Messaging (FCM) device token on Android native builds
    let fcmToken: string | undefined;
    let expoPushToken: string | undefined;

    if (Platform.OS === "android") {
      try {
        const deviceToken = await Notifications.getDevicePushTokenAsync();
        if (typeof deviceToken?.data === "string" && deviceToken.data.length >= 20) {
          fcmToken = deviceToken.data;
        }
      } catch {
        // Fallback below if running inside Expo Go without google-services.json
      }
    }

    if (!fcmToken) {
      try {
        const tokenResp = await Notifications.getExpoPushTokenAsync();
        expoPushToken = tokenResp?.data;
      } catch {
        // ignore
      }
    }

    if (!fcmToken && !expoPushToken) return false;

    const res = await fetch(`${apiBaseUrl}/api/push/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "CUSTOMER",
        targetId: orderNumber.trim().toUpperCase(),
        ...(fcmToken ? { fcmToken } : {}),
        ...(expoPushToken ? { expoPushToken } : {}),
        platform: Platform.OS,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
