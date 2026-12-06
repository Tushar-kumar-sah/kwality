import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";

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

  return NextResponse.json({ enquiry }, { status: 201 });
}
