import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import {
  phonesMatchForTracking,
  verifyOrderTrackingToken,
} from "@/lib/orderTrackingAuth";
import { notifyOwners } from "@/lib/pushNotifications";
import { broadcastKwalityEvents, KWALITY_TOPICS } from "@/lib/realtimeBroadcast";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      orderNumber?: string;
      phone?: string;
      trackingToken?: string;
      issueType?: string;
      message?: string;
    };

    const orderNumber = String(body.orderNumber || "").trim().toUpperCase();
    const issueType = String(body.issueType || "Order Question").trim().slice(0, 80);
    const message = String(body.message || "").trim().slice(0, 800);

    if (!orderNumber || !message) {
      return NextResponse.json(
        { error: "Order number and a short message are required." },
        { status: 400, headers: CORS_HEADERS }
      );
    }

    const order = await prisma.order.findFirst({
      where: { orderNumber: { equals: orderNumber, mode: "insensitive" } },
    });

    if (!order) {
      return NextResponse.json(
        { error: "No matching order was found." },
        { status: 404, headers: CORS_HEADERS }
      );
    }

    const okToken = verifyOrderTrackingToken(
      body.trackingToken,
      order.id,
      order.orderNumber
    );
    const okPhone = phonesMatchForTracking(order.customerPhone, body.phone);
    if (!okToken && !okPhone) {
      return NextResponse.json(
        { error: "Order verification failed. Please use your confirmation link or phone number." },
        { status: 401, headers: CORS_HEADERS }
      );
    }

    await Promise.all([
      notifyOwners(
        `Support Request — Order #${order.orderNumber}`,
        `${issueType}: ${message.slice(0, 140)}`,
        {
          type: "ORDER_SUPPORT",
          orderNumber: order.orderNumber,
          branchId: order.branchId,
        }
      ),
      broadcastKwalityEvents([
        {
          topic: KWALITY_TOPICS.owner,
          payload: {
            type: "ORDER_SUPPORT",
            orderNumber: order.orderNumber,
            branchId: order.branchId,
          },
        },
      ]),
    ]);

    return NextResponse.json(
      {
        ok: true,
        message:
          "Our team has been notified and will follow up using the contact details on your order.",
      },
      { headers: CORS_HEADERS }
    );
  } catch (err) {
    console.error("Order support error:", err);
    return NextResponse.json(
      { error: "Could not send support request right now. Please call the branch directly." },
      { status: 500, headers: CORS_HEADERS }
    );
  }
}
