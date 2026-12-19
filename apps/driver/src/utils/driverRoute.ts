export interface RouteCoordinate {
  latitude: number;
  longitude: number;
}

export interface NavigationStep {
  index: number;
  instruction: string;
  streetName: string;
  maneuverType: string;
  modifier: string;
  distanceMeters: number;
  durationSeconds: number;
  location: RouteCoordinate;
  geometry: RouteCoordinate[];
}

export interface DrivingRouteResult {
  coordinates: RouteCoordinate[];
  steps: NavigationStep[];
  distanceMiles: number;
  distanceMeters: number;
  durationMinutes: number;
  durationSeconds: number;
  source: "OSRM" | "DIRECT";
}

export interface NavigationProgress {
  activeStepIndex: number;
  activeStep: NavigationStep;
  nextStep: NavigationStep | null;
  distanceToStepMeters: number;
  remainingDistanceMeters: number;
  remainingMinutes: number;
  completedCoordinates: RouteCoordinate[];
  remainingCoordinates: RouteCoordinate[];
  arrived: boolean;
}

const METERS_PER_MILE = 1609.344;
const FEET_PER_METER = 3.28084;

export function haversineMeters(a: RouteCoordinate, b: RouteCoordinate): number {
  const R = 6_371_000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(b.latitude - a.latitude);
  const dLng = toRad(b.longitude - a.longitude);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.latitude)) *
      Math.cos(toRad(b.latitude)) *
      Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

export function haversineMiles(a: RouteCoordinate, b: RouteCoordinate): number {
  return haversineMeters(a, b) / METERS_PER_MILE;
}

/**
 * Computes compass heading (0-359 degrees) from point A to point B.
 */
export function computeBearingDegrees(
  from: RouteCoordinate,
  to: RouteCoordinate
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const toDeg = (rad: number) => (rad * 180) / Math.PI;
  const lat1 = toRad(from.latitude);
  const lat2 = toRad(to.latitude);
  const dLng = toRad(to.longitude - from.longitude);
  const y = Math.sin(dLng) * Math.cos(lat2);
  const x =
    Math.cos(lat1) * Math.sin(lat2) -
    Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
  return (toDeg(Math.atan2(y, x)) + 360) % 360;
}

/**
 * Formats turn distance for US drivers (feet under 1000 ft, miles above).
 */
export function formatTurnDistance(meters: number): string {
  const safe = Math.max(0, meters);
  const feet = safe * FEET_PER_METER;
  if (feet < 150) return `${Math.max(10, Math.round(feet / 10) * 10)} ft`;
  if (feet < 1000) return `${Math.round(feet / 50) * 50} ft`;
  const miles = safe / METERS_PER_MILE;
  return `${miles.toFixed(miles < 10 ? 1 : 0)} mi`;
}

export function getStepIconName(
  maneuverType: string,
  modifier: string
):
  | "arrow-up"
  | "arrow-back"
  | "arrow-forward"
  | "return-up-back"
  | "return-up-forward"
  | "flag"
  | "navigate" {
  if (maneuverType === "arrive") return "flag";
  if (maneuverType === "depart") return "navigate";
  if (modifier.includes("uturn")) return "return-up-back";
  if (modifier.includes("sharp left") || modifier === "left") return "arrow-back";
  if (modifier.includes("slight left")) return "arrow-back";
  if (modifier.includes("sharp right") || modifier === "right") return "arrow-forward";
  if (modifier.includes("slight right")) return "return-up-forward";
  return "arrow-up";
}

