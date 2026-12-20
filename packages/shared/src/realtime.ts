export type KwalityRealtimeEventType =
  | "CATALOG_UPDATED"
  | "BRANCH_UPDATED"
  | "COUPON_UPDATED"
  | "ORDER_PAID"
  | "ORDER_UPDATED"
  | "DRIVER_ASSIGNED"
  | "DRIVER_STATUS"
  | "DRIVER_LOCATION"
  | "CATERING_NEW"
  | "CATERING_UPDATED"
  | "FLEET_UPDATED"
  | "TABLE_REQUEST"
  | "CONTACT_MESSAGE"
  | "ORDER_SUPPORT";

export interface KwalityRealtimePayload {
  type: KwalityRealtimeEventType;
  orderNumber?: string;
  orderId?: string;
  status?: string;
  branchId?: string;
  driverId?: string;
  driverFirstName?: string;
  lat?: number;
  lng?: number;
  ts: number;
}

export type KwalityRealtimeStatus = "connecting" | "connected" | "disconnected";

export interface KwalityRealtimeSubscriptionOptions {
  supabaseUrl?: string;
  publishableKey?: string;
  topics: string[];
  onEvent: (topic: string, payload: KwalityRealtimePayload) => void;
  onStatusChange?: (status: KwalityRealtimeStatus) => void;
}

export function kwalityOrderTopic(orderNumber: string): string {
  return `kwality-order-${orderNumber.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "")}`;
}

export function kwalityDriverTopic(driverId: string): string {
  return `kwality-driver-${driverId.trim().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

export const KWALITY_TOPICS = {
  catalog: "kwality-catalog",
  owner: "kwality-owner",
  drivers: "kwality-drivers",
} as const;

export interface KwalityRealtimeHandle {
  close: () => void;
}

/**
 * Zero-dependency Supabase Realtime Broadcast WebSocket client (Phoenix v1 protocol).
 * Works identically in browsers (Next.js) and React Native / Expo (Hermes).
 */
export function subscribeKwalityRealtime(
  opts: KwalityRealtimeSubscriptionOptions
): KwalityRealtimeHandle {
  const cleanUrl = opts.supabaseUrl?.trim().replace(/\/$/, "");
  const cleanKey = opts.publishableKey?.trim();
  const uniqueTopics = Array.from(new Set(opts.topics.filter(Boolean)));

  if (!cleanUrl || !cleanKey || uniqueTopics.length === 0 || typeof WebSocket === "undefined") {
    opts.onStatusChange?.("disconnected");
    return { close: () => {} };
  }

  const wsBase = cleanUrl.replace(/^https:/i, "wss:").replace(/^http:/i, "ws:");
  const wsUrl = `${wsBase}/realtime/v1/websocket?apikey=${encodeURIComponent(
    cleanKey
  )}&vsn=1.0.0`;

  let ws: WebSocket | null = null;
  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  let closed = false;
  let retryAttempt = 0;
  let refCounter = 1;

  const clearTimers = () => {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const nextRef = () => String(refCounter++);

  const scheduleReconnect = () => {
    if (closed) return;
    opts.onStatusChange?.("disconnected");
    const delayMs = Math.min(15000, 1000 * Math.pow(1.6, retryAttempt));
    retryAttempt = Math.min(retryAttempt + 1, 8);
    reconnectTimer = setTimeout(() => {
      if (!closed) connect();
    }, delayMs);
  };

  const connect = () => {
    if (closed) return;
    opts.onStatusChange?.("connecting");

    try {
      ws = new WebSocket(wsUrl);
    } catch {
      scheduleReconnect();
      return;
    }

    const activeSocket = ws;

    activeSocket.onopen = () => {
      if (closed || ws !== activeSocket) return;
      retryAttempt = 0;
      opts.onStatusChange?.("connected");

      for (const topic of uniqueTopics) {
        try {
          activeSocket.send(
            JSON.stringify({
              topic: `realtime:${topic}`,
              event: "phx_join",
              payload: { config: { broadcast: { self: false, ack: false } } },
              ref: nextRef(),
            })
          );
        } catch {
          // ignore send errors on closing socket
        }
      }

      heartbeatTimer = setInterval(() => {
        if (closed || activeSocket.readyState !== 1) return;
        try {
          activeSocket.send(
            JSON.stringify({
              topic: "phoenix",
              event: "heartbeat",
              payload: {},
              ref: nextRef(),
            })
          );
        } catch {
          // ignore
        }
      }, 25000);
    };

    activeSocket.onmessage = (evt) => {
      if (closed) return;
      try {
        const msg = JSON.parse(String(evt.data)) as {
          topic?: string;
          event?: string;
          payload?: {
            event?: string;
            payload?: KwalityRealtimePayload;
          };
        };
        if (
          msg.event === "broadcast" &&
          msg.payload?.event === "kwality_event" &&
          msg.payload.payload &&
          msg.payload.payload.type
        ) {
          const shortTopic = (msg.topic || "").replace(/^realtime:/, "");
          opts.onEvent(shortTopic, msg.payload.payload);
        }
      } catch {
        // ignore malformed frames
      }
    };

    activeSocket.onerror = () => {
      // onclose will trigger reconnect cleanly
    };

    activeSocket.onclose = () => {
      clearTimers();
      if (ws === activeSocket) ws = null;
      if (!closed) {
        scheduleReconnect();
      }
    };
  };

  connect();

  return {
    close: () => {
      closed = true;
      clearTimers();
      if (ws) {
        try {
          ws.close();
        } catch {
          // ignore
        }
        ws = null;
      }
      opts.onStatusChange?.("disconnected");
    },
  };
}
