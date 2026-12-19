export type BranchId = "california-ave" | "panama-ln";
export type TempClass = "HOT" | "COLD" | "AMBIENT";
export type OrderTempType = "HOT_ONLY" | "COLD_ONLY" | "MIXED";

export type OrderStatus =
  | "CREATED"
  | "ASSIGNED"
  | "ACCEPTED"
  | "REACHED_RESTAURANT"
  | "PICKED_UP"
  | "REACHED_CUSTOMER"
  | "DELIVERED"
  | "OFFER_REJECTED"
  | "OFFER_EXPIRED"
  | "CANCELLED";

export type RiderStatus = "OFFLINE" | "ONLINE_IDLE" | "OFFERED" | "BUSY";

export interface BranchInfo {
  id: BranchId;
  name: string;
  shortName: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  phone: string;
  lat: number;
  lng: number;
  geofenceRadiusM: number;
  isOpenNow?: boolean;
  hoursLabel?: string;
  surgeMultiplier?: number;
  surgeReasons?: string[];
}

export interface RiderProfile {
  id: string;
  employeeCode: string;
  fullName: string;
  phone: string;
  homeBranchId: BranchId;
  activeBranchId: BranchId | null;
  vehicleLabel: string;
  hasHotBag: boolean;
  hasColdBag: boolean;
  status: RiderStatus;
  lat: number;
  lng: number;
  acceptRate: number;
  activeOrderCount: number;
  lastLocationAt: string | null;
}

export interface OrderItem {
  menuItemId?: string;
  name: string;
  category: string;
  quantity: number;
  unitPriceUsd: number;
  tempClass: TempClass;
  prepMinutes: number;
  notes?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  branchId: BranchId;
  branchName?: string;
  branchShortName?: string;
  branchAddress?: string;
  branchPhone?: string;
  branchLat?: number;
  branchLng?: number;
  customerName: string;
  customerPhone: string;
  assignedRiderId: string | null;
  batchId: string | null;
  status: OrderStatus;
  orderTempType: OrderTempType;
  dropAddress: string;
  dropLat: number;
  dropLng: number;
  deliveryNotes: string | null;
  geofenceArrivalVerified: boolean;
  deliveryWithoutGeofence: boolean;
  subtotalUsd: number;
  promoCode: string | null;
  promoDiscountUsd: number;
  tipUsd: number;
  customerTotalUsd: number;
  predictedPrepMinutes: number;
  predictedReadyAt: string;
  predictedPickupMiles: number | null;
  predictedDropMiles: number;
  predictedBranchToDropMin: number;
  coldMeltLimitMinutes: number | null;
  offerAttemptCount: number;
  payoutBumpUsd: number;
  surgeMultiplier: number;
  placedAt: string;
  acceptedAt: string | null;
  reachedRestaurantAt: string | null;
  pickedUpAt: string | null;
  reachedCustomerAt: string | null;
  deliveredAt: string | null;
  items: OrderItem[];
}

export interface PackingSummary {
  orderTempType: OrderTempType;
  requiresHotBag: boolean;
  requiresColdBag: boolean;
  separateBagsRequired: boolean;
  warningText: string | null;
  meltLimitMinutes: number | null;
  groups: {
    HOT: OrderItem[];
    COLD: OrderItem[];
    AMBIENT: OrderItem[];
  };
}

export interface PayoutBreakdown {
  baseFeeUsd: number;
  distanceFeeUsd: number;
  waitingFeeUsd: number;
  surgeBonusUsd: number;
  incentiveBonusUsd: number;
  retryBumpUsd: number;
  tipUsd: number;
  surgeMultiplier: number;
  distanceMiles: number;
  waitMinutes: number;
  totalPayoutUsd: number;
}

export interface IncomingOffer {
  offerId: string;
  orderId: string;
  orderNumber: string;
  branchId: BranchId;
  branchName: string;
  orderTempType: OrderTempType;
  coldMeltLimitMinutes: number | null;
  itemsCount: number;
  pickupMiles: number;
  dropMiles: number;
  dropAddress: string;
  estimatedPayoutUsd: number;
  tipUsd: number;
  retryBumpUsd: number;
  ttlSeconds?: number;
  expiresAt: string;
  payoutBreakdown?: PayoutBreakdown;
}

