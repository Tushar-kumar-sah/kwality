import type { Order } from "@kwality/shared";

interface DbOrderWithItems {
  id: string;
  orderNumber: string;
  branchId: string;
  orderType: string;
  scheduledTime: string;
  status: string;
  paymentStatus: string;
  subtotal: number;
  tax: number;
  deliveryFee: number;
  discount: number;
  total: number;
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

export function sanitizePublicOrder(order: DbOrderWithItems): Partial<Order> & {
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
  total: number;
} {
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
    total: order.total,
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
