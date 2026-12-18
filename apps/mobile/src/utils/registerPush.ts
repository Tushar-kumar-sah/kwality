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

    const tokenResp = await Notifications.getExpoPushTokenAsync();
    const expoPushToken = tokenResp?.data;
    if (!expoPushToken) return false;

    const res = await fetch(`${apiBaseUrl}/api/push/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "CUSTOMER",
        targetId: orderNumber.trim().toUpperCase(),
        expoPushToken,
        platform: Platform.OS,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
