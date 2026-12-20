export interface GeoPoint {
  lat: number;
  lng: number;
}

export interface GeocodedAddress {
  formattedAddress: string;
  lat: number;
  lng: number;
  placeId?: string;
}

export const BAKERSFIELD_CENTER: GeoPoint = {
  lat: 35.3733,
  lng: -119.0187,
};

export function haversineMiles(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 3958.7613; // Earth radius in miles
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(2));
}

export function getGoogleMapsServerKey(): string {
  return (
    process.env.GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    process.env.EXPO_PUBLIC_GOOGLE_MAPS_API_KEY?.trim() ||
    ""
  );
}

export async function geocodeAddress(
  address: string
): Promise<GeocodedAddress | null> {
  const key = getGoogleMapsServerKey();
  const clean = address.trim();
  if (!key || !clean) return null;

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(
      clean
    )}&components=country:US&key=${encodeURIComponent(key)}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status?: string;
      results?: Array<{
        formatted_address?: string;
        place_id?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
      }>;
    };
    const first = data.results?.[0];
    const lat = first?.geometry?.location?.lat;
    const lng = first?.geometry?.location?.lng;
    if (
      data.status !== "OK" ||
      !first ||
      typeof lat !== "number" ||
      typeof lng !== "number"
    ) {
      return null;
    }
    return {
      formattedAddress: first.formatted_address || clean,
      lat,
      lng,
      placeId: first.place_id,
    };
  } catch (err) {
    console.error("geocodeAddress error:", err);
    return null;
  }
}

export async function geocodePlaceId(
  placeId: string
): Promise<GeocodedAddress | null> {
  const key = getGoogleMapsServerKey();
  const clean = placeId.trim();
  if (!key || !clean) return null;

  try {
    const url = `https://maps.googleapis.com/maps/api/geocode/json?place_id=${encodeURIComponent(
      clean
    )}&key=${encodeURIComponent(key)}`;
    const res = await fetch(url, { cache: "no-store" });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      status?: string;
      results?: Array<{
        formatted_address?: string;
        place_id?: string;
        geometry?: { location?: { lat?: number; lng?: number } };
      }>;
    };
    const first = data.results?.[0];
    const lat = first?.geometry?.location?.lat;
    const lng = first?.geometry?.location?.lng;
    if (
      data.status !== "OK" ||
      !first ||
      typeof lat !== "number" ||
      typeof lng !== "number"
    ) {
      return null;
    }
    return {
      formattedAddress: first.formatted_address || clean,
      lat,
      lng,
      placeId: first.place_id,
    };
  } catch (err) {
    console.error("geocodePlaceId error:", err);
    return null;
  }
}

export async function reverseGeocode(
  lat: number,
  lng: number
): Promise<GeocodedAddress | null> {
  if (
    !Number.isFinite(lat) ||
    !Number.isFinite(lng) ||
    lat < -90 ||
    lat > 90 ||
    lng < -180 ||
    lng > 180
  ) {
    return null;
  }

  const key = getGoogleMapsServerKey();
  if (key) {
    try {
      const url = `https://maps.googleapis.com/maps/api/geocode/json?latlng=${encodeURIComponent(
        `${lat},${lng}`
      )}&key=${encodeURIComponent(key)}`;
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as {
          status?: string;
          results?: Array<{
            formatted_address?: string;
            place_id?: string;
            geometry?: { location?: { lat?: number; lng?: number } };
          }>;
        };
        const first = data.results?.[0];
        if (data.status === "OK" && first?.formatted_address) {
          return {
            formattedAddress: first.formatted_address,
            lat,
            lng,
            placeId: first.place_id,
          };
        }
      }
    } catch (err) {
      console.error("reverseGeocode google error:", err);
    }
  }

  // Fallback to OpenStreetMap Nominatim when Google key is absent or unavailable
  try {
    const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      String(lat)
    )}&lon=${encodeURIComponent(String(lng))}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "KwalityBakersfield/1.0" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { display_name?: string };
    if (!data.display_name) return null;
    return {
      formattedAddress: data.display_name,
      lat,
      lng,
    };
  } catch (err) {
    console.error("reverseGeocode nominatim error:", err);
    return null;
  }
}

export async function autocompleteAddresses(input: string): Promise<
  Array<{ placeId: string; text: string }>
> {
  const key = getGoogleMapsServerKey();
  const clean = input.trim();
  if (!key || clean.length < 3) return [];

  try {
    const res = await fetch(
      "https://places.googleapis.com/v1/places:autocomplete",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-Goog-Api-Key": key,
        },
        body: JSON.stringify({
          input: clean,
          includedRegionCodes: ["us"],
          locationBias: {
            circle: {
              center: {
                latitude: BAKERSFIELD_CENTER.lat,
                longitude: BAKERSFIELD_CENTER.lng,
              },
              radius: 40000,
            },
          },
        }),
        cache: "no-store",
      }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      suggestions?: Array<{
        placePrediction?: {
          placeId?: string;
          text?: { text?: string };
        };
      }>;
    };
    return (data.suggestions ?? [])
      .map((s) => ({
        placeId: s.placePrediction?.placeId || "",
        text: s.placePrediction?.text?.text || "",
      }))
      .filter((item) => item.placeId && item.text)
      .slice(0, 6);
  } catch (err) {
    console.error("autocompleteAddresses error:", err);
    return [];
  }
}
