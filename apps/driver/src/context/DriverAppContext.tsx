import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { NativeModules, Platform, TurboModuleRegistry } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";
import * as Notifications from "expo-notifications";
import {
  INITIAL_DB,
  KWALITY_TOPICS,
  kwalityDriverTopic,
  subscribeKwalityRealtime,
  type Branch,
  type Driver,
  type KwalityRealtimeStatus,
  type OrderItem,
  type OrderStatus,
} from "@kwality/shared";
import {
  registerDriverPushToken,
  triggerDriverOrderBuzz,
} from "../utils/registerPush";

export type DriverAuthStatus = "booting" | "unauthenticated" | "authenticated";
export type ServerPreset = "production" | "local" | "custom";

export const PRODUCTION_API_URL = "https://www.kwalitybakersfield.com";

export interface DriverScopedOrder {
  id: string;
  orderNumber: string;
  branchId: string;
  customerName: string;
  customerPhone: string;
  orderType: string;
  deliveryAddress?: string | null;
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryInstructions?: string;
  scheduledTime: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  deliveryFee: number;
  discount: number;
  total: number;
  status: OrderStatus | string;
  driverId?: string;
  driverName?: string;
  notes?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  deliveryPhotoUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DriverOrderAlert {
  orderId: string;
  orderNumber: string;
  branchName: string;
  pickupAddress: string;
  customerName: string;
  dropAddress: string;
  total: number;
  deliveryFee: number;
  itemCount: number;
  kind: "NEW_ORDER" | "ASSIGNED";
}

export interface DriverScopedState {
  driver: Driver;
  branches: Branch[];
  assignedOrders: DriverScopedOrder[];
  openQueueOrders: DriverScopedOrder[];
  recentCompletedOrders: DriverScopedOrder[];
}

export function detectLocalApiUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl.replace(/\/$/, "");
  if (Platform.OS === "web") return "http://localhost:3000";

  try {
    const turboSource = TurboModuleRegistry.get<{
      getConstants?: () => { scriptURL?: string };
    }>("SourceCode");
    const scriptURL: string | undefined =
      turboSource?.getConstants?.()?.scriptURL ||
      NativeModules?.SourceCode?.scriptURL;
    if (scriptURL) {
      const host = scriptURL.split("://")[1]?.split(":")[0];
      if (host && host !== "localhost") {
        return `http://${host}:3000`;
      }
    }
  } catch {
    // ignore
  }
  return Platform.OS === "android"
    ? "http://10.0.2.2:3000"
    : "http://localhost:3000";
}

function buildInitialDevPreviewState(): DriverScopedState {
  const drv = { ...INITIAL_DB.drivers[0] };
  const sanitizeOrder = (o: (typeof INITIAL_DB.orders)[number]): DriverScopedOrder => ({
    id: o.id,
    orderNumber: o.orderNumber,
    branchId: o.branchId,
    customerName: o.customerName,
    customerPhone: o.customerPhone,
    orderType: o.orderType,
    deliveryAddress: o.deliveryAddress ?? null,
    deliveryLat:
      o.deliveryLat ??
      (o.branchId === "california-ave" ? 35.3541 : 35.2862),
    deliveryLng:
      o.deliveryLng ??
      (o.branchId === "california-ave" ? -119.0762 : -119.0548),
    scheduledTime: o.scheduledTime,
    items: o.items,
    subtotal: o.subtotal,
    tax: o.tax,
    deliveryFee: o.deliveryFee,
    discount: o.discount,
    total: o.total,
    status: o.status,
    driverId: o.driverId,
    driverName: o.driverName,
    notes: o.notes,
    createdAt: o.createdAt,
    updatedAt: o.updatedAt,
  });

  const deliveries = INITIAL_DB.orders
    .filter((o) => o.orderType === "DELIVERY")
    .map(sanitizeOrder);

  return {
    driver: drv,
    branches: INITIAL_DB.branches,
    assignedOrders: deliveries.filter(
      (o) => o.driverId === drv.id && !["DELIVERED", "COMPLETED"].includes(o.status)
    ),
    openQueueOrders: deliveries.filter((o) => !o.driverId),
    recentCompletedOrders: deliveries.filter(
      (o) => o.driverId === drv.id && ["DELIVERED", "COMPLETED"].includes(o.status)
    ),
  };
}

