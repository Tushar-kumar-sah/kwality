"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import {
  apiFetch,
  getStoredToken,
  setStoredToken,
} from "@/lib/api";
import { disconnectRiderSocket, getRiderSocket } from "@/lib/socket";
import type {
  IncomingOffer,
  Order,
  RiderMeResponse,
} from "@/types/domain";

interface RiderContextValue {
  token: string | null;
  booted: boolean;
  me: RiderMeResponse | null;
  activeOrders: Order[];
  pendingOffer: IncomingOffer | null;
  currentLocation: { lat: number; lng: number } | null;
  socketConnected: boolean;
  lastError: string | null;
  clearError: () => void;
  setSessionToken: (token: string) => Promise<void>;
  signOut: () => void;
  refreshAll: () => Promise<void>;
  toggleOnline: (online: boolean, branchId?: "california-ave" | "panama-ln") => Promise<boolean>;
  acceptOffer: (offerId: string) => Promise<Order | null>;
  rejectOffer: (offerId: string) => Promise<void>;
  simulateLocation: (lat: number, lng: number) => Promise<void>;
}

const RiderContext = createContext<RiderContextValue | null>(null);

function playOfferBeep(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.12);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.38);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.4);
  } catch {
    // Audio may be blocked before user gesture
  }
}

export function RiderSessionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const [token, setToken] = useState<string | null>(null);
  const [booted, setBooted] = useState(false);
  const [me, setMe] = useState<RiderMeResponse | null>(null);
  const [activeOrders, setActiveOrders] = useState<Order[]>([]);
  const [pendingOffer, setPendingOffer] = useState<IncomingOffer | null>(null);
  const [currentLocation, setCurrentLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [socketConnected, setSocketConnected] = useState(false);
  const [lastError, setLastError] = useState<string | null>(null);
  const simulatedRef = useRef(false);

  const refreshAll = useCallback(async (overrideToken?: string) => {
    const t = overrideToken ?? token ?? getStoredToken();
    if (!t) return;
    try {
      const [meData, activeData] = await Promise.all([
        apiFetch<RiderMeResponse>("/rider/me", { token: t }),
        apiFetch<{ pendingOffer: IncomingOffer | null; activeOrders: Order[] }>(
          "/rider/active",
          { token: t }
        ),
      ]);
      setMe(meData);
      setActiveOrders(activeData.activeOrders);
      setPendingOffer(activeData.pendingOffer);
      if (!simulatedRef.current && meData.rider.lat && meData.rider.lng) {
        setCurrentLocation({ lat: meData.rider.lat, lng: meData.rider.lng });
      }
      setLastError(null);
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to sync rider state";
      if (msg.toLowerCase().includes("jwt") || msg.toLowerCase().includes("401")) {
        setStoredToken(null);
        setToken(null);
        setMe(null);
      } else {
        setLastError(msg);
      }
    }
  }, [token]);

  useEffect(() => {
    const stored = getStoredToken();
    if (stored) {
      setToken(stored);
      void refreshAll(stored).finally(() => setBooted(true));
    } else {
      setBooted(true);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Socket.io lifecycle
  useEffect(() => {
    if (!token) {
      disconnectRiderSocket();
      setSocketConnected(false);
      return;
    }

    const socket = getRiderSocket(token);

    const onConnect = () => setSocketConnected(true);
    const onDisconnect = () => setSocketConnected(false);
    const onOfferNew = (offer: IncomingOffer) => {
      setPendingOffer(offer);
      playOfferBeep();
    };
    const onOfferExpired = (payload: { offerId?: string }) => {
      setPendingOffer((prev) =>
        prev && (!payload?.offerId || prev.offerId === payload.offerId)
          ? null
          : prev
      );
      void refreshAll(token);
    };
    const onOrderStatus = () => {
      void refreshAll(token);
    };

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.on("offer:new", onOfferNew);
    socket.on("offer:expired", onOfferExpired);
    socket.on("order:status", onOrderStatus);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.off("offer:new", onOfferNew);
      socket.off("offer:expired", onOfferExpired);
      socket.off("order:status", onOrderStatus);
    };
  }, [token, refreshAll]);

  // 5-second live GPS ping loop while online (browser / Capacitor WebView Geolocation)
  useEffect(() => {
    if (!token || !me || me.rider.status === "OFFLINE") return;

    const sendPing = (lat: number, lng: number, accuracyM?: number, speedMs?: number | null) => {
      setCurrentLocation({ lat, lng });
      const speedMph = speedMs && speedMs > 0 ? speedMs * 2.23694 : undefined;
      void apiFetch("/rider/location", {
        method: "POST",
        token,
        body: JSON.stringify({ lat, lng, accuracyM, speedMph }),
      }).catch(() => {});
    };

    const tick = () => {
      if (simulatedRef.current && currentLocation) {
        sendPing(currentLocation.lat, currentLocation.lng, 5, 0);
        return;
      }
      if (typeof navigator !== "undefined" && navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (pos) =>
            sendPing(
              pos.coords.latitude,
              pos.coords.longitude,
              pos.coords.accuracy,
              pos.coords.speed
            ),
          () => {
            // Fallback silently if desktop browser declines GPS permission
          },
          { enableHighAccuracy: true, timeout: 4000, maximumAge: 3000 }
        );
      }
    };

    const interval = setInterval(tick, 5000);
    return () => clearInterval(interval);
  }, [token, me?.rider.status]); // eslint-disable-line react-hooks/exhaustive-deps

  const setSessionToken = useCallback(
    async (nextToken: string) => {
      setStoredToken(nextToken);
      setToken(nextToken);
      await refreshAll(nextToken);
    },
    [refreshAll]
  );

  const signOut = useCallback(() => {
    disconnectRiderSocket();
    setStoredToken(null);
    setToken(null);
    setMe(null);
    setActiveOrders([]);
    setPendingOffer(null);
    simulatedRef.current = false;
  }, []);

  const toggleOnline = useCallback(
    async (online: boolean, branchId?: "california-ave" | "panama-ln") => {
      if (!token) return false;
      try {
        await apiFetch("/rider/status", {
          method: "POST",
          token,
          body: JSON.stringify({ online, activeBranchId: branchId }),
        });
        await refreshAll(token);
        return true;
      } catch (err) {
        setLastError(err instanceof Error ? err.message : "Could not update status");
        return false;
      }
    },
    [token, refreshAll]
  );

  const acceptOffer = useCallback(
    async (offerId: string): Promise<Order | null> => {
      if (!token) return null;
      try {
        const res = await apiFetch<{ ok: boolean; order?: Order }>(
          `/orders/offers/${offerId}/accept`,
          { method: "POST", token }
        );
        setPendingOffer(null);
        await refreshAll(token);
        return res.order ?? null;
      } catch (err) {
        setLastError(err instanceof Error ? err.message : "Failed to accept offer");
        setPendingOffer(null);
        return null;
      }
    },
    [token, refreshAll]
  );

  const rejectOffer = useCallback(
    async (offerId: string) => {
      if (!token) return;
      try {
        await apiFetch(`/orders/offers/${offerId}/reject`, {
          method: "POST",
          token,
        });
      } catch {
        // Ignore if already expired
      } finally {
        setPendingOffer(null);
        await refreshAll(token);
      }
    },
    [token, refreshAll]
  );

  const simulateLocation = useCallback(
    async (lat: number, lng: number) => {
      simulatedRef.current = true;
      setCurrentLocation({ lat, lng });
      if (token) {
        try {
          await apiFetch("/rider/location", {
            method: "POST",
            token,
            body: JSON.stringify({ lat, lng, accuracyM: 4, speedMph: 12 }),
          });
        } catch (err) {
          setLastError(err instanceof Error ? err.message : "Simulated GPS rejected");
        }
      }
    },
    [token]
  );

  return (
    <RiderContext.Provider
      value={{
        token,
        booted,
        me,
        activeOrders,
        pendingOffer,
        currentLocation,
        socketConnected,
        lastError,
        clearError: () => setLastError(null),
        setSessionToken,
        signOut,
        refreshAll: () => refreshAll(),
        toggleOnline,
        acceptOffer,
        rejectOffer,
        simulateLocation,
      }}
    >
      {children}
    </RiderContext.Provider>
  );
}

export function useRiderSession(): RiderContextValue {
  const ctx = useContext(RiderContext);
  if (!ctx) throw new Error("useRiderSession must be used inside RiderSessionProvider");
  return ctx;
}
