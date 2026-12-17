import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { NativeModules, Platform } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import type { Branch, Driver, OrderItem, OrderStatus } from "@kwality/shared";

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
  createdAt: string;
  updatedAt: string;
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
    const scriptURL: string | undefined =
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
  serverPreset: ServerPreset;
  customUrl: string;
  apiBaseUrl: string;
  setServerConfig: (preset: ServerPreset, customUrl?: string) => Promise<void>;
  state: DriverScopedState | null;
  driver: Driver | null;
  syncing: boolean;
  mutating: boolean;
  lastSyncedAt: string | null;
  lastError: string | null;
  clearError: () => void;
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
  const [token, setToken] = useState<string | null>(null);
  const [serverPreset, setServerPreset] = useState<ServerPreset>(
    envDefault ? "custom" : "local"
  );
  const [customUrl, setCustomUrl] = useState<string>(
    envDefault || PRODUCTION_API_URL
  );
  const [state, setState] = useState<DriverScopedState | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [lastError, setLastError] = useState<string | null>(null);

  const tokenRef = useRef<string | null>(null);
  tokenRef.current = token;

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
      setState(null);
      setStatus("unauthenticated");
      if (message) setLastError(message);
      await persistSession(null, null, serverPreset, customUrl);
    },
    [customUrl, persistSession, serverPreset]
  );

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
    [invalidateSession]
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
        saved.serverPreset || (envDefault ? "custom" : "local");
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
        const verifyRes = await fetch(`${base}/api/driver/auth/session`, {
          credentials: "include",
          headers: buildDriverHeaders(saved.token),
        });
        if (!verifyRes.ok) {
          if (!cancelled) setStatus("unauthenticated");
          return;
        }
        const verifyJson = (await verifyRes.json()) as {
          authenticated?: boolean;
        };
        if (!verifyJson.authenticated) {
          if (!cancelled) setStatus("unauthenticated");
          return;
        }
        if (!cancelled) {
          tokenRef.current = saved.token;
          setToken(saved.token);
          const loaded = await fetchDriverState(saved.token, base, false);
          setStatus(loaded ? "authenticated" : "unauthenticated");
        }
      } catch {
        if (!cancelled) setStatus("unauthenticated");
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [envDefault, fetchDriverState, localDefault]);

  // Background 15s polling while signed in
  useEffect(() => {
    if (status !== "authenticated" || !token) return;
    const timer = setInterval(() => {
      if (tokenRef.current) {
        void fetchDriverState(tokenRef.current, apiBaseUrl, true);
      }
    }, 15000);
    return () => clearInterval(timer);
  }, [apiBaseUrl, fetchDriverState, status, token]);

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
      if (!tokenRef.current) return;
      await fetchDriverState(tokenRef.current, apiBaseUrl, quiet);
    },
    [apiBaseUrl, fetchDriverState]
  );

  const mutate = useCallback(
    async (payload: Record<string, unknown>): Promise<boolean> => {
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
      serverPreset,
      customUrl,
      apiBaseUrl,
      setServerConfig,
      state,
      driver: state?.driver ?? null,
      syncing,
      mutating,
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
      serverPreset,
      customUrl,
      apiBaseUrl,
      setServerConfig,
      state,
      syncing,
      mutating,
      lastSyncedAt,
      lastError,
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