interface StoredDriverSession {
  token: string;
  driverId: string;
  serverPreset: ServerPreset;
  customUrl?: string;
}

const STORAGE_KEY = "kwality_driver_session_v1";
const COOKIE_PREFIX = "cookie:";
const COOKIE_MARKER = "__COOKIE_SESSION__";

function extractCookieToken(setCookieHeader: string | null): string | null {
  if (!setCookieHeader) return null;
  const match = setCookieHeader.match(/kwality_driver_session=([^;,\s]+)/i);
  return match?.[1] || null;
}

function buildDriverHeaders(
  activeToken: string | null,
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (!activeToken || activeToken === COOKIE_MARKER) {
    return headers;
  }
  if (activeToken.startsWith(COOKIE_PREFIX)) {
    if (Platform.OS !== "web") {
      headers.Cookie = `kwality_driver_session=${activeToken.slice(COOKIE_PREFIX.length)}`;
    }
    return headers;
  }
  headers.Authorization = `Bearer ${activeToken}`;
  return headers;
}

interface DriverAppContextValue {
  status: DriverAuthStatus;
  isDevPreview: boolean;
  serverPreset: ServerPreset;
  customUrl: string;
  apiBaseUrl: string;
  setServerConfig: (preset: ServerPreset, customUrl?: string) => Promise<void>;
  state: DriverScopedState | null;
  driver: Driver | null;
  driverCoords: { lat: number; lng: number; heading?: number } | null;
  syncing: boolean;
  mutating: boolean;
  realtimeStatus: KwalityRealtimeStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
  clearError: () => void;
  incomingAlert: DriverOrderAlert | null;
  dismissIncomingAlert: () => void;
  triggerTestBuzzAlert: () => void;
  enterDevPreview: () => void;
  signIn: (
    identifier: string,
    pin: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshState: (quiet?: boolean) => Promise<void>;
  mutate: (payload: Record<string, unknown>) => Promise<boolean>;
}

const DriverAppContext = createContext<DriverAppContextValue | null>(null);

export function DriverAppProvider({ children }: { children: React.ReactNode }) {
  const localDefault = useMemo(() => detectLocalApiUrl(), []);
  const envDefault = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");

  const [status, setStatus] = useState<DriverAuthStatus>("booting");
  const [isDevPreview, setIsDevPreview] = useState(false);
  const [token, setToken] = useState<string | null>(null);
  const [serverPreset, setServerPreset] = useState<ServerPreset>(
    envDefault
      ? "custom"
      : typeof __DEV__ !== "undefined" && __DEV__
      ? "local"
      : "production"
  );
  const [customUrl, setCustomUrl] = useState<string>(
    envDefault || PRODUCTION_API_URL
  );
  const [state, setState] = useState<DriverScopedState | null>(null);
  const [driverCoords, setDriverCoords] = useState<{
    lat: number;
    lng: number;
    heading?: number;
  } | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [realtimeStatus, setRealtimeStatus] =
    useState<KwalityRealtimeStatus>("disconnected");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);
  const [incomingAlert, setIncomingAlert] = useState<DriverOrderAlert | null>(null);

  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;
  const seededOrdersRef = useRef(false);
  const seenQueueIdsRef = useRef<Set<string>>(new Set());
  const seenAssignedIdsRef = useRef<Set<string>>(new Set());

