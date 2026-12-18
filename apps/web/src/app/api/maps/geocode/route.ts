import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@kwality/shared/prisma";
import { geocodeAddress, geocodePlaceId, haversineMiles } from "@/lib/geo";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const placeId = req.nextUrl.searchParams.get("placeId");
  const address = req.nextUrl.searchParams.get("address");

  const geo = placeId
    ? await geocodePlaceId(placeId)
    : address
    ? await geocodeAddress(address)
    : null;

  if (!geo) {
    return NextResponse.json(
      { error: "Unable to resolve coordinates for that address." },
      { status: 404 }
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

  return NextResponse.json({
    ...geo,
    branches: branchDistances,
    recommendedBranchId: recommended?.branchId ?? null,
    anyWithinRadius: branchDistances.some((b) => b.withinRadius),
  });
}
