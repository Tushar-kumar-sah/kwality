import { NextRequest, NextResponse } from "next/server";
import { prisma, getFullDatabaseState } from "@kwality/shared/prisma";

export async function POST(req: NextRequest) {
  const body = await req.json();

  switch (body.action) {
    case "UPDATE_ORDER_STATUS": {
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
      await prisma.cateringEnquiry.update({
        where: { id: body.enquiryId },
        data: { status: body.status },
      });
      break;
    }
    case "TOGGLE_COUPON": {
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
  return NextResponse.json(db);
}