export interface RiderMeResponse {
  rider: RiderProfile;
  bakersfieldTime: string;
  kitchenOpenNow: boolean;
  allowOffHoursDev: boolean;
  activeBranchId: BranchId;
  branches: BranchInfo[];
  today: {
    totalPayoutUsd: number;
    tipsUsd: number;
    ordersCount: number;
  };
}

export interface EarningsResponse {
  range: "day" | "week";
  summary: {
    totalPayoutUsd: number;
    baseFeeUsd: number;
    distanceFeeUsd: number;
    waitingFeeUsd: number;
    surgeBonusUsd: number;
    incentiveBonusUsd: number;
    retryBumpUsd: number;
    tipsUsd: number;
    totalMiles: number;
    ordersCount: number;
  };
  history: Array<{
    id: string;
    orderId: string;
    orderNumber: string;
    branchId: string;
    branchName: string;
    orderTempType: OrderTempType;
    promoCode: string | null;
    promoDiscountUsd: number;
    distanceMiles: number;
    waitMinutes: number;
    baseFeeUsd: number;
    distanceFeeUsd: number;
    waitingFeeUsd: number;
    surgeBonusUsd: number;
    incentiveBonusUsd: number;
    retryBumpUsd: number;
    tipUsd: number;
    totalPayoutUsd: number;
    surgeMultiplier: number;
    settledAt: string;
  }>;
  activeIncentives: Array<{
    id: string;
    title: string;
    description: string;
    branch_id: string | null;
    amount_usd: number;
  }>;
}

export interface CostBreakdown {
  riderId: string;
  riderName: string;
  orderId: string;
  orderNumber: string;
  orderTempType: OrderTempType;
  branchId: BranchId;
  feasible: boolean;
  infeasibleReason?: string;
  riderToBranchMiles: number;
  riderToBranchMin: number;
  branchToDropMiles: number;
  branchToDropMin: number;
  foodReadyInMin: number;
  riderIdleWaitMin: number;
  foodWaitingMin: number;
  totalDeliveryMin: number;
  acceptanceProbability: number;
  w1Cost: number;
  w2Cost: number;
  w3Cost: number;
  w4Cost: number;
  w5Cost: number;
  meltRiskPenalty: number;
  slaBreachPenalty: number;
  overloadPenalty: number;
  bagPenalty: number;
  totalCost: number;
}

export interface DispatchDebugSnapshot {
  ranAt: string;
  branchHoursOpen: Record<BranchId, boolean>;
  surgeByBranch: Record<
    BranchId,
    {
      openOrders: number;
      onlineIdleRiders: number;
      demandSupplyRatio: number;
      multiplier: number;
      reasons: string[];
    }
  >;
  ridersConsidered: Array<{
    id: string;
    name: string;
    status: RiderStatus;
    activeBranchId: BranchId | null;
    acceptRate: number;
    activeOrderCount: number;
  }>;
  ordersConsidered: Array<{
    id: string;
    orderNumber: string;
    branchId: BranchId;
    orderTempType: OrderTempType;
    status: OrderStatus;
    coldMeltLimitMinutes: number | null;
    predictedReadyAt: string;
    offerAttemptCount: number;
    payoutBumpUsd: number;
  }>;
  batchEvaluations: Array<{
    branchId: BranchId;
    orderIds: [string, string];
    orderNumbers: [string, string];
    dropoffSeparationMiles: number;
    extraDelayFirstOrderMin: number;
    order1TransitMin: number;
    order2TransitMin: number;
    allowed: boolean;
    reason: string;
  }>;
  costMatrix: CostBreakdown[][];
  assignments: Array<{
    riderId: string;
    riderName: string;
    orderId: string;
    orderNumber: string;
    batchId: string | null;
    totalCost: number;
    estimatedPayoutUsd: number;
    expiresAt: string;
  }>;
}