  const alertFromOrder = useCallback(
    (
      ord: DriverScopedOrder,
      branches: Branch[],
      kind: "NEW_ORDER" | "ASSIGNED"
    ): DriverOrderAlert => {
      const branch = branches.find((b) => b.id === ord.branchId);
      return {
        orderId: ord.id,
        orderNumber: ord.orderNumber,
        branchName: branch?.shortName || (ord.branchId === "california-ave" ? "California Ave" : "Panama Lane"),
        pickupAddress: branch
          ? `${branch.address}, ${branch.cityStateZip}`
          : ord.branchId === "california-ave"
          ? "5625 California Ave, Suite 200, Bakersfield, CA 93309"
          : "3541 Panama Ln #100, Bakersfield, CA 93313",
        customerName: ord.customerName,
        dropAddress: ord.deliveryAddress || "Bakersfield, CA",
        total: ord.total,
        deliveryFee: ord.deliveryFee,
        itemCount: ord.items.reduce((sum, it) => sum + (it.quantity || 1), 0),
        kind,
      };
    },
    []
  );

  const inspectIncomingOrders = useCallback(
    (next: DriverScopedState) => {
      if (!seededOrdersRef.current) {
        seededOrdersRef.current = true;
        seenQueueIdsRef.current = new Set(next.openQueueOrders.map((o) => o.id));
        seenAssignedIdsRef.current = new Set(next.assignedOrders.map((o) => o.id));
        return;
      }

      const newAssigned = next.assignedOrders.find(
        (o) => !seenAssignedIdsRef.current.has(o.id)
      );
      const newQueue =
        next.driver.status !== "OFFLINE"
          ? next.openQueueOrders.find((o) => !seenQueueIdsRef.current.has(o.id))
          : undefined;

      seenQueueIdsRef.current = new Set(next.openQueueOrders.map((o) => o.id));
      seenAssignedIdsRef.current = new Set(next.assignedOrders.map((o) => o.id));

      const target = newAssigned || newQueue;
      if (!target) return;

      const kind: "NEW_ORDER" | "ASSIGNED" = newAssigned ? "ASSIGNED" : "NEW_ORDER";
      const alert = alertFromOrder(target, next.branches, kind);
      setIncomingAlert(alert);
      void triggerDriverOrderBuzz({
        title:
          kind === "ASSIGNED"
            ? `Assigned Delivery #${alert.orderNumber}`
            : `New Delivery #${alert.orderNumber}`,
        body: `Pickup: ${alert.pickupAddress}\nDrop: ${alert.dropAddress}`,
        data: { orderId: alert.orderId, orderNumber: alert.orderNumber },
      });
    },
    [alertFromOrder]
  );

  const dismissIncomingAlert = useCallback(() => setIncomingAlert(null), []);

  const triggerTestBuzzAlert = useCallback(() => {
    const sampleOrder =
      state?.openQueueOrders[0] || state?.assignedOrders[0] || null;
    const branches = state?.branches ?? INITIAL_DB.branches;
    const alert: DriverOrderAlert = sampleOrder
      ? alertFromOrder(
          sampleOrder,
          branches,
          state?.assignedOrders[0]?.id === sampleOrder.id ? "ASSIGNED" : "NEW_ORDER"
        )
      : {
          orderId: "dev-buzz-sample",
          orderNumber: "KW-DEMO-1",
          branchName: "California Ave",
          pickupAddress: "5625 California Ave, Suite 200, Bakersfield, CA 93309",
          customerName: "Bakersfield Guest",
          dropAddress: "5800 Stockdale Hwy, Bakersfield, CA 93309",
          total: 34.5,
          deliveryFee: 3.99,
          itemCount: 3,
          kind: "NEW_ORDER",
        };
    setIncomingAlert(alert);
    void triggerDriverOrderBuzz({
      title: `New Delivery #${alert.orderNumber}`,
      body: `Pickup: ${alert.pickupAddress}\nDrop: ${alert.dropAddress}`,
      data: { orderId: alert.orderId, orderNumber: alert.orderNumber },
    });
  }, [alertFromOrder, state]);

