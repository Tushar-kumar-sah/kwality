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
import {
  KWALITY_TOPICS,
  subscribeKwalityRealtime,
  type BranchId,
  type KwalityDatabase,
  type KwalityRealtimeStatus,
  type Order,
} from "@kwality/shared";
import { registerOwnerPushToken } from "../utils/registerPush";

export type AuthStatus = "booting" | "unauthenticated" | "authenticated";
export type ServerPreset = "production" | "local" | "custom";

export const PRODUCTION_API_URL = "https://www.kwalitybakersfield.com";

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

interface StoredOwnerSession {
  token: string;
  adminSub: string;
  serverPreset: ServerPreset;
  customUrl?: string;
}

const STORAGE_KEY = "kwality_owner_session_v1";
const COOKIE_SESSION_MARKER = "__COOKIE_SESSION__";
const COOKIE_PREFIX = "cookie:";

function extractCookieToken(setCookieHeader: string | null): string | null {
  if (!setCookieHeader) return null;
  const match = setCookieHeader.match(/kwality_admin_session=([^;,\s]+)/i);
  return match?.[1] || null;
}

function buildAdminHeaders(
  activeToken: string | null,
  extra?: Record<string, string>
): Record<string, string> {
  const headers: Record<string, string> = { ...(extra || {}) };
  if (!activeToken || activeToken === COOKIE_SESSION_MARKER) {
    return headers;
  }
  if (activeToken.startsWith(COOKIE_PREFIX)) {
    if (Platform.OS !== "web") {
      headers.Cookie = `kwality_admin_session=${activeToken.slice(COOKIE_PREFIX.length)}`;
    }
    return headers;
  }
  headers.Authorization = `Bearer ${activeToken}`;
  return headers;
}

interface OwnerAppContextValue {
  status: AuthStatus;
  adminSub: string | null;
  token: string | null;
  serverPreset: ServerPreset;
  customUrl: string;
  apiBaseUrl: string;
  setServerConfig: (preset: ServerPreset, customUrl?: string) => Promise<void>;
  db: KwalityDatabase | null;
  branchFilter: BranchId | "ALL";
  setBranchFilter: (branch: BranchId | "ALL") => void;
  filteredOrders: Order[];
  totalSales: number;
  activeOrderCount: number;
  deliveryCount: number;
  pickupCount: number;
  syncing: boolean;
  mutating: boolean;
  realtimeStatus: KwalityRealtimeStatus;
  lastSyncedAt: string | null;
  lastError: string | null;
  clearError: () => void;
  signIn: (
    adminId: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => Promise<void>;
  refreshState: (quiet?: boolean) => Promise<void>;
  mutate: (payload: Record<string, unknown>) => Promise<boolean>;
}

const OwnerAppContext = createContext<OwnerAppContextValue | null>(null);

export function OwnerAppProvider({ children }: { children: React.ReactNode }) {
  const localDefault = useMemo(() => detectLocalApiUrl(), []);
  const envDefault = process.env.EXPO_PUBLIC_API_URL?.replace(/\/$/, "");

  const [status, setStatus] = useState<AuthStatus>("booting");
  const [token, setToken] = useState<string | null>(null);
  const [adminSub, setAdminSub] = useState<string | null>(null);
  const [serverPreset, setServerPreset] = useState<ServerPreset>(
    envDefault ? "custom" : "production"
  );
  const [customUrl, setCustomUrl] = useState<string>(
    envDefault || PRODUCTION_API_URL
  );
  const [db, setDb] = useState<KwalityDatabase | null>(null);
  const [branchFilter, setBranchFilter] = useState<BranchId | "ALL">("ALL");
  const [syncing, setSyncing] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [realtimeStatus, setRealtimeStatus] =
    useState<KwalityRealtimeStatus>("disconnected");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;

  const apiBaseUrl = useMemo(() => {
    if (serverPreset === "production") return PRODUCTION_API_URL;
    if (serverPreset === "local") return localDefault;
    return (customUrl || PRODUCTION_API_URL).replace(/\/$/, "");
  }, [serverPreset, customUrl, localDefault]);

  const persistSession = useCallback(
    async (
      nextToken: string | null,
      nextSub: string | null,
      preset: ServerPreset,
      nextCustomUrl: string
    ) => {
      try {
        if (!nextToken) {
          const partial: StoredOwnerSession = {
            token: "",
            adminSub: "",
            serverPreset: preset,
            customUrl: nextCustomUrl,
          };
          await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(partial));
          return;
        }
        const payload: StoredOwnerSession = {
          token: nextToken,
          adminSub: nextSub || "admin",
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
      setAdminSub(null);
      setDb(null);
      setStatus("unauthenticated");
      if (message) setLastError(message);
      await persistSession(null, null, serverPreset, customUrl);
    },
    [customUrl, persistSession, serverPreset]
  );

  const fetchAdminState = useCallback(
    async (activeToken: string, baseUrl: string, quiet = false) => {
      if (!quiet) setSyncing(true);
      try {
        const res = await fetch(`${baseUrl}/api/admin/state`, {
          credentials: "include",
          headers: buildAdminHeaders(activeToken, {
            "Cache-Control": "no-store",
          }),
        });
        if (res.status === 401 || res.status === 403) {
          await invalidateSession("Session expired. Please sign in again.");
          return false;
        }
        if (!res.ok) {
          const body = (await res.json().catch(() => ({}))) as { error?: string };
          setLastError(body.error || `Server error (${res.status})`);
          return false;
        }
        const data = (await res.json()) as KwalityDatabase;
        setDb(data);
        setLastSyncedAt(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }));
        setLastError(null);
        return true;
      } catch {
        setLastError("Unable to reach Kwality server. Check internet or server target.");
        return false;
      } finally {
        if (!quiet) setSyncing(false);
      }
    },
    [invalidateSession]
  );

