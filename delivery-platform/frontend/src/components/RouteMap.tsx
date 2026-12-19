"use client";

import React, { useEffect, useRef, useState } from "react";
import { OSRM_BASE_URL } from "@/lib/api";
import { THEME } from "@/theme/tokens";

export interface MapMarker {
  lat: number;
  lng: number;
  label: string;
  kind: "rider" | "branch" | "customer";
}

interface RouteMapProps {
  from?: { lat: number; lng: number } | null;
  to?: { lat: number; lng: number } | null;
  geofenceCenter?: { lat: number; lng: number } | null;
  geofenceRadiusM?: number;
  markers?: MapMarker[];
  heightClass?: string;
}

/**
 * Leaflet + OpenStreetMap client-only map with OSRM road route polyline
 * (and dashed haversine fallback if OSRM is unreachable).
 */
export function RouteMap({
  from,
  to,
  geofenceCenter,
  geofenceRadiusM,
  markers = [],
  heightClass = "h-64",
}: RouteMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<import("leaflet").Map | null>(null);
  const layerGroupRef = useRef<import("leaflet").LayerGroup | null>(null);
  const [routeSource, setRouteSource] = useState<"OSRM" | "DIRECT" | null>(null);

  useEffect(() => {
    let active = true;

    async function renderMap() {
      if (!containerRef.current) return;
      const L = (await import("leaflet")).default;
      if (!active || !containerRef.current) return;

      if (!mapRef.current) {
        const defaultCenter: [number, number] = from
          ? [from.lat, from.lng]
          : to
          ? [to.lat, to.lng]
          : markers[0]
          ? [markers[0].lat, markers[0].lng]
          : [35.35, -119.05];

        mapRef.current = L.map(containerRef.current, {
          zoomControl: true,
          attributionControl: true,
        }).setView(defaultCenter, 13);

        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
          attribution: "&copy; OpenStreetMap",
        }).addTo(mapRef.current);

        layerGroupRef.current = L.layerGroup().addTo(mapRef.current);
      }

      const map = mapRef.current;
      const group = layerGroupRef.current!;
      group.clearLayers();

      const boundsPoints: Array<[number, number]> = [];

      // 100m geofence circle around restaurant
      if (geofenceCenter && geofenceRadiusM) {
        L.circle([geofenceCenter.lat, geofenceCenter.lng], {
          radius: geofenceRadiusM,
          color: THEME.semantic.online,
          fillColor: THEME.semantic.online,
          fillOpacity: 0.14,
          weight: 2,
          dashArray: "6 4",
        }).addTo(group);
        boundsPoints.push([geofenceCenter.lat, geofenceCenter.lng]);
      }

      // Draw route polyline via OSRM with straight-line fallback
      if (from && to) {
        boundsPoints.push([from.lat, from.lng], [to.lat, to.lng]);
        let drawn = false;
        try {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 2500);
          const url = `${OSRM_BASE_URL}/route/v1/driving/${from.lng},${from.lat};${to.lng},${to.lat}?overview=full&geometries=geojson`;
          const res = await fetch(url, { signal: controller.signal });
          clearTimeout(timer);
          if (res.ok) {
            const data = (await res.json()) as {
              routes?: Array<{
                geometry?: { coordinates?: Array<[number, number]> };
              }>;
            };
            const coords = data.routes?.[0]?.geometry?.coordinates;
            if (coords && coords.length > 1 && active) {
              const latLngs: Array<[number, number]> = coords.map(([lng, lat]) => [
                lat,
                lng,
              ]);
              L.polyline(latLngs, {
                color: THEME.brand.maroon,
                weight: 5,
                opacity: 0.88,
              }).addTo(group);
              setRouteSource("OSRM");
              drawn = true;
            }
          }
        } catch {
          // Fall back to direct dashed line
        }

        if (!drawn && active) {
          L.polyline(
            [
              [from.lat, from.lng],
              [to.lat, to.lng],
            ],
            {
              color: THEME.brand.saffron,
              weight: 4,
              dashArray: "8 8",
              opacity: 0.9,
            }
          ).addTo(group);
          setRouteSource("DIRECT");
        }
      }

      // Draw custom dot markers
      for (const m of markers) {
        const bg =
          m.kind === "branch"
            ? THEME.brand.maroon
            : m.kind === "customer"
            ? THEME.brand.saffron
            : "#0369A1";
        const tag = m.kind === "branch" ? "K" : m.kind === "customer" ? "C" : "R";

        const icon = L.divIcon({
          className: "kwality-map-pin",
          html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};color:#fff;font-weight:800;font-size:12px;display:flex;align-items:center;justify-content:center;border:2.5px solid #fff;box-shadow:0 3px 10px rgba(0,0,0,0.28);">${tag}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        });

        L.marker([m.lat, m.lng], { icon })
          .bindPopup(`<strong>${m.label}</strong>`)
          .addTo(group);
        boundsPoints.push([m.lat, m.lng]);
      }

      if (boundsPoints.length >= 2) {
        map.fitBounds(L.latLngBounds(boundsPoints), { padding: [36, 36] });
      } else if (boundsPoints.length === 1) {
        map.setView(boundsPoints[0], 15);
      }
    }

    void renderMap();
    return () => {
      active = false;
    };
  }, [
    from?.lat,
    from?.lng,
    to?.lat,
    to?.lng,
    geofenceCenter?.lat,
    geofenceCenter?.lng,
    geofenceRadiusM,
    JSON.stringify(markers), // eslint-disable-line react-hooks/exhaustive-deps
  ]);

  useEffect(() => {
    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div className="relative overflow-hidden rounded-2xl border border-[var(--kw-border)]">
      <div ref={containerRef} className={`${heightClass} w-full`} />
      {routeSource ? (
        <span
          className="absolute right-2.5 top-2.5 z-[400] rounded-full px-2.5 py-0.5 text-[10px] font-bold shadow"
          style={{
            backgroundColor: THEME.brand.surface,
            color: THEME.text.primary,
          }}
        >
          {routeSource === "OSRM" ? "OSRM Live Route" : "Direct ETA Fallback"}
        </span>
      ) : null}
    </div>
  );
}
