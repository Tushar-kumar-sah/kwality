import {
  KWALITY_TOPICS,
  kwalityDriverTopic,
  kwalityOrderTopic,
  type KwalityRealtimePayload,
} from "@kwality/shared";

interface BroadcastMessage {
  topic: string;
  event: "kwality_event";
  payload: KwalityRealtimePayload;
}

function getSupabaseBroadcastConfig() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(/\/$/, "");
  const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!url || !secretKey) return null;
  return { url, secretKey };
}

/**
 * Publishes lightweight, non-PII invalidation & live tracking events over
 * Supabase Realtime Broadcast REST API (safe for stateless Vercel serverless).
 */
export async function broadcastKwalityEvents(
  entries: Array<{ topic: string; payload: Omit<KwalityRealtimePayload, "ts"> }>
): Promise<boolean> {
  const cfg = getSupabaseBroadcastConfig();
  if (!cfg || entries.length === 0) return false;

  const ts = Date.now();
  const messages: BroadcastMessage[] = entries.map((e) => ({
    topic: e.topic,
    event: "kwality_event",
    payload: { ...e.payload, ts },
  }));

  try {
    const res = await fetch(`${cfg.url}/realtime/v1/api/broadcast`, {
      method: "POST",
      headers: {
        apikey: cfg.secretKey,
        Authorization: `Bearer ${cfg.secretKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ messages }),
      cache: "no-store",
    });
    return res.ok;
  } catch (err) {
    console.error("Supabase Realtime broadcast error:", err);
    return false;
  }
}

export function broadcastOrderUpdate(opts: {
  orderNumber: string;
  orderId?: string;
  status?: string;
  branchId?: string;
  driverId?: string;
  driverFirstName?: string;
  type: "ORDER_PAID" | "ORDER_UPDATED" | "DRIVER_ASSIGNED";
  includeDriversQueue?: boolean;
}) {
  const basePayload: Omit<KwalityRealtimePayload, "ts"> = {
    type: opts.type,
    orderNumber: opts.orderNumber,
    orderId: opts.orderId,
    status: opts.status,
    branchId: opts.branchId,
    driverId: opts.driverId,
    driverFirstName: opts.driverFirstName,
  };

  const entries: Array<{ topic: string; payload: Omit<KwalityRealtimePayload, "ts"> }> = [
    { topic: KWALITY_TOPICS.owner, payload: basePayload },
    { topic: kwalityOrderTopic(opts.orderNumber), payload: basePayload },
  ];

  if (opts.includeDriversQueue) {
    entries.push({ topic: KWALITY_TOPICS.drivers, payload: basePayload });
  }
  if (opts.driverId) {
    entries.push({ topic: kwalityDriverTopic(opts.driverId), payload: basePayload });
  }

  return broadcastKwalityEvents(entries);
}

export { KWALITY_TOPICS, kwalityDriverTopic, kwalityOrderTopic };
