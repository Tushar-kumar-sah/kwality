import { PrismaClient } from "@prisma/client";
import type {
  KwalityDatabase,
  BranchId,
  OrderType,
  OrderStatus,
  SpiceLevel,
  StaffRole,
  ItemVariation,
  ItemAddon,
} from "./types";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
}

export async function getFullDatabaseState(): Promise<KwalityDatabase> {
  const [
    branches,
    menuItems,
    orders,
    drivers,
    customers,
    coupons,
    cateringEnquiries,
    staff,
    refunds,
    auditLogs,
  ] = await Promise.all([
    prisma.branch.findMany(),
    prisma.menuItem.findMany(),
    prisma.order.findMany({
      include: { items: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.driver.findMany(),
    prisma.customer.findMany(),
    prisma.coupon.findMany(),
    prisma.cateringEnquiry.findMany({ orderBy: { createdAt: "desc" } }),
    prisma.staffMember.findMany(),
    prisma.refund.findMany({
      include: { order: { select: { orderNumber: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.adminAuditLog.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
  ]);

  return {
    branches: branches.map((b) => ({
      ...b,
      id: b.id as BranchId,
    })),
    menuItems: menuItems.map((m) => ({
      ...m,
      section: m.section as "indian" | "ice-cream",
      variations: (m.variations as ItemVariation[] | null) ?? undefined,
      addons: (m.addons as ItemAddon[] | null) ?? undefined,
      availableBranches: m.availableBranches as BranchId[],
    })),
    orders: orders.map((o) => ({
      ...o,
      branchId: o.branchId as BranchId,
      orderType: o.orderType as OrderType,
      deliveryAddress: o.deliveryAddress ?? undefined,
      deliveryLat: o.deliveryLat ?? undefined,
      deliveryLng: o.deliveryLng ?? undefined,
      deliveryInstructions: o.deliveryInstructions ?? undefined,
      couponCode: o.couponCode ?? undefined,
      paymentStatus: o.paymentStatus as "PAID" | "PENDING" | "FAILED" | "REFUNDED",
      status: o.status as OrderStatus,
      driverId: o.driverId ?? undefined,
      driverName: o.driverName ?? undefined,
      notes: o.notes ?? undefined,
      pickedUpAt: o.pickedUpAt ? o.pickedUpAt.toISOString() : undefined,
      deliveredAt: o.deliveredAt ? o.deliveredAt.toISOString() : undefined,
      deliveryPhotoUrl: o.deliveryPhotoUrl ?? undefined,
      createdAt: o.createdAt.toISOString(),
      updatedAt: o.updatedAt.toISOString(),
      items: o.items.map((it) => ({
        menuItemId: it.menuItemId,
        name: it.name,
        quantity: it.quantity,
        unitPrice: it.unitPrice,
        variation: it.variation ?? undefined,
        addons: it.addons,
        spiceLevel: (it.spiceLevel as SpiceLevel | null) ?? undefined,
        specialInstructions: it.specialInstructions ?? undefined,
      })),
    })),
    drivers: drivers.map((d) => ({
      ...d,
      status: d.status as "AVAILABLE" | "BUSY" | "OFFLINE",
      activeOrderId: d.activeOrderId ?? undefined,
      branchId: d.branchId as BranchId,
      currentLat: d.currentLat ?? undefined,
      currentLng: d.currentLng ?? undefined,
      lastLocationAt: d.lastLocationAt ? d.lastLocationAt.toISOString() : undefined,
    })),
    customers,
    coupons: coupons.map((c) => ({
      ...c,
      discountType: c.discountType as "PERCENT" | "FIXED",
      branchId: c.branchId as BranchId | "ALL",
    })),
    cateringEnquiries: cateringEnquiries.map((c) => ({
      ...c,
      eventType: c.eventType as
        | "Wedding"
        | "Birthday"
        | "Corporate Event"
        | "Family Gathering"
        | "Other",
      branchId: c.branchId as BranchId,
      status: c.status as
        | "NEW"
        | "CONTACTED"
        | "QUOTED"
        | "CONFIRMED"
        | "ARCHIVED",
      createdAt: c.createdAt.toISOString(),
    })),
    staff: staff.map((s) => ({
      ...s,
      role: s.role as StaffRole,
      branchAccess: s.branchAccess as BranchId | "ALL",
    })),
    refunds: refunds.map((r) => ({
      id: r.id,
      orderId: r.orderId,
      orderNumber: r.order?.orderNumber,
      stripeRefundId: r.stripeRefundId ?? undefined,
      amount: r.amount,
      reason: r.reason,
      note: r.note ?? undefined,
      issuedBy: r.issuedBy,
      createdAt: r.createdAt.toISOString(),
    })),
    auditLogs: auditLogs.map((a) => ({
      id: a.id,
      action: a.action,
      targetType: a.targetType,
      targetId: a.targetId,
      actor: a.actor,
      details: a.details,
      createdAt: a.createdAt.toISOString(),
    })),
  };
}
