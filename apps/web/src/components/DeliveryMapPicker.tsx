"use client";

import React, { useEffect, useRef, useState } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import { Crosshair, Loader2, MapPin } from "lucide-react";
import type { Branch, BranchId } from "@kwality/shared";

interface DeliveryMapPickerProps {
  branches: Branch[];
  activeBranchId: BranchId;
  selectedLat: number | null;
  selectedLng: number | null;
  resolvingAddress: boolean;
  onPickCoords: (lat: number, lng: number) => void;
}

const BAKERSFIELD_CENTER: [number, number] = [35.34, -119.06];
const METERS_PER_MILE = 1609.344;

function makeCustomerPinIcon() {
  return L.divIcon({
    className: "kwality-customer-pin",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:32px;height:32px;border-radius:9999px 9999px 9999px 0;transform:rotate(-45deg);background:#A81820;border:3px solid #FFFFFF;box-shadow:0 6px 16px rgba(36,25,24,0.35);">
      <div style="width:10px;height:10px;border-radius:9999px;background:#EAD196;"></div>
    </div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
  });
}

function makeBranchPinIcon(isActive: boolean) {
  const bg = isActive ? "#3D070D" : "#6C5B57";
  return L.divIcon({
    className: "kwality-branch-pin",
    html: `<div style="display:flex;align-items:center;justify-content:center;width:24px;height:24px;border-radius:9999px;background:${bg};border:2px solid #EAD196;color:#FFFFFF;font-weight:800;font-size:11px;box-shadow:0 4px 10px rgba(0,0,0,0.28);">K</div>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}

export function DeliveryMapPicker({
  branches,
  activeBranchId,
  selectedLat,
  selectedLng,
  resolvingAddress,
  onPickCoords,
}: DeliveryMapPickerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const pinRef = useRef<L.Marker | null>(null);
  const zoneLayerRef = useRef<L.LayerGroup | null>(null);
  const onPickCoordsRef = useRef(onPickCoords);
  onPickCoordsRef.current = onPickCoords;

  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  // Initialize Leaflet map once
  useEffect(() => {
    const el = containerRef.current;
    if (!el || mapRef.current) return;

    const initialCenter: [number, number] =
      selectedLat !== null && selectedLng !== null
        ? [selectedLat, selectedLng]
        : BAKERSFIELD_CENTER;

    const map = L.map(el, {
      center: initialCenter,
      zoom: selectedLat !== null ? 15 : 12,
      scrollWheelZoom: false,
      zoomControl: true,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19,
    }).addTo(map);

    const zoneGroup = L.layerGroup().addTo(map);
    zoneLayerRef.current = zoneGroup;

    map.on("click", (e: L.LeafletMouseEvent) => {
      const nextLat = Number(e.latlng.lat.toFixed(6));
      const nextLng = Number(e.latlng.lng.toFixed(6));
      onPickCoordsRef.current(nextLat, nextLng);
    });

    mapRef.current = map;

    // Ensure tiles size correctly when revealed inside a conditional container
    const timer = setTimeout(() => {
      map.invalidateSize();
    }, 120);

    return () => {
      clearTimeout(timer);
      map.remove();
      mapRef.current = null;
      pinRef.current = null;
      zoneLayerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Draw branch markers & active branch delivery-zone radius circle
  useEffect(() => {
    const group = zoneLayerRef.current;
    if (!group) return;
    group.clearLayers();

    for (const b of branches) {
      const isActive = b.id === activeBranchId;
      L.marker([b.lat, b.lng], {
        icon: makeBranchPinIcon(isActive),
        interactive: true,
      })
        .bindPopup(
          `<strong>${b.shortName}</strong><br/>${b.address}<br/>Delivery radius: ${b.deliveryRadiusMiles} mi`
        )
        .addTo(group);

      if (isActive) {
        L.circle([b.lat, b.lng], {
          radius: b.deliveryRadiusMiles * METERS_PER_MILE,
          color: "#A81820",
          weight: 2,
          dashArray: "6 6",
          fillColor: "#A81820",
          fillOpacity: 0.06,
          interactive: false,
        }).addTo(group);
      }
    }
  }, [branches, activeBranchId]);

  // Sync draggable customer delivery pin
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    if (selectedLat === null || selectedLng === null) {
      if (pinRef.current) {
        pinRef.current.remove();
        pinRef.current = null;
      }
      return;
    }

    if (!pinRef.current) {
      const marker = L.marker([selectedLat, selectedLng], {
        icon: makeCustomerPinIcon(),
        draggable: true,
      }).addTo(map);
      marker.on("dragend", () => {
        const pos = marker.getLatLng();
        onPickCoordsRef.current(
          Number(pos.lat.toFixed(6)),
          Number(pos.lng.toFixed(6))
        );
      });
      pinRef.current = marker;
    } else {
      pinRef.current.setLatLng([selectedLat, selectedLng]);
    }

    map.panTo([selectedLat, selectedLng], { animate: true, duration: 0.35 });
  }, [selectedLat, selectedLng]);

  const handleUseCurrentLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsError("GPS location is not supported in this browser. Tap on the map instead.");
      return;
    }
    setGpsError(null);
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const lat = Number(pos.coords.latitude.toFixed(6));
        const lng = Number(pos.coords.longitude.toFixed(6));
        onPickCoordsRef.current(lat, lng);
        mapRef.current?.setView([lat, lng], 16, { animate: true });
      },
      () => {
        setLocating(false);
        setGpsError(
          "Could not access your GPS location. Please allow location permission or tap on the map."
        );
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  return (
    <div className="rounded-2xl border border-[#E7DAC8] bg-[#FAF6F0] overflow-hidden">
      <div className="px-3.5 py-2.5 bg-white border-b border-[#E7DAC8] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-1.5 font-semibold text-[#241918]">
          <MapPin className="w-3.5 h-3.5 text-[#A81820]" aria-hidden="true" />
          <span>Tap the map or drag the red pin to set your exact drop-off spot</span>
        </div>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-full bg-[#3D070D] hover:bg-[#5E0D16] text-[#EAD196] px-3 py-1.5 text-[11px] font-bold transition cursor-pointer disabled:opacity-60"
        >
          {locating ? (
            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
          ) : (
            <Crosshair className="w-3 h-3" aria-hidden="true" />
          )}
          <span>{locating ? "Locating..." : "Use My Location"}</span>
        </button>
      </div>

      <div
        ref={containerRef}
        aria-label="Interactive delivery location map. Click to place your delivery pin."
        className="w-full h-64 sm:h-72 z-0"
      />

      <div className="px-3.5 py-2 bg-white border-t border-[#E7DAC8] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6C5B57]">
        <span>
          Dashed ring shows the active branch delivery zone.{" "}
          <strong className="text-[#241918]">K</strong> = Kwality branches.
        </span>
        {resolvingAddress ? (
          <span className="inline-flex items-center gap-1 text-[#A81820] font-semibold">
            <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
            Finding street address...
          </span>
        ) : selectedLat !== null && selectedLng !== null ? (
          <span className="font-semibold text-emerald-700">
            Exact pin set ✓
          </span>
        ) : (
          <span>No pin placed yet</span>
        )}
      </div>

      {gpsError && (
        <p role="alert" className="px-3.5 py-2 text-xs text-[#A81820] bg-red-50 border-t border-red-200">
          {gpsError}
        </p>
      )}
    </div>
  );
}
