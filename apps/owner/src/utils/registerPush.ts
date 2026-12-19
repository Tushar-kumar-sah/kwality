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

export async function registerOwnerPushToken(
  apiBaseUrl: string,
  headers: Record<string, string>
): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    if (Platform.OS === "android") {
      await Notifications.setNotificationChannelAsync("kwality-owner-orders", {
        name: "Kwality New Orders",
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 350, 150, 350],
        enableVibrate: true,
        sound: "default",
        lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      });
    }

    const existing = await Notifications.getPermissionsAsync();
    let finalStatus = existing.status;
    if (finalStatus !== "granted") {
      const asked = await Notifications.requestPermissionsAsync();
      finalStatus = asked.status;
    }
    if (finalStatus !== "granted") return false;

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
      credentials: "include",
      headers: { ...headers, "Content-Type": "application/json" },
      body: JSON.stringify({
        role: "OWNER",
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
