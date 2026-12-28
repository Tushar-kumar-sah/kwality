import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import {
  geocodeAddress,
  geocodePlaceId,
  haversineMiles,
  reverseGeocode,
} from "@/lib/geo";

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
  const placeId = req.nextUrl.searchParams.get("placeId");
  const address = req.nextUrl.searchParams.get("address");
  const latParam = req.nextUrl.searchParams.get("lat");
  const lngParam = req.nextUrl.searchParams.get("lng");

  const hasCoords = latParam !== null && lngParam !== null;
  const latNum = hasCoords ? Number(latParam) : NaN;
  const lngNum = hasCoords ? Number(lngParam) : NaN;

  const geo = placeId
    ? await geocodePlaceId(placeId)
    : address
    ? await geocodeAddress(address)
    : hasCoords && Number.isFinite(latNum) && Number.isFinite(lngNum)
    ? await reverseGeocode(latNum, lngNum)
    : null;

  if (!geo) {
    return NextResponse.json(
      { error: "Unable to resolve coordinates for that address." },
      { status: 404, headers: CORS_HEADERS }
    );
  }

  const branches = await prisma.branch.findMany({ orderBy: { id: "asc" } });
  const branchDistances = branches
    .map((b) => {
      const distanceMiles = haversineMiles(geo.lat, geo.lng, b.lat, b.lng);
      return {
        branchId: b.id,
        shortName: b.shortName,
        distanceMiles,
        deliveryRadiusMiles: b.deliveryRadiusMiles,
        withinRadius: distanceMiles <= b.deliveryRadiusMiles,
        isOrderingPaused: b.isOrderingPaused,
      };
    })
    .sort((a, b) => a.distanceMiles - b.distanceMiles);

  const recommended =
    branchDistances.find((b) => !b.isOrderingPaused && b.withinRadius) ??
    branchDistances[0];

  return NextResponse.json(
    {
      ...geo,
      branches: branchDistances,
      recommendedBranchId: recommended?.branchId ?? null,
      anyWithinRadius: branchDistances.some((b) => b.withinRadius),
    },
    { headers: CORS_HEADERS }
  );
}