function buildHumanInstruction(
  type: string,
  modifier: string,
  name: string,
  ref?: string
): string {
  const road = name || ref || "";
  const onRoad = road ? ` onto ${road}` : "";

  if (type === "depart") {
    const dir = modifier ? ` ${modifier}` : "";
    return road ? `Head${dir} on ${road}` : "Start driving toward destination";
  }
  if (type === "arrive") {
    return modifier
      ? `Arrive — destination on your ${modifier}`
      : "Arrive at destination";
  }
  if (type === "roundabout" || type === "rotary") {
    return `Enter roundabout and continue${onRoad}`;
  }
  if (type === "merge") {
    return `Merge ${modifier || "ahead"}${onRoad}`;
  }
  if (type === "on ramp" || type === "off ramp") {
    return `Take ${type}${onRoad}`;
  }
  if (type === "fork") {
    return `Keep ${modifier || "straight"}${onRoad}`;
  }
  if (modifier === "uturn") {
    return `Make a U-turn${onRoad}`;
  }
  if (modifier === "sharp left" || modifier === "sharp right") {
    return `Sharp ${modifier.replace("sharp ", "")}${onRoad}`;
  }
  if (modifier === "slight left" || modifier === "slight right") {
    return `Keep ${modifier.replace("slight ", "")}${onRoad}`;
  }
  if (modifier === "left" || modifier === "right") {
    return `Turn ${modifier}${onRoad}`;
  }
  return road ? `Continue on ${road}` : "Continue straight";
}

interface OsrmRawStep {
  distance: number;
  duration: number;
  name?: string;
  ref?: string;
  maneuver?: {
    type?: string;
    modifier?: string;
    location?: [number, number];
  };
  geometry?: {
    coordinates?: Array<[number, number]>;
  };
}

/**
 * Fetches full road route + turn-by-turn navigation steps from OSRM (OpenStreetMap).
 * Falls back gracefully to a direct line with clear guidance if OSRM is unreachable.
 */
