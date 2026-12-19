import type { BranchId, OrderTempType, TempClass } from "../config/dispatchConfig";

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

export type OfferStatus =
  | "PENDING"
  | "ACCEPTED"
  | "REJECTED"
  | "EXPIRED"
  | "SUPERSEDED";

export interface BranchRecord {
  id: BranchId;
  name: string;
  shortName: string;
  address: string;
  city: string;
  state: string;
  postalCode: string;
  phone: string;
  timezone: string;
  openTime: string;
  closeTime: string;
  lat: number;
  lng: number;
  geofenceRadiusM: number;
  isActive: boolean;
}

export interface RiderRecord {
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
  recentOffers: number;
  recentAccepts: number;
  activeOrderCount: number;
  lastLocationAt: string | null;
}

export interface OrderItemInput {
  menuItemId?: string;
  name: string;
  category: string;
  quantity: number;
  unitPriceUsd: number;
  tempClass: TempClass;
  prepMinutes: number;
  notes?: string;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  externalOrderRef?: string | null;
  branchId: BranchId;
  branchName?: string;
  branchShortName?: string;
  branchLat?: number;
  branchLng?: number;
  branchAddress?: string;
  branchPhone?: string;
  customerId: string;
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
  deliveryOtp: string;
  deliveryPhotoUrl: string | null;
  geofenceArrivalVerified: boolean;
  deliveryWithoutGeofence: boolean;
  subtotalUsd: number;
  promoCode: string | null;
  promoDiscountUsd: number;
  taxUsd: number;
  deliveryFeeUsd: number;
  tipUsd: number;
  customerTotalUsd: number;
  predictedPrepMinutes: number;
  predictedReadyAt: string;
  predictedPickupMiles: number | null;
  predictedDropMiles: number;
  predictedBranchToDropMin: number;
  coldMeltLimitMinutes: number | null;
  promisedSlaAt: string | null;
  offerAttemptCount: number;
  payoutBumpUsd: number;
  excludedRiderIds: string[];
  surgeMultiplier: number;
  placedAt: string;
  assignedAt: string | null;
  acceptedAt: string | null;
  reachedRestaurantAt: string | null;
  pickedUpAt: string | null;
  reachedCustomerAt: string | null;
  deliveredAt: string | null;
  items: OrderItemInput[];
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

export interface BatchCandidate {
  branchId: BranchId;
  orderIds: [string, string];
  orderNumbers: [string, string];
  firstDropOrderId: string;
  secondDropOrderId: string;
  dropoffSeparationMiles: number;
  extraDelayFirstOrderMin: number;
  order1TransitMin: number;
  order2TransitMin: number;
  allowed: boolean;
  reason: string;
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
  batchEvaluations: BatchCandidate[];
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
