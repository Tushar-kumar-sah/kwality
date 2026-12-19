import type { OrderStatus } from "../types/domain";

// =============================================================================
// Strict Backend-Only Order State Machine
// CREATED -> ASSIGNED -> ACCEPTED -> REACHED_RESTAURANT -> PICKED_UP -> REACHED_CUSTOMER -> DELIVERED
// Side states: OFFER_REJECTED / OFFER_EXPIRED (eligible for re-dispatch), CANCELLED
// =============================================================================

export const ALLOWED_TRANSITIONS: Record<OrderStatus, ReadonlySet<OrderStatus>> = {
  CREATED: new Set<OrderStatus>(["ASSIGNED", "CANCELLED"]),
  ASSIGNED: new Set<OrderStatus>([
    "ACCEPTED",
    "OFFER_REJECTED",
    "OFFER_EXPIRED",
    "CANCELLED",
  ]),
  OFFER_REJECTED: new Set<OrderStatus>(["ASSIGNED", "CANCELLED"]),
  OFFER_EXPIRED: new Set<OrderStatus>(["ASSIGNED", "CANCELLED"]),
  ACCEPTED: new Set<OrderStatus>(["REACHED_RESTAURANT", "CANCELLED"]),
  REACHED_RESTAURANT: new Set<OrderStatus>(["PICKED_UP", "CANCELLED"]),
  PICKED_UP: new Set<OrderStatus>(["REACHED_CUSTOMER", "CANCELLED"]),
  REACHED_CUSTOMER: new Set<OrderStatus>(["DELIVERED", "CANCELLED"]),
  DELIVERED: new Set<OrderStatus>([]),
  CANCELLED: new Set<OrderStatus>([]),
};

export const DISPATCHABLE_ORDER_STATUSES: ReadonlyArray<OrderStatus> = [
  "CREATED",
  "OFFER_REJECTED",
  "OFFER_EXPIRED",
];

export const ACTIVE_ORDER_STATUSES: ReadonlyArray<OrderStatus> = [
  "CREATED",
  "ASSIGNED",
  "OFFER_REJECTED",
  "OFFER_EXPIRED",
  "ACCEPTED",
  "REACHED_RESTAURANT",
  "PICKED_UP",
  "REACHED_CUSTOMER",
];

export class InvalidOrderTransitionError extends Error {
  public readonly statusCode = 409;

  constructor(from: OrderStatus, to: OrderStatus) {
    super(`Invalid order state transition: ${from} -> ${to}`);
    this.name = "InvalidOrderTransitionError";
  }
}

export function canTransitionOrder(
  from: OrderStatus,
  to: OrderStatus
): boolean {
  return ALLOWED_TRANSITIONS[from]?.has(to) ?? false;
}

export function assertOrderTransition(
  from: OrderStatus,
  to: OrderStatus
): void {
  if (!canTransitionOrder(from, to)) {
    throw new InvalidOrderTransitionError(from, to);
  }
}
