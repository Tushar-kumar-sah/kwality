import { NextRequest, NextResponse } from "next/server";
import { autocompleteAddresses } from "@/lib/geo";

export const dynamic = "force-dynamic";

const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, OPTIONS",
  "Access-Control-Allow-Headers": "Content-Type",
};

export async function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS_HEADERS });
}

export async function GET(req: NextRequest) {
  const input = req.nextUrl.searchParams.get("input") || "";
  if (input.trim().length < 3) {
    return NextResponse.json({ suggestions: [] }, { headers: CORS_HEADERS });
  }
  const suggestions = await autocompleteAddresses(input);
  return NextResponse.json(
    { suggestions },
    { headers: { ...CORS_HEADERS, "Cache-Control": "private, max-age=30" } }
  );
}
