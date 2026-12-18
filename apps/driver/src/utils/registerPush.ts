import { Platform } from "react-native";
import * as Notifications from "expo-notifications";

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function registerDriverPushToken(
  apiBaseUrl: string,
  headers: Record<string, string>
): Promise<boolean> {
  if (Platform.OS === "web") return false;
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
      credentials: "include",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "DRIVER",
        expoPushToken,
        platform: Platform.OS,
      }),
    });
    return res.ok;
  } catch {
    return false;
  }
}
