import { NextRequest, NextResponse } from "next/server";
import { readDatabase, writeDatabase } from "@kwality/shared/store";
import type { CateringEnquiry } from "@kwality/shared";

export async function POST(req: NextRequest) {
  const body = await req.json();
  const db = readDatabase();

  const enquiry: CateringEnquiry = {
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
    createdAt: new Date().toISOString(),
  };

  db.cateringEnquiries.unshift(enquiry);
  writeDatabase(db);

  return NextResponse.json({ enquiry }, { status: 201 });
}
