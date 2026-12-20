import { NextRequest, NextResponse } from "next/server";
import { notifyOwners } from "@/lib/pushNotifications";
import { broadcastKwalityEvents, KWALITY_TOPICS } from "@/lib/realtimeBroadcast";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      type?: "CONTACT" | "TABLE_REQUEST";
      name?: string;
      email?: string;
      phone?: string;
      branchId?: string;
      message?: string;
      guests?: number;
      date?: string;
      time?: string;
    };

    const name = String(body.name || "").trim();
    const phone = String(body.phone || "").trim();
    const email = String(body.email || "").trim();
    const message = String(body.message || "").trim();
    const branchId = body.branchId === "panama-ln" ? "panama-ln" : "california-ave";
    const branchName = branchId === "panama-ln" ? "Panama Lane" : "California Avenue";

    if (!name) {
      return NextResponse.json({ error: "Please enter your name." }, { status: 400 });
    }

    if (body.type === "TABLE_REQUEST") {
      if (!phone || !body.date || !body.time) {
        return NextResponse.json(
          { error: "Please provide your phone number, preferred date, and time." },
          { status: 400 }
        );
      }
      const guests = Math.min(40, Math.max(1, Number(body.guests) || 2));
      await Promise.all([
        notifyOwners(
          `Table Request (${guests} guests) — ${branchName}`,
          `${name} (${phone}) for ${body.date} at ${body.time}`,
          { type: "TABLE_REQUEST", branchId }
        ),
        broadcastKwalityEvents([
          {
            topic: KWALITY_TOPICS.owner,
            payload: { type: "TABLE_REQUEST", branchId },
          },
        ]),
      ]);
      return NextResponse.json({
        ok: true,
        summary: `We sent your table request for ${guests} at ${branchName} (${body.date} at ${body.time}). Staff will confirm by phone.`,
      });
    }

    if (!email || !message) {
      return NextResponse.json(
        { error: "Please provide your email and message." },
        { status: 400 }
      );
    }

    await Promise.all([
      notifyOwners(
        `New Contact Message — ${name}`,
        `${email}${phone ? ` • ${phone}` : ""}: ${message.slice(0, 140)}`,
        { type: "CONTACT_MESSAGE" }
      ),
      broadcastKwalityEvents([
        {
          topic: KWALITY_TOPICS.owner,
          payload: { type: "CONTACT_MESSAGE" },
        },
      ]),
    ]);

    return NextResponse.json({
      ok: true,
      summary: "Thank you for reaching out. Our team has received your message and will reply shortly.",
    });
  } catch (err) {
    console.error("Contact submission error:", err);
    return NextResponse.json(
      { error: "Could not send your message right now. Please call us directly." },
      { status: 500 }
    );
  }
}
