export type BranchId = "california-ave" | "panama-ln";

export type OrderType = "PICKUP" | "DELIVERY";

export type SpiceLevel = "Mild" | "Medium" | "Hot" | "Extra Hot";

export type OrderStatus =
  | "CREATED"
  | "PAYMENT_PENDING"
  | "PAID"
  | "ACCEPTED"
  | "PREPARING"
  | "READY"
  | "DRIVER_ASSIGNED"
  | "PICKED_UP"
  | "OUT_FOR_DELIVERY"
  | "DELIVERED"
  | "COMPLETED"
  | "CANCELLED"
  | "REFUNDED";

export type StaffRole =
  | "OWNER"
  | "ADMIN"
  | "BRANCH_MANAGER"
  | "KITCHEN_STAFF"
  | "ORDER_MANAGER"
  | "DELIVERY_MANAGER";

export interface Branch {
  id: BranchId;
  name: string;
  shortName: string;
  address: string;
  cityStateZip: string;
  phone: string;
  hours: string;
  deliveryRadiusMiles: number;
  deliveryFee: number;
  isOrderingPaused: boolean;
  mapsUrl: string;
  uberEatsUrl: string;
  doordashUrl: string;
  image: string;
  lat: number;
  lng: number;
}

export interface ItemVariation {
  id: string;
  name: string;
  priceDelta: number;
}

export interface ItemAddon {
  id: string;
  name: string;
  price: number;
}

export interface MenuItem {
  id: string;
  name: string;
  description: string;
  price: number;
  category: string;
  section: "indian" | "ice-cream";
  isVegetarian: boolean;
  supportsSpiceLevel: boolean;
  popular?: boolean;
  special?: boolean;
  image: string;
  variations?: ItemVariation[];
  addons?: ItemAddon[];
  availableBranches: BranchId[];
}

export interface OrderItem {
  menuItemId: string;
  name: string;
  quantity: number;
  unitPrice: number;
  variation?: string;
  addons?: string[];
  spiceLevel?: SpiceLevel;
  specialInstructions?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  branchId: BranchId;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  orderType: OrderType;
  deliveryAddress?: string;
  deliveryLat?: number;
  deliveryLng?: number;
  deliveryInstructions?: string;
  scheduledTime: string;
  items: OrderItem[];
  subtotal: number;
  tax: number;
  deliveryFee: number;
  discount: number;
  tip?: number;
  refundedAmount?: number;
  total: number;
  couponCode?: string;
  paymentStatus: "PAID" | "PENDING" | "FAILED" | "REFUNDED";
  paymentIntentId: string;
  status: OrderStatus;
  driverId?: string;
  driverName?: string;
  pickedUpAt?: string;
  deliveredAt?: string;
  deliveryPhotoUrl?: string;
  createdAt: string;
  updatedAt: string;
  notes?: string;
}

export interface Driver {
  id: string;
  name: string;
  phone: string;
  vehicle: string;
  licensePlate: string;
  status: "AVAILABLE" | "BUSY" | "OFFLINE";
  verified: boolean;
  activeOrderId?: string;
  completedDeliveries: number;
  rating: number;
  branchId: BranchId;
  currentLat?: number;
  currentLng?: number;
  lastLocationAt?: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  totalOrders: number;
  totalSpent: number;
  savedAddresses: string[];
  joinedAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: "PERCENT" | "FIXED";
  value: number;
  minOrder: number;
  active: boolean;
  branchId: BranchId | "ALL";
  usageCount: number;
}

export interface CateringEnquiry {
  id: string;
  customerName: string;
  email: string;
  phone: string;
  eventType: "Wedding" | "Birthday" | "Corporate Event" | "Family Gathering" | "Other";
  eventDate: string;
  guestCount: number;
  branchId: BranchId;
  notes: string;
  status: "NEW" | "CONTACTED" | "QUOTED" | "CONFIRMED" | "ARCHIVED";
  createdAt: string;
}

export interface StaffMember {
  id: string;
  name: string;
  email: string;
  role: StaffRole;
  branchAccess: BranchId | "ALL";
  active: boolean;
}

export interface RefundRecord {
  id: string;
  orderId: string;
  orderNumber?: string;
  stripeRefundId?: string;
  amount: number;
  reason: string;
  note?: string;
  issuedBy: string;
  createdAt: string;
}

export interface AdminAuditLogRecord {
  id: string;
  action: string;
  targetType: string;
  targetId: string;
  actor: string;
  details: string;
  createdAt: string;
}

export interface KwalityDatabase {
  branches: Branch[];
  menuItems: MenuItem[];
  orders: Order[];
  drivers: Driver[];
  customers: Customer[];
  coupons: Coupon[];
  cateringEnquiries: CateringEnquiry[];
  staff: StaffMember[];
  refunds?: RefundRecord[];
  auditLogs?: AdminAuditLogRecord[];
}