  // Restore saved owner session on launch
  useEffect(() => {
    let cancelled = false;
    (async () => {
      let saved: Partial<StoredOwnerSession> = {};
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (raw) saved = JSON.parse(raw) as Partial<StoredOwnerSession>;
      } catch {
        // ignore
      }

      const preset: ServerPreset = saved.serverPreset || (envDefault ? "custom" : "production");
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
        if (!cancelled) setStatus("unauthenticated");
        return;
      }

      try {
        const verifyRes = await fetch(`${base}/api/admin/auth/session`, {
          credentials: "include",
          headers: buildAdminHeaders(saved.token),
        });
        if (!verifyRes.ok) {
          if (!cancelled) setStatus("unauthenticated");
          return;
        }
        const sessionJson = (await verifyRes.json()) as {
          authenticated?: boolean;
          adminSub?: string | null;
        };
        if (!sessionJson.authenticated) {
          if (!cancelled) setStatus("unauthenticated");
          return;
        }
        if (!cancelled) {
          tokenRef.current = saved.token;
          setToken(saved.token);
          setAdminSub(sessionJson.adminSub || saved.adminSub || "admin");
          const loaded = await fetchAdminState(saved.token, base, false);
          setStatus(loaded ? "authenticated" : "unauthenticated");
        }
      } catch {
        if (!cancelled) {
          setStatus("unauthenticated");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [envDefault, fetchAdminState, localDefault]);

  // Live Supabase Realtime WebSocket subscription for instant orders, fleet & GPS updates
  useEffect(() => {
    if (status !== "authenticated" || !token) {
      setRealtimeStatus("disconnected");
      return;
    }
    const handle = subscribeKwalityRealtime({
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      publishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      topics: [KWALITY_TOPICS.owner],
      onStatusChange: setRealtimeStatus,
      onEvent: (_topic, payload) => {
        if (
          payload.type === "DRIVER_LOCATION" &&
          payload.driverId &&
          typeof payload.lat === "number" &&
          typeof payload.lng === "number"
        ) {
          setDb((prev) =>
            prev
              ? {
                  ...prev,
                  drivers: prev.drivers.map((d) =>
                    d.id === payload.driverId
                      ? {
                          ...d,
                          currentLat: payload.lat,
                          currentLng: payload.lng,
                          lastLocationAt: new Date(payload.ts).toISOString(),
                        }
                      : d
                  ),
                }
              : prev
          );
          return;
        }
        if (tokenRef.current) {
          void fetchAdminState(tokenRef.current, apiBaseUrl, true);
        }
      },
    });

    // Safety fallback poll every 60s
    const timer = setInterval(() => {
      if (tokenRef.current) {
        void fetchAdminState(tokenRef.current, apiBaseUrl, true);
      }
    }, 60000);
    return () => {
      handle.close();
      clearInterval(timer);
    };
  }, [apiBaseUrl, fetchAdminState, status, token]);

  // Register Owner device Expo push token upon sign-in
  useEffect(() => {
    if (status !== "authenticated" || !token) return;
    void registerOwnerPushToken(apiBaseUrl, buildAdminHeaders(token));
  }, [apiBaseUrl, status, token]);

  const setServerConfig = useCallback(
    async (preset: ServerPreset, nextCustom?: string) => {
      const resolvedCustom = (nextCustom ?? customUrl).trim() || PRODUCTION_API_URL;
      setServerPreset(preset);
      setCustomUrl(resolvedCustom);
      setLastError(null);
      await persistSession(tokenRef.current, adminSub, preset, resolvedCustom);
    },
    [adminSub, customUrl, persistSession]
  );

  const signIn = useCallback(
    async (
      adminIdInput: string,
      passwordInput: string
    ): Promise<{ ok: boolean; error?: string }> => {
      setLastError(null);
      try {
        const res = await fetch(`${apiBaseUrl}/api/admin/auth/login`, {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
            "x-kwality-client": "owner-mobile",
          },
          body: JSON.stringify({
            adminId: adminIdInput.trim(),
            password: passwordInput,
          }),
        });
        const data = (await res.json().catch(() => ({}))) as {
          ok?: boolean;
          subject?: string;
          token?: string;
          error?: string;
        };

        if (!res.ok || !data.ok) {
          const msg = data.error || `Sign in failed (${res.status}).`;
          setLastError(msg);
          return { ok: false, error: msg };
        }

        const extractedCookie = extractCookieToken(res.headers.get("set-cookie"));
        const resolvedToken =
          data.token ||
          (extractedCookie ? `${COOKIE_PREFIX}${extractedCookie}` : COOKIE_SESSION_MARKER);

        tokenRef.current = resolvedToken;
        setToken(resolvedToken);
        setAdminSub(data.subject || adminIdInput.trim());
        await persistSession(
          resolvedToken,
          data.subject || adminIdInput.trim(),
          serverPreset,
          customUrl
        );
        const loaded = await fetchAdminState(resolvedToken, apiBaseUrl, false);
        if (!loaded) {
          const msg =
            "Signed in, but session cookie was not retained. Push the web update to Vercel or switch Server to Local Dev.";
          await invalidateSession(msg);
          return { ok: false, error: msg };
        }
        setStatus("authenticated");
        return { ok: true };
      } catch {
        const msg = `Cannot connect to ${apiBaseUrl}. Verify internet or server URL.`;
        setLastError(msg);
        return { ok: false, error: msg };
      }
    },
    [apiBaseUrl, customUrl, fetchAdminState, persistSession, serverPreset]
  );

  const signOut = useCallback(async () => {
    const active = tokenRef.current;
    await invalidateSession();
    if (active) {
      fetch(`${apiBaseUrl}/api/admin/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: buildAdminHeaders(active),
      }).catch(() => {});
    }
  }, [apiBaseUrl, invalidateSession]);

  const refreshState = useCallback(
    async (quiet = false) => {
      if (!tokenRef.current) return;
      await fetchAdminState(tokenRef.current, apiBaseUrl, quiet);
    },
    [apiBaseUrl, fetchAdminState]
  );

  const mutate = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
      const active = tokenRef.current;
      if (!active) return false;
      setMutating(true);
      setLastError(null);
      try {
        const res = await fetch(`${apiBaseUrl}/api/admin/mutate`, {
          method: "POST",
          credentials: "include",
          headers: buildAdminHeaders(active, {
            "Content-Type": "application/json",
          }),
          body: JSON.stringify(payload),
        });
        if (res.status === 401 || res.status === 403) {
          await invalidateSession("Session expired. Please sign in again.");
          return false;
        }
        if (!res.ok) {
          const err = (await res.json().catch(() => ({}))) as { error?: string };
          setLastError(err.error || `Update failed (${res.status})`);
          return false;
        }
        const updated = (await res.json()) as KwalityDatabase;
        setDb(updated);
        setLastSyncedAt(
          new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
        );
        return true;
      } catch {
        setLastError("Network error while saving update.");
        return false;
      } finally {
        setMutating(false);
      }
    },
    [apiBaseUrl, invalidateSession]
  );

  const filteredOrders = useMemo(() => {
    if (!db) return [];
    return db.orders.filter(
      (o) => branchFilter === "ALL" || o.branchId === branchFilter
    );
  }, [branchFilter, db]);

  const totalSales = useMemo(
    () =>
      filteredOrders
        .filter((o) => !["CANCELLED", "REFUNDED"].includes(o.status))
        .reduce((s, o) => s + o.total, 0),
    [filteredOrders]
  );

  const activeOrderCount = useMemo(
    () =>
      filteredOrders.filter(
        (o) =>
          !["DELIVERED", "COMPLETED", "CANCELLED", "REFUNDED"].includes(o.status)
      ).length,
    [filteredOrders]
  );

  const deliveryCount = useMemo(
    () => filteredOrders.filter((o) => o.orderType === "DELIVERY").length,
    [filteredOrders]
  );

  const pickupCount = useMemo(
    () => filteredOrders.filter((o) => o.orderType === "PICKUP").length,
    [filteredOrders]
  );

  const value = useMemo<OwnerAppContextValue>(
    () => ({
      status,
      adminSub,
      token,
      serverPreset,
      customUrl,
      apiBaseUrl,
      setServerConfig,
      db,
      branchFilter,
      setBranchFilter,
      filteredOrders,
      totalSales,
      activeOrderCount,
      deliveryCount,
      pickupCount,
      syncing,
      mutating,
      realtimeStatus,
      lastSyncedAt,
      lastError,
      clearError: () => setLastError(null),
      signIn,
      signOut,
      refreshState,
      mutate,
    }),
    [
      status,
      adminSub,
      token,
      serverPreset,
      customUrl,
      apiBaseUrl,
      setServerConfig,
      db,
      branchFilter,
      filteredOrders,
      totalSales,
      activeOrderCount,
      deliveryCount,
      pickupCount,
      syncing,
      mutating,
      realtimeStatus,
      lastSyncedAt,
      lastError,
      signIn,
      signOut,
      refreshState,
      mutate,
    ]
  );

  return (
    <OwnerAppContext.Provider value={value}>
      {children}
    </OwnerAppContext.Provider>
  );
}

export function useOwnerApp() {
  const ctx = useContext(OwnerAppContext);
  if (!ctx) {
    throw new Error("useOwnerApp must be used inside OwnerAppProvider");
  }
  return ctx;
}
