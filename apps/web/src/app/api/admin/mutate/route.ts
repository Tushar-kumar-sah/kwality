import { NextRequest, NextResponse } from "next/server";
import { prisma, getFullDatabaseState } from "@kwality/shared/prisma";
import { requireAdminRequest, verifySameOrigin } from "@/lib/adminServerAuth";

export const dynamic = "force-dynamic";

const ALLOWED_ORDER_STATUSES = new Set([
  "PAID",
  "ACCEPTED",
  "PREPARING",
  "READY",
  "DRIVER_ASSIGNED",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "COMPLETED",
  "CANCELLED",
  "REFUNDED",
]);

const ALLOWED_CATERING_STATUSES = new Set([
  "NEW",
  "CONTACTED",
  "QUOTED",
  "CONFIRMED",
  "ARCHIVED",
]);

const ALLOWED_BRANCHES = new Set(["california-ave", "panama-ln"]);

export async function POST(req: NextRequest) {
  if (!verifySameOrigin(req)) {
    return NextResponse.json(
      { error: "Forbidden: Cross-origin request denied." },
      { status: 403, headers: { "Cache-Control": "no-store" } }
    );
  }

  const session = await requireAdminRequest(req);
  if (!session) {
    return NextResponse.json(
      { error: "Unauthorized: Admin authentication required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const body = await req.json();

  switch (body.action) {
    case "UPDATE_ORDER_STATUS": {
      if (
        typeof body.orderId !== "string" ||
        !ALLOWED_ORDER_STATUSES.has(String(body.status))
      ) {
        return NextResponse.json(
          { error: "Invalid orderId or status." },
          { status: 400 }
        );
      }
      await prisma.order.update({
        where: { id: body.orderId },
        data: {
          status: body.status,
          ...(body.status === "REFUNDED" ? { paymentStatus: "REFUNDED" } : {}),
        },
      });
      break;
    }
    case "ASSIGN_DRIVER": {
      if (
        typeof body.orderId !== "string" ||
        typeof body.driverId !== "string"
      ) {
        return NextResponse.json(
          { error: "Invalid orderId or driverId." },
          { status: 400 }
        );
      }
      const [order, driver] = await Promise.all([
        prisma.order.findUnique({ where: { id: body.orderId } }),
        prisma.driver.findUnique({ where: { id: body.driverId } }),
      ]);
      if (order && driver) {
        const nextStatus = ["READY", "PREPARING", "ACCEPTED"].includes(
          order.status
        )
          ? "DRIVER_ASSIGNED"
          : order.status;
        await prisma.$transaction([
          prisma.order.update({
            where: { id: order.id },
            data: {
              driverId: driver.id,
              driverName: driver.name,
              status: nextStatus,
            },
          }),
          prisma.driver.update({
            where: { id: driver.id },
            data: { status: "BUSY", activeOrderId: order.id },
          }),
        ]);
      }
      break;
    }
    case "TOGGLE_BRANCH_PAUSE": {
      if (!ALLOWED_BRANCHES.has(String(body.branchId))) {
        return NextResponse.json({ error: "Invalid branchId." }, { status: 400 });
      }
      const branch = await prisma.branch.findUnique({
        where: { id: body.branchId },
      });
      if (branch) {
        await prisma.branch.update({
          where: { id: branch.id },
          data: { isOrderingPaused: !branch.isOrderingPaused },
        });
      }
      break;
    }
    case "TOGGLE_MENU_BRANCH": {
      if (
        typeof body.itemId !== "string" ||
        !ALLOWED_BRANCHES.has(String(body.branchId))
      ) {
        return NextResponse.json(
          { error: "Invalid itemId or branchId." },
          { status: 400 }
        );
      }
      const item = await prisma.menuItem.findUnique({
        where: { id: body.itemId },
      });
      if (item) {
        const hasBranch = item.availableBranches.includes(body.branchId);
        const nextBranches = hasBranch
          ? item.availableBranches.filter((b) => b !== body.branchId)
          : [...item.availableBranches, body.branchId];
        await prisma.menuItem.update({
          where: { id: item.id },
          data: { availableBranches: nextBranches },
        });
      }
      break;
    }
    case "UPDATE_CATERING_STATUS": {
      if (
        typeof body.enquiryId !== "string" ||
        !ALLOWED_CATERING_STATUSES.has(String(body.status))
      ) {
        return NextResponse.json(
          { error: "Invalid enquiryId or status." },
          { status: 400 }
        );
      }
      await prisma.cateringEnquiry.update({
        where: { id: body.enquiryId },
        data: { status: body.status },
      });
      break;
    }
    case "TOGGLE_COUPON": {
      if (typeof body.couponId !== "string") {
        return NextResponse.json({ error: "Invalid couponId." }, { status: 400 });
      }
      const cpn = await prisma.coupon.findUnique({
        where: { id: body.couponId },
      });
      if (cpn) {
        await prisma.coupon.update({
          where: { id: cpn.id },
          data: { active: !cpn.active },
        });
      }
      break;
    }
    case "TOGGLE_DRIVER_VERIFY": {
      if (typeof body.driverId !== "string") {
        return NextResponse.json({ error: "Invalid driverId." }, { status: 400 });
      }
      const drv = await prisma.driver.findUnique({
        where: { id: body.driverId },
      });
      if (drv) {
        await prisma.driver.update({
          where: { id: drv.id },
          data: { verified: !drv.verified },
        });
      }
      break;
    }
    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  const db = await getFullDatabaseState();
  return NextResponse.json(db, {
    headers: { "Cache-Control": "private, no-store, max-age=0" },
  });
}
