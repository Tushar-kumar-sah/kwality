import { Platform, Vibration } from "react-native";
import * as Notifications from "expo-notifications";

export const DRIVER_ORDERS_CHANNEL_ID = "kwality-driver-orders";

// Strong buzz pattern for new/assigned delivery alerts (ms: wait, buzz, pause, buzz...)
const ORDER_BUZZ_PATTERN = [0, 500, 180, 500, 180, 700];

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export async function ensureDriverNotificationChannel(): Promise<void> {
  if (Platform.OS !== "android") return;
  try {
    await Notifications.setNotificationChannelAsync(DRIVER_ORDERS_CHANNEL_ID, {
      name: "Kwality Delivery Offers",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: ORDER_BUZZ_PATTERN,
      enableVibrate: true,
      sound: "default",
      bypassDnd: true,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
      lightColor: "#A81820",
    });
  } catch {
    // ignore channel errors on older emulators/Expo Go
  }
}

export async function triggerDriverOrderBuzz(opts: {
  title: string;
  body: string;
  data?: Record<string, unknown>;
}): Promise<void> {
  // 1. Immediate physical buzz vibration (works even while app is open!)
  if (Platform.OS !== "web") {
    try {
      Vibration.vibrate(ORDER_BUZZ_PATTERN, false);
    } catch {
      // ignore if vibrator unavailable
    }
  }

  // 2. Immediate OS banner + default notification sound chime
  if (Platform.OS !== "web") {
    try {
      await ensureDriverNotificationChannel();
      await Notifications.scheduleNotificationAsync({
        content: {
          title: opts.title,
          body: opts.body,
          sound: "default",
          priority: Notifications.AndroidNotificationPriority.MAX,
          data: opts.data ?? {},
        },
        trigger: null,
      });
    } catch {
      // ignore if notification permission not granted
    }
  }
}

export async function registerDriverPushToken(
  apiBaseUrl: string,
  headers: Record<string, string>
): Promise<boolean> {
  if (Platform.OS === "web") return false;
  try {
    await ensureDriverNotificationChannel();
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
        role: "DRIVER",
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
