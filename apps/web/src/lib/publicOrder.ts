import type { Order } from "@kwality/shared";

interface DbOrderWithItems {
  id: string;
  orderNumber: string;
  branchId: string;
  orderType: string;
  scheduledTime: string;
  status: string;
  paymentStatus: string;
  driverName?: string | null;
  subtotal: number;
  tax: number;
  deliveryFee: number;
  discount: number;
  tip?: number | null;
  refundedAmount?: number | null;
  total: number;
  pickedUpAt?: Date | string | null;
  deliveredAt?: Date | string | null;
  deliveryPhotoUrl?: string | null;
  createdAt: Date | string;
  updatedAt: Date | string;
  items: Array<{
    menuItemId: string;
    name: string;
    quantity: number;
    unitPrice: number;
    variation?: string | null;
    addons: string[];
    spiceLevel?: string | null;
  }>;
}

export interface PublicTrackingExtra {
  driverFirstName?: string;
  driverStatusMessage?: string;
  pickupLocation?: {
    name: string;
    address: string;
    cityStateZip: string;
    lat: number;
    lng: number;
    phone: string;
  };
  trackingToken?: string;
}

export function sanitizePublicOrder(
  order: DbOrderWithItems,
  extra?: PublicTrackingExtra
): Partial<Order> & {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  orderType: string;
  branchId: Order["branchId"];
  scheduledTime: string;
  subtotal: number;
  tax: number;
  deliveryFee: number;
  discount: number;
  tip?: number | null;
  refundedAmount?: number | null;
  total: number;
} & PublicTrackingExtra {
  return {
    id: order.id,
    orderNumber: order.orderNumber,
    branchId: order.branchId as Order["branchId"],
    orderType: order.orderType as Order["orderType"],
    scheduledTime: order.scheduledTime,
    status: order.status as Order["status"],
    paymentStatus: order.paymentStatus as Order["paymentStatus"],
    subtotal: order.subtotal,
    tax: order.tax,
    deliveryFee: order.deliveryFee,
    discount: order.discount,
    tip: order.tip ?? 0,
    refundedAmount: order.refundedAmount ?? 0,
    total: order.total,
    pickedUpAt: order.pickedUpAt
      ? order.pickedUpAt instanceof Date
        ? order.pickedUpAt.toISOString()
        : order.pickedUpAt
      : undefined,
    deliveredAt: order.deliveredAt
      ? order.deliveredAt instanceof Date
        ? order.deliveredAt.toISOString()
        : order.deliveredAt
      : undefined,
    ...(order.deliveryPhotoUrl && ["DELIVERED", "COMPLETED"].includes(order.status)
      ? { deliveryPhotoUrl: order.deliveryPhotoUrl }
      : {}),
    ...(extra?.driverFirstName ? { driverFirstName: extra.driverFirstName } : {}),
    ...(extra?.driverStatusMessage
      ? { driverStatusMessage: extra.driverStatusMessage }
      : {}),
    ...(extra?.pickupLocation ? { pickupLocation: extra.pickupLocation } : {}),
    ...(extra?.trackingToken ? { trackingToken: extra.trackingToken } : {}),
    createdAt:
      order.createdAt instanceof Date
        ? order.createdAt.toISOString()
        : order.createdAt,
    updatedAt:
      order.updatedAt instanceof Date
        ? order.updatedAt.toISOString()
        : order.updatedAt,
    items: order.items.map((item) => ({
      menuItemId: item.menuItemId,
      name: item.name,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      variation: item.variation ?? undefined,
      addons: item.addons,
      spiceLevel: (item.spiceLevel as Order["items"][number]["spiceLevel"]) ?? undefined,
    })),
  };
}
