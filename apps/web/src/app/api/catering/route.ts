import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { notifyOwners } from "@/lib/pushNotifications";
import { broadcastKwalityEvents, KWALITY_TOPICS } from "@/lib/realtimeBroadcast";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function POST(req: NextRequest) {
  const body = await req.json();

  const enquiry = await prisma.cateringEnquiry.create({
    data: {
      id: `cat-${Date.now()}`,
      customerName: body.customerName || "Anonymous",
      email: body.email || "",
      phone: body.phone || "",
      eventType: body.eventType || "Family Gathering",
      eventDate: body.eventDate || "",
      guestCount: Math.max(10, Number(body.guestCount) || 25),
      branchId: body.branchId === "panama-ln" ? "panama-ln" : "california-ave",
      notes: body.notes || "",
      status: "NEW",
    },
  });

  await Promise.all([
    notifyOwners(
      `New Catering Lead (${enquiry.guestCount} guests)`,
      `${enquiry.customerName} — ${enquiry.eventType}`,
      { type: "CATERING_NEW", enquiryId: enquiry.id }
    ),
    broadcastKwalityEvents([
      {
        topic: KWALITY_TOPICS.owner,
        payload: { type: "CATERING_NEW", branchId: enquiry.branchId },
      },
    ]),
  ]);

  return NextResponse.json(
    { enquiry },
    { status: 201, headers: CORS_HEADERS }
  );
}