  const apiBaseUrl = useMemo(() => {
    if (serverPreset === "production") return PRODUCTION_API_URL;
    if (serverPreset === "local") return localDefault;
    return (customUrl || PRODUCTION_API_URL).replace(/\/$/, "");
  }, [customUrl, localDefault, serverPreset]);

  const persistSession = useCallback(
    async (
      nextToken: string | null,
      driverId: string | null,
      preset: ServerPreset,
      nextCustomUrl: string
    ) => {
      try {
        const payload: StoredDriverSession = {
          token: nextToken || "",
          driverId: driverId || "",
          serverPreset: preset,
          customUrl: nextCustomUrl,
        };
        await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
      } catch {
        // ignore storage errors
      }
    },
    []
  );

  const invalidateSession = useCallback(
    async (message?: string) => {
      tokenRef.current = null;
      setToken(null);
      setIsDevPreview(false);
      setState(null);
      setStatus("unauthenticated");
      if (message) setLastError(message);
      await persistSession(null, null, serverPreset, customUrl);
    },
    [customUrl, persistSession, serverPreset]
  );

  const enterDevPreview = useCallback(() => {
    if (typeof __DEV__ !== "undefined" && !__DEV__) return;
    setIsDevPreview(true);
    setState(buildInitialDevPreviewState());
    setLastError(null);
    setLastSyncedAt("DEV MODE");
    setStatus("authenticated");
  }, []);

