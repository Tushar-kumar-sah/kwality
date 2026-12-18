import { NextRequest, NextResponse } from "next/server";
import { autocompleteAddresses } from "@/lib/geo";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const input = req.nextUrl.searchParams.get("input") || "";
  if (input.trim().length < 3) {
    return NextResponse.json({ suggestions: [] });
  }
  const suggestions = await autocompleteAddresses(input);
  return NextResponse.json(
    { suggestions },
    { headers: { "Cache-Control": "private, max-age=30" } }
  );
}