export async function fetchDrivingRoute(
  from: RouteCoordinate,
  to: RouteCoordinate,
  destinationLabel = "destination"
): Promise<DrivingRouteResult> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 4500);

  try {
    const url = `https://router.project-osrm.org/route/v1/driving/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson&steps=true`;
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) throw new Error(`OSRM HTTP ${res.status}`);

    const data = (await res.json()) as {
      routes?: Array<{
        distance: number;
        duration: number;
        geometry?: { coordinates?: Array<[number, number]> };
        legs?: Array<{ steps?: OsrmRawStep[] }>;
      }>;
    };

    const route = data.routes?.[0];
    const coords = route?.geometry?.coordinates;
    if (!route || !coords || coords.length < 2) {
      throw new Error("Empty route geometry");
    }

    const fullCoords: RouteCoordinate[] = coords.map(([lng, lat]) => ({
      latitude: lat,
      longitude: lng,
    }));

    const rawSteps = route.legs?.[0]?.steps ?? [];
    const steps: NavigationStep[] = rawSteps.map((s, idx) => {
      const mType = s.maneuver?.type || "continue";
      const modifier = s.maneuver?.modifier || "";
      const locTuple = s.maneuver?.location;
      const location: RouteCoordinate = locTuple
        ? { latitude: locTuple[1], longitude: locTuple[0] }
        : fullCoords[Math.min(idx, fullCoords.length - 1)];

      const stepGeom = (s.geometry?.coordinates ?? []).map(([lng, lat]) => ({
        latitude: lat,
        longitude: lng,
      }));

      return {
        index: idx,
        instruction:
          mType === "arrive"
            ? `Arrive at ${destinationLabel}`
            : buildHumanInstruction(mType, modifier, s.name || "", s.ref),
        streetName: s.name || s.ref || "",
        maneuverType: mType,
        modifier,
        distanceMeters: Math.round(s.distance || 0),
        durationSeconds: Math.round(s.duration || 0),
        location,
        geometry: stepGeom.length >= 2 ? stepGeom : [location],
      };
    });

    const distanceMeters = Math.round(route.distance);
    const durationSeconds = Math.round(route.duration);

    return {
      coordinates: fullCoords,
      steps:
        steps.length > 0
          ? steps
          : [
              {
                index: 0,
                instruction: `Follow highlighted route to ${destinationLabel}`,
                streetName: "",
                maneuverType: "depart",
                modifier: "",
                distanceMeters,
                durationSeconds,
                location: from,
                geometry: fullCoords,
              },
            ],
      distanceMeters,
      distanceMiles: Math.round((distanceMeters / METERS_PER_MILE) * 10) / 10,
      durationSeconds,
      durationMinutes: Math.max(1, Math.round(durationSeconds / 60)),
      source: "OSRM",
    };
  } catch {
    const distanceMeters = Math.round(haversineMeters(from, to) * 1.25);
    const distanceMiles = Math.round((distanceMeters / METERS_PER_MILE) * 10) / 10;
    const durationMinutes = Math.max(2, Math.round((distanceMiles / 26) * 60));
    const durationSeconds = durationMinutes * 60;

    return {
      coordinates: [from, to],
      steps: [
        {
          index: 0,
          instruction: `Head toward ${destinationLabel}`,
          streetName: "",
          maneuverType: "depart",
          modifier: "",
          distanceMeters,
          durationSeconds,
          location: from,
          geometry: [from, to],
        },
        {
          index: 1,
          instruction: `Arrive at ${destinationLabel}`,
          streetName: "",
          maneuverType: "arrive",
          modifier: "",
          distanceMeters: 0,
          durationSeconds: 0,
          location: to,
          geometry: [to],
        },
      ],
      distanceMeters,
      distanceMiles,
      durationMinutes,
      durationSeconds,
      source: "DIRECT",
    };
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Matches the driver's live GPS coordinate to the active turn step and computes
 * distance to next maneuver, remaining ETA, and split completed/remaining polylines.
 */
export function computeNavigationProgress(
  driverPos: RouteCoordinate,
  route: DrivingRouteResult,
  minStepIndex = 0
): NavigationProgress {
  const coords = route.coordinates;
  let closestIdx = 0;
  let closestDist = Infinity;

  for (let i = 0; i < coords.length; i++) {
    const d = haversineMeters(driverPos, coords[i]);
    if (d < closestDist) {
      closestDist = d;
      closestIdx = i;
    }
  }

  // Remaining route distance summed from closest polyline index forward
  let remainingMeters = 0;
  for (let i = closestIdx; i < coords.length - 1; i++) {
    remainingMeters += haversineMeters(coords[i], coords[i + 1]);
  }
  const finalDest = coords[coords.length - 1] ?? driverPos;
  const straightToDest = haversineMeters(driverPos, finalDest);
  const arrived = straightToDest <= 45;

  // Determine active upcoming maneuver step (advance when within 35m of a step's point)
  let stepIdx = Math.min(minStepIndex, Math.max(0, route.steps.length - 1));
  while (stepIdx < route.steps.length - 1) {
    const step = route.steps[stepIdx];
    const nextStep = route.steps[stepIdx + 1];
    const dToNextManeuver = haversineMeters(driverPos, nextStep.location);
    if (
      dToNextManeuver <= 35 ||
      (step.maneuverType === "depart" &&
        haversineMeters(driverPos, step.location) > 45 &&
        dToNextManeuver < step.distanceMeters + 40)
    ) {
      stepIdx += 1;
    } else {
      break;
    }
  }

  const activeStep = route.steps[stepIdx];
  const nextStep =
    stepIdx + 1 < route.steps.length ? route.steps[stepIdx + 1] : null;

  const distanceToStepMeters = nextStep
    ? haversineMeters(driverPos, nextStep.location)
    : straightToDest;

  // Scale ETA proportionally from total route speed
  const avgSpeedMps =
    route.durationSeconds > 0
      ? Math.max(4, route.distanceMeters / route.durationSeconds)
      : 11;
  const remainingMinutes = arrived
    ? 0
    : Math.max(1, Math.round(remainingMeters / avgSpeedMps / 60));

  return {
    activeStepIndex: stepIdx,
    activeStep,
    nextStep,
    distanceToStepMeters: Math.round(distanceToStepMeters),
    remainingDistanceMeters: Math.round(remainingMeters),
    remainingMinutes,
    completedCoordinates: coords.slice(0, Math.max(2, closestIdx + 1)),
    remainingCoordinates: [driverPos, ...coords.slice(closestIdx + 1)],
    arrived,
  };
}