  const fetchDriverState = useCallback(
    async (activeToken: string, baseUrl: string, quiet = false) => {
      if (!quiet) setSyncing(true);
      try {
        const res = await fetch(`${baseUrl}/api/driver/state`, {
          credentials: "include",
          headers: buildDriverHeaders(activeToken, {
            "Cache-Control": "no-store",
          }),
        });
        if (res.status === 401 || res.status === 403) {
          await invalidateSession("Driver session expired. Sign in again.");
          return false;
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          setLastError(body.error || `Server error (${res.status})`);
          return false;
        }
        const data = (await res.json()) as DriverScopedState;
        inspectIncomingOrders(data);
        setState(data);
        setLastSyncedAt(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
        setLastError(null);
        return true;
      } catch {
        setLastError("Cannot reach server. Verify network or server URL.");
        return false;
      } finally {
        if (!quiet) setSyncing(false);
      }
    },
    [inspectIncomingOrders, invalidateSession]
  );

  // Restore saved driver session on startup
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let saved: Partial<StoredDriverSession> = {};
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) saved = JSON.parse(raw) as Partial<StoredDriverSession>;
      } catch {
        // ignore
      }

      const preset: ServerPreset =
        saved.serverPreset ||
        (envDefault
          ? "custom"
          : typeof __DEV__ !== "undefined" && __DEV__
          ? "local"
          : "production");
      const savedCustom = saved.customUrl || envDefault || PRODUCTION_API_URL;
      const base =
        preset === "production"
          ? PRODUCTION_API_URL
          : preset === "local"
          ? localDefault
          : savedCustom.replace(/\/$/, "");

      if (!cancelled) {
        setServerPreset(preset);
        setCustomUrl(savedCustom);
      }

      if (!saved.token) {
        if (!cancelled) {
          if (typeof __DEV__ !== "undefined" && __DEV__) {
            enterDevPreview();
          } else {
            setStatus("unauthenticated");
          }
        }
        return;
      }

      try {
        const verifyRes = await fetch(`${base}/api/driver/auth/session`, {
          credentials: "include",
          headers: buildDriverHeaders(saved.token),
        });
        if (!verifyRes.ok) {
          if (!cancelled) {
            if (typeof __DEV__ !== "undefined" && __DEV__) {
              enterDevPreview();
            } else {
              setStatus("unauthenticated");
            }
          }
          return;
        }
        const verifyJson = (await verifyRes.json()) as {
          authenticated?: boolean;
        };
        if (!verifyJson.authenticated) {
          if (!cancelled) {
            if (typeof __DEV__ !== "undefined" && __DEV__) {
              enterDevPreview();
            } else {
              setStatus("unauthenticated");
            }
          }
          return;
        }
        if (!cancelled) {
          tokenRef.current = saved.token;
          setToken(saved.token);
          setIsDevPreview(false);
          const loaded = await fetchDriverState(saved.token, base, false);
          if (loaded) {
            setStatus("authenticated");
          } else if (typeof __DEV__ !== "undefined" && __DEV__) {
            enterDevPreview();
          } else {
            setStatus("unauthenticated");
          }
        }
      } catch {
        if (!cancelled) {
          if (typeof __DEV__ !== "undefined" && __DEV__) {
            enterDevPreview();
          } else {
            setStatus("unauthenticated");
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [enterDevPreview, envDefault, fetchDriverState, localDefault]);

  // Live Supabase Realtime WebSocket subscription for instant queue & assigned runs
  useEffect(() => {
    if (status !== "authenticated" || isDevPreview || !token || !state?.driver.id) {
      setRealtimeStatus("disconnected");
      return;
    }

    const handle = subscribeKwalityRealtime({
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      publishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      topics: [KWALITY_TOPICS.drivers, kwalityDriverTopic(state.driver.id)],
      onStatusChange: setRealtimeStatus,
      onEvent: () => {
        if (tokenRef.current) {
          void fetchDriverState(tokenRef.current, apiBaseUrl, true);
        }
      },
    });

    // Safety fallback poll every 60s
    const timer = setInterval(() => {
      if (tokenRef.current) {
        void fetchDriverState(tokenRef.current, apiBaseUrl, true);
      }
    }, 60000);
    return () => {
      handle.close();
      clearInterval(timer);
    };
  }, [apiBaseUrl, fetchDriverState, isDevPreview, state?.driver.id, status, token]);

  // Register Expo Push token & reinforce buzz vibration when foreground pushes arrive
  useEffect(() => {
    if (status !== "authenticated" || isDevPreview || !token) return;
    void registerDriverPushToken(apiBaseUrl, buildDriverHeaders(token));

    const sub = Notifications.addNotificationReceivedListener(() => {
      if (tokenRef.current) {
        void fetchDriverState(tokenRef.current, apiBaseUrl, true);
      }
    });
    return () => sub.remove();
  }, [apiBaseUrl, fetchDriverState, isDevPreview, status, token]);

  // Continuous GPS + heading watcher for smooth in-app turn-by-turn navigation;
  // server location POSTs are throttled to every 10s while online/busy.
  useEffect(() => {
    if (status !== "authenticated" || Platform.OS === "web") return;
    if (state?.driver.status === "OFFLINE") return;

    let cancelled = false;
    let lastUploadAt = 0;
    let watchSub: Location.LocationSubscription | null = null;

    const handleCoords = (pos: Location.LocationObject) => {
      if (cancelled) return;
      const lat = pos.coords.latitude;
      const lng = pos.coords.longitude;
      const heading =
        typeof pos.coords.heading === "number" && pos.coords.heading >= 0
          ? pos.coords.heading
          : undefined;
      setDriverCoords({ lat, lng, heading });

      const now = Date.now();
      if (
        !isDevPreview &&
        tokenRef.current &&
        now - lastUploadAt >= 10000
      ) {
        lastUploadAt = now;
        void fetch(`${apiBaseUrl}/api/driver/location`, {
          method: "POST",
          credentials: "include",
          headers: buildDriverHeaders(tokenRef.current, {
            "Content-Type": "application/json",
          }),
          body: JSON.stringify({ lat, lng }),
        }).catch(() => {});
      }
    };

    (async () => {
      try {
        const perm = await Location.requestForegroundPermissionsAsync();
        if (perm.status !== "granted" || cancelled) return;

        const initial = await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.High,
        });
        handleCoords(initial);

        watchSub = await Location.watchPositionAsync(
          {
            accuracy: Location.Accuracy.BestForNavigation,
            timeInterval: 2500,
            distanceInterval: 6,
          },
          handleCoords
        );
      } catch {
        // ignore transient GPS errors
      }
    })();

    return () => {
      cancelled = true;
      watchSub?.remove();
    };
  }, [apiBaseUrl, isDevPreview, state?.driver.status, status]);

  const setServerConfig = useCallback(
    async (preset: ServerPreset, nextCustom?: string) => {
      const resolvedCustom =
        (nextCustom ?? customUrl).trim() || PRODUCTION_API_URL;
      setServerPreset(preset);
      setCustomUrl(resolvedCustom);
      setLastError(null);
      await persistSession(
        tokenRef.current,
        state?.driver.id || null,
        preset,
        resolvedCustom
      );
    },
    [customUrl, persistSession, state?.driver.id]
  );

  const signIn = useCallback(
    async (
      identifier: string,
      pin: string
    ): Promise<{ ok: boolean; error?: string }> => {
      setLastError(null);
      try {
        const res = await fetch(`${apiBaseUrl}/api/driver/auth/login`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "x-kwality-client": "driver-mobile",
          },
          body: JSON.stringify({ identifier: identifier.trim(), pin: pin.trim() }),
        });

        if (res.status === 404) {
          const msg =
            "Driver API is not deployed on this server yet. Switch Server to Local Dev or push the latest web update to Vercel.";
          setLastError(msg);
          return { ok: false, error: msg };
        }

        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          driver?: Driver;
          token?: string;
          error?: string;
        };

        if (!res.ok || !data.ok) {
          const msg = data.error || `Sign in failed (${res.status}).`;
          setLastError(msg);
          return { ok: false, error: msg };
        }

        const cookieVal = extractCookieToken(res.headers.get("set-cookie"));
        const resolvedToken =
          data.token ||
          (cookieVal ? `${COOKIE_PREFIX}${cookieVal}` : COOKIE_MARKER);

        tokenRef.current = resolvedToken;
        setToken(resolvedToken);
        setIsDevPreview(false);
        await persistSession(
          resolvedToken,
          data.driver?.id || identifier.trim(),
          serverPreset,
          customUrl
        );

        const loaded = await fetchDriverState(resolvedToken, apiBaseUrl, false);
        if (!loaded) {
          const msg = "Signed in, but could not load driver queue.";
          await invalidateSession(msg);
          return { ok: false, error: msg };
        }

        setStatus("authenticated");
        return { ok: true };
      } catch {
        const msg = `Cannot reach ${apiBaseUrl}. Check server target or internet connection.`;
        setLastError(msg);
        return { ok: false, error: msg };
      }
    },
    [
      apiBaseUrl,
      customUrl,
      fetchDriverState,
      invalidateSession,
      persistSession,
      serverPreset,
    ]
  );

  const signOut = useCallback(async () => {
    const active = tokenRef.current;
    await invalidateSession();
    if (active) {
      fetch(`${apiBaseUrl}/api/driver/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: buildDriverHeaders(active),
      }).catch(() => {});
    }
  }, [apiBaseUrl, invalidateSession]);

  const refreshState = useCallback(
    async (quiet = false) => {
      if (isDevPreview) {
        setLastSyncedAt("DEV MODE");
        return;
      }
      if (!tokenRef.current) return;
      await fetchDriverState(tokenRef.current, apiBaseUrl, quiet);
    },
    [apiBaseUrl, fetchDriverState, isDevPreview]
  );

  const mutate = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      if (isDevPreview) {
        setState((prev) => {
          if (!prev) return prev;
          const action = String(payload.action || "");
          if (action === "TOGGLE_AVAILABILITY") {
            const nextStatus =
              payload.status === "AVAILABLE" || payload.status === "OFFLINE"
                ? payload.status
                : prev.driver.status === "AVAILABLE"
                ? "OFFLINE"
                : "AVAILABLE";
            return { ...prev, driver: { ...prev.driver, status: nextStatus } };
          }
          if (action === "CLAIM_ORDER" && typeof payload.orderId === "string") {
            const target = prev.openQueueOrders.find((o) => o.id === payload.orderId);
            if (!target) return prev;
            const claimed: DriverScopedOrder = {
              ...target,
              driverId: prev.driver.id,
              driverName: prev.driver.name,
              status: "DRIVER_ASSIGNED",
            };
            return {
              ...prev,
              driver: { ...prev.driver, status: "BUSY", activeOrderId: claimed.id },
              assignedOrders: [claimed, ...prev.assignedOrders],
              openQueueOrders: prev.openQueueOrders.filter((o) => o.id !== target.id),
            };
          }
          if (
            action === "ADVANCE_DELIVERY" &&
            typeof payload.orderId === "string" &&
            typeof payload.status === "string"
          ) {
            const target = prev.assignedOrders.find((o) => o.id === payload.orderId);
            if (!target) return prev;
            const updatedOrder: DriverScopedOrder = {
              ...target,
              status: payload.status,
            };
            if (payload.status === "DELIVERED") {
              return {
                ...prev,
                driver: {
                  ...prev.driver,
                  status: "AVAILABLE",
                  activeOrderId: undefined,
                  completedDeliveries: prev.driver.completedDeliveries + 1,
                },
                assignedOrders: prev.assignedOrders.filter((o) => o.id !== target.id),
                recentCompletedOrders: [updatedOrder, ...prev.recentCompletedOrders],
              };
            }
            return {
              ...prev,
              assignedOrders: prev.assignedOrders.map((o) =>
                o.id === target.id ? updatedOrder : o
              ),
            };
          }
          return prev;
        });
        return true;
      }

      const active = tokenRef.current;
      if (!active) return false;
      setMutating(true);
      setLastError(null);
      try {
        const res = await fetch(`${apiBaseUrl}/api/driver/mutate`, {
          method: "POST",
          credentials: "include",
          headers: buildDriverHeaders(active, {
            "Content-Type": "application/json",
          }),
          body: JSON.stringify(payload),
        });
        if (res.status === 401 || res.status === 403) {
          await invalidateSession("Driver session expired. Sign in again.");
          return false;
        }
        const body = (await res.json().catch(() => ({}))) as DriverScopedState & {
          error?: string;
        };
        if (!res.ok) {
          setLastError(body.error || `Update failed (${res.status}).`);
          return false;
        }
        setState(body);
        setLastSyncedAt(
          new Date().toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit",
          })
        );
        return true;
      } catch {
        setLastError("Network error while updating delivery.");
        return false;
      } finally {
        setMutating(false);
      }
    },
    [apiBaseUrl, invalidateSession]
  );

  const value = useMemo<DriverAppContextValue>(
    () => ({
      status,
      isDevPreview,
      serverPreset,
      customUrl,
      apiBaseUrl,
      setServerConfig,
      state,
      driver: state?.driver ?? null,
      driverCoords,
      syncing,
      mutating,
      realtimeStatus,
      lastSyncedAt,
      lastError,
      clearError: () => setLastError(null),
      incomingAlert,
      dismissIncomingAlert,
      triggerTestBuzzAlert,
      enterDevPreview,
      signIn,
      signOut,
      refreshState,
      mutate,
    }),
    [
      status,
      isDevPreview,
      serverPreset,
      customUrl,
      apiBaseUrl,
      setServerConfig,
      state,
      driverCoords,
      syncing,
      mutating,
      realtimeStatus,
      lastSyncedAt,
      lastError,
      incomingAlert,
      dismissIncomingAlert,
      triggerTestBuzzAlert,
      enterDevPreview,
      signIn,
      signOut,
      refreshState,
      mutate,
    ]
  );

  return (
    <DriverAppContext.Provider value={value}>
      {children}
    </DriverAppContext.Provider>
  );
}

export function useDriverApp() {
  const ctx = useContext(DriverAppContext);
  if (!ctx) {
    throw new Error("useDriverApp must be used inside DriverAppProvider");
  }
  return ctx;
}
