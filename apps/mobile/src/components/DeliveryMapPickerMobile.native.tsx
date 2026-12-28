import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MapView, {
  Circle,
  Marker,
  type MapPressEvent,
  type MarkerDragStartEndEvent,
  type Region,
} from "react-native-maps";
import * as Location from "expo-location";
import { Ionicons } from "@expo/vector-icons";
import { KWALITY_COLORS } from "../theme/kwalityTheme";
import type { DeliveryMapPickerMobileProps } from "./DeliveryMapPickerMobile";

const METERS_PER_MILE = 1609.344;
const BAKERSFIELD_REGION: Region = {
  latitude: 35.34,
  longitude: -119.06,
  latitudeDelta: 0.16,
  longitudeDelta: 0.16,
};

export function DeliveryMapPickerMobile({
  branches,
  activeBranchId,
  selectedLat,
  selectedLng,
  resolvingAddress,
  onPickCoords,
}: DeliveryMapPickerMobileProps) {
  const mapRef = useRef<MapView | null>(null);
  const [locating, setLocating] = useState(false);
  const [gpsError, setGpsError] = useState<string | null>(null);

  const activeBranch =
    branches.find((b) => b.id === activeBranchId) ?? branches[0];

  useEffect(() => {
    if (selectedLat === null || selectedLng === null) return;
    mapRef.current?.animateToRegion(
      {
        latitude: selectedLat,
        longitude: selectedLng,
        latitudeDelta: 0.015,
        longitudeDelta: 0.015,
      },
      350
    );
  }, [selectedLat, selectedLng]);

  const handleMapPress = (e: MapPressEvent) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setGpsError(null);
    onPickCoords(Number(latitude.toFixed(6)), Number(longitude.toFixed(6)));
  };

  const handlePinDragEnd = (e: MarkerDragStartEndEvent) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setGpsError(null);
    onPickCoords(Number(latitude.toFixed(6)), Number(longitude.toFixed(6)));
  };

  const handleUseCurrentLocation = async () => {
    setGpsError(null);
    setLocating(true);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== "granted") {
        setGpsError(
          "Location permission is needed for GPS pin. Allow it in Settings or tap the map instead."
        );
        return;
      }
      const pos = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.Balanced,
      });
      const lat = Number(pos.coords.latitude.toFixed(6));
      const lng = Number(pos.coords.longitude.toFixed(6));
      onPickCoords(lat, lng);
      mapRef.current?.animateToRegion(
        {
          latitude: lat,
          longitude: lng,
          latitudeDelta: 0.012,
          longitudeDelta: 0.012,
        },
        400
      );
    } catch {
      setGpsError(
        "Could not get your current GPS location. Please tap your drop-off spot on the map."
      );
    } finally {
      setLocating(false);
    }
  };

  const initialRegion: Region =
    selectedLat !== null && selectedLng !== null
      ? {
          latitude: selectedLat,
          longitude: selectedLng,
          latitudeDelta: 0.02,
          longitudeDelta: 0.02,
        }
      : BAKERSFIELD_REGION;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTextWrap}>
          <Ionicons name="location" size={14} color={KWALITY_COLORS.red} />
          <Text style={styles.headerText}>
            Tap the map or drag the red pin to set your exact drop-off spot
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => void handleUseCurrentLocation()}
          disabled={locating}
          accessibilityRole="button"
          accessibilityLabel="Use my current GPS location for delivery"
          style={styles.gpsBtn}
        >
          {locating ? (
            <ActivityIndicator size="small" color={KWALITY_COLORS.champagne} />
          ) : (
            <Ionicons
              name="locate"
              size={13}
              color={KWALITY_COLORS.champagne}
            />
          )}
          <Text style={styles.gpsBtnText}>
            {locating ? "Locating..." : "Use My Location"}
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.mapWrap}>
        <MapView
          ref={mapRef}
          style={styles.map}
          initialRegion={initialRegion}
          onPress={handleMapPress}
          showsUserLocation
          showsMyLocationButton={false}
          pitchEnabled={false}
          rotateEnabled={false}
        >
          {branches.map((b) => {
            const isActive = b.id === activeBranchId;
            return (
              <React.Fragment key={b.id}>
                <Marker
                  coordinate={{ latitude: b.lat, longitude: b.lng }}
                  title={b.shortName}
                  description={`${b.address} • ${b.deliveryRadiusMiles} mi zone`}
                  anchor={{ x: 0.5, y: 0.5 }}
                  tracksViewChanges={false}
                >
                  <View
                    style={[
                      styles.branchPin,
                      {
                        backgroundColor: isActive
                          ? KWALITY_COLORS.burgundyDark
                          : KWALITY_COLORS.muted,
                      },
                    ]}
                  >
                    <Text style={styles.branchPinText}>K</Text>
                  </View>
                </Marker>

                {isActive ? (
                  <Circle
                    center={{ latitude: b.lat, longitude: b.lng }}
                    radius={b.deliveryRadiusMiles * METERS_PER_MILE}
                    strokeColor="rgba(168, 24, 32, 0.75)"
                    strokeWidth={2}
                    fillColor="rgba(168, 24, 32, 0.08)"
                  />
                ) : null}
              </React.Fragment>
            );
          })}

          {selectedLat !== null && selectedLng !== null ? (
            <Marker
              coordinate={{ latitude: selectedLat, longitude: selectedLng }}
              draggable
              onDragEnd={handlePinDragEnd}
              pinColor={KWALITY_COLORS.red}
              title="Delivery Drop-Off"
              description="Drag to adjust exact entrance or gate"
            />
          ) : null}
        </MapView>
      </View>

      <View style={styles.footer}>
        <Text style={styles.footerHint} numberOfLines={2}>
          Shaded ring = {activeBranch.shortName} ({activeBranch.deliveryRadiusMiles}{" "}
          mi zone). K = Kwality branches.
        </Text>
        {resolvingAddress ? (
          <View style={styles.statusInline}>
            <ActivityIndicator size="small" color={KWALITY_COLORS.red} />
            <Text style={styles.statusLoading}>Finding...</Text>
          </View>
        ) : selectedLat !== null && selectedLng !== null ? (
          <Text style={styles.statusSet}>Exact pin set ✓</Text>
        ) : (
          <Text style={styles.footerHint}>No pin yet</Text>
        )}
      </View>

      {gpsError ? (
        <Text accessibilityRole="alert" style={styles.errorText}>
          {gpsError}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 16,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    backgroundColor: KWALITY_COLORS.ivory,
    overflow: "hidden",
  },
  header: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: KWALITY_COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: KWALITY_COLORS.border,
    gap: 8,
  },
  headerTextWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  headerText: {
    flex: 1,
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  gpsBtn: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: KWALITY_COLORS.burgundyDark,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  gpsBtnText: {
    color: KWALITY_COLORS.champagne,
    fontSize: 11,
    fontWeight: "800",
  },
  mapWrap: {
    width: "100%",
    height: 240,
    backgroundColor: KWALITY_COLORS.cream,
  },
  map: {
    flex: 1,
  },
  branchPin: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 2,
    borderColor: KWALITY_COLORS.champagne,
    alignItems: "center",
    justifyContent: "center",
  },
  branchPinText: {
    color: "#FFFFFF",
    fontSize: 11,
    fontWeight: "900",
  },
  footer: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    backgroundColor: KWALITY_COLORS.white,
    borderTopWidth: 1,
    borderTopColor: KWALITY_COLORS.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  footerHint: {
    flex: 1,
    fontSize: 10,
    color: KWALITY_COLORS.muted,
    fontWeight: "600",
  },
  statusInline: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
  },
  statusLoading: {
    fontSize: 10,
    fontWeight: "700",
    color: KWALITY_COLORS.red,
  },
  statusSet: {
    fontSize: 10,
    fontWeight: "800",
    color: "#15803D",
  },
  errorText: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    fontSize: 11,
    fontWeight: "600",
    color: KWALITY_COLORS.red,
    backgroundColor: "#FEF2F2",
    borderTopWidth: 1,
    borderTopColor: "#FECACA",
  },
});
