import { NextRequest, NextResponse } from "next/server";
import { readDatabase, writeDatabase } from "@kwality/shared/store";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = readDatabase();

  switch (body.action) {
    case "UPDATE_ORDER_STATUS": {
      const order = db.orders.find((o) => o.id === body.orderId);
      if (order) {
        order.status = body.status;
        if (body.status === "REFUNDED") {
          order.paymentStatus = "REFUNDED";
        }
        order.updatedAt = new Date().toISOString();
      }
      break;
    }
    case "ASSIGN_DRIVER": {
      const order = db.orders.find((o) => o.id === body.orderId);
      const driver = db.drivers.find((d) => d.id === body.driverId);
      if (order && driver) {
        order.driverId = driver.id;
        order.driverName = driver.name;
        if (order.status === "READY" || order.status === "PREPARING" || order.status === "ACCEPTED") {
          order.status = "DRIVER_ASSIGNED";
        }
        order.updatedAt = new Date().toISOString();
        driver.status = "BUSY";
        driver.activeOrderId = order.id;
      }
      break;
    }
    case "TOGGLE_BRANCH_PAUSE": {
      const branch = db.branches.find((b) => b.id === body.branchId);
      if (branch) {
        branch.isOrderingPaused = !branch.isOrderingPaused;
      }
      break;
    }
    case "TOGGLE_MENU_BRANCH": {
      const item = db.menuItems.find((m) => m.id === body.itemId);
      if (item) {
        if (item.availableBranches.includes(body.branchId)) {
          item.availableBranches = item.availableBranches.filter(
            (b) => b !== body.branchId
          );
        } else {
          item.availableBranches.push(body.branchId);
        }
      }
      break;
    }
    case "UPDATE_CATERING_STATUS": {
      const enq = db.cateringEnquiries.find((c) => c.id === body.enquiryId);
      if (enq) {
        enq.status = body.status;
      }
      break;
    }
    case "TOGGLE_COUPON": {
      const cpn = db.coupons.find((c) => c.id === body.couponId);
      if (cpn) {
        cpn.active = !cpn.active;
      }
      break;
    }
    case "TOGGLE_DRIVER_VERIFY": {
      const drv = db.drivers.find((d) => d.id === body.driverId);
      if (drv) {
        drv.verified = !drv.verified;
      }
      break;
    }
    default:
      return NextResponse.json({ error: "Unknown action" }, { status: 400 });
  }

  writeDatabase(db);
  return NextResponse.json(db);
}
