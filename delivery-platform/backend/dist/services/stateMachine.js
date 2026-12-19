"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.InvalidOrderTransitionError = exports.ACTIVE_ORDER_STATUSES = exports.DISPATCHABLE_ORDER_STATUSES = exports.ALLOWED_TRANSITIONS = void 0;
exports.canTransitionOrder = canTransitionOrder;
exports.assertOrderTransition = assertOrderTransition;
// =============================================================================
// Strict Backend-Only Order State Machine
// CREATED -> ASSIGNED -> ACCEPTED -> REACHED_RESTAURANT -> PICKED_UP -> REACHED_CUSTOMER -> DELIVERED
// Side states: OFFER_REJECTED / OFFER_EXPIRED (eligible for re-dispatch), CANCELLED
// =============================================================================
exports.ALLOWED_TRANSITIONS = {
    CREATED: new Set(["ASSIGNED", "CANCELLED"]),
    ASSIGNED: new Set([
        "ACCEPTED",
        "OFFER_REJECTED",
        "OFFER_EXPIRED",
        "CANCELLED",
    ]),
    OFFER_REJECTED: new Set(["ASSIGNED", "CANCELLED"]),
    OFFER_EXPIRED: new Set(["ASSIGNED", "CANCELLED"]),
    ACCEPTED: new Set(["REACHED_RESTAURANT", "CANCELLED"]),
    REACHED_RESTAURANT: new Set(["PICKED_UP", "CANCELLED"]),
    PICKED_UP: new Set(["REACHED_CUSTOMER", "CANCELLED"]),
    REACHED_CUSTOMER: new Set(["DELIVERED", "CANCELLED"]),
    DELIVERED: new Set([]),
    CANCELLED: new Set([]),
};
exports.DISPATCHABLE_ORDER_STATUSES = [
    "CREATED",
    "OFFER_REJECTED",
    "OFFER_EXPIRED",
];
exports.ACTIVE_ORDER_STATUSES = [
    "CREATED",
    "ASSIGNED",
    "OFFER_REJECTED",
    "OFFER_EXPIRED",
    "ACCEPTED",
    "REACHED_RESTAURANT",
    "PICKED_UP",
    "REACHED_CUSTOMER",
];
class InvalidOrderTransitionError extends Error {
    statusCode = 409;
    constructor(from, to) {
        super(`Invalid order state transition: ${from} -> ${to}`);
        this.name = "InvalidOrderTransitionError";
    }
}
exports.InvalidOrderTransitionError = InvalidOrderTransitionError;
function canTransitionOrder(from, to) {
    return exports.ALLOWED_TRANSITIONS[from]?.has(to) ?? false;
}
function assertOrderTransition(from, to) {
    if (!canTransitionOrder(from, to)) {
        throw new InvalidOrderTransitionError(from, to);
    }
}
//# sourceMappingURL=stateMachine.js.map