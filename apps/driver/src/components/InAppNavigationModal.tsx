import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import MapView, { Marker, Polyline } from "react-native-maps";
import { DRIVER_COLORS } from "../theme/driverTheme";
import {
  computeBearingDegrees,
  computeNavigationProgress,
  type DrivingRouteResult,
  fetchDrivingRoute,
  formatTurnDistance,
  getStepIconName,
  type RouteCoordinate,
} from "../utils/driverRoute";

export type NavLegMode = "PICKUP" | "DROPOFF";

interface InAppNavigationModalProps {
  visible: boolean;
  mode: NavLegMode;
  orderNumber: string;
  destinationTitle: string;
  destinationAddress: string;
  destinationCoords: RouteCoordinate;
  branchCoords: RouteCoordinate;
  driverCoords: { lat: number; lng: number; heading?: number } | null;
  isDevPreview: boolean;
  mutating: boolean;
  onClose: () => void;
  onPrimaryAction: () => void;
}

/**
 * Full-screen in-app turn-by-turn navigation HUD (keeps driver strictly inside Kwality Driver app).
 * Features:
 *  - Live OSRM road route + turn-by-turn maneuver instructions
 *  - Heading-up tilted camera following live GPS
 *  - Remaining ETA, distance (mi), arrival clock time
 *  - Expandable route-by-route steps drawer
 *  - One-tap "Confirm Picked Up" -> transitions seamlessly to drop-off navigation
 *  - One-tap "Arrived — Take Drop-off Photo" at destination
 */
export function InAppNavigationModal({
  visible,
  mode,
  orderNumber,
  destinationTitle,
  destinationAddress,
  destinationCoords,
  branchCoords,
  driverCoords,
  isDevPreview,
  mutating,
  onClose,
  onPrimaryAction,
}: InAppNavigationModalProps) {
  const mapRef = useRef<MapView | null>(null);
  const [route, setRoute] = useState<DrivingRouteResult | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [followMode, setFollowMode] = useState(true);
  const [showAllSteps, setShowAllSteps] = useState(false);
  const [minStepIdx, setMinStepIdx] = useState(0);

  // Smooth in-app drive simulator (dev preview / desktop QA only)
  const [simulating, setSimulating] = useState(false);
  const [simIndex, setSimIndex] = useState(0);

  // Start point: real driver GPS when available; otherwise sensible Bakersfield starting point
  const initialStart = useMemo<RouteCoordinate>(() => {
    if (driverCoords) {
      return { latitude: driverCoords.lat, longitude: driverCoords.lng };
    }
    if (mode === "DROPOFF") return branchCoords;
    // Offset slightly for preview so the full pickup route displays cleanly
    return {
      latitude: branchCoords.latitude + 0.011,
      longitude: branchCoords.longitude - 0.012,
    };
  }, [branchCoords, driverCoords?.lat, driverCoords?.lng, mode]); // eslint-disable-line react-hooks/exhaustive-deps

  // Fetch route whenever modal opens or mode flips (PICKUP -> DROPOFF)
  useEffect(() => {
    if (!visible) {
      setSimulating(false);
      setSimIndex(0);
      setShowAllSteps(false);
      setMinStepIdx(0);
      return;
    }

    let cancelled = false;
    setLoadingRoute(true);
    setFollowMode(true);
    setSimulating(false);
    setSimIndex(0);
    setMinStepIdx(0);

    const origin =
      mode === "DROPOFF"
        ? driverCoords
          ? { latitude: driverCoords.lat, longitude: driverCoords.lng }
          : branchCoords
        : initialStart;

    fetchDrivingRoute(origin, destinationCoords, destinationTitle).then((res) => {
      if (cancelled) return;
      setRoute(res);
      setLoadingRoute(false);

      // Brief full-route preview, then follow heading if GPS available
      if (mapRef.current && res.coordinates.length >= 2) {
        mapRef.current.fitToCoordinates(res.coordinates, {
          edgePadding: { top: 150, right: 48, bottom: 230, left: 48 },
          animated: true,
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [
    visible,
    mode,
    destinationCoords.latitude,
    destinationCoords.longitude,
    destinationTitle,
  ]); // eslint-disable-line react-hooks/exhaustive-deps

  // Optional dev drive simulator along the actual OSRM road polyline
  useEffect(() => {
    if (!simulating || !route || route.coordinates.length < 2) return;
    const timer = setInterval(() => {
      setSimIndex((prev) => {
        const next = Math.min(route.coordinates.length - 1, prev + 1);
        if (next >= route.coordinates.length - 1) setSimulating(false);
        return next;
      });
    }, 900);
    return () => clearInterval(timer);
  }, [route, simulating]);

  // Active rider position (simulated point takes precedence while dev simulation runs)
  const activePos = useMemo<RouteCoordinate>(() => {
    if (simulating || simIndex > 0) {
      if (route && route.coordinates[simIndex]) {
        return route.coordinates[simIndex];
      }
    }
    if (driverCoords) {
      return { latitude: driverCoords.lat, longitude: driverCoords.lng };
    }
    return initialStart;
  }, [driverCoords, initialStart, route, simIndex, simulating]);

  // Compute live navigation progress (active turn, distance to turn, remaining ETA)
  const progress = useMemo(() => {
    if (!route) return null;
    return computeNavigationProgress(activePos, route, minStepIdx);
  }, [activePos, minStepIdx, route]);

  useEffect(() => {
    if (progress && progress.activeStepIndex > minStepIdx) {
      setMinStepIdx(progress.activeStepIndex);
    }
  }, [minStepIdx, progress]);

  // Heading angle for directional puck & heading-up navigation camera
  const activeHeading = useMemo(() => {
    if (simulating || simIndex > 0) {
      if (route && route.coordinates[simIndex + 1]) {
        return computeBearingDegrees(
          route.coordinates[simIndex],
          route.coordinates[simIndex + 1]
        );
      }
    }
    if (typeof driverCoords?.heading === "number") {
      return driverCoords.heading;
    }
    if (progress?.nextStep) {
      return computeBearingDegrees(activePos, progress.nextStep.location);
    }
    return computeBearingDegrees(activePos, destinationCoords);
  }, [activePos, destinationCoords, driverCoords?.heading, progress?.nextStep, route, simIndex, simulating]);

  // Keep camera tracking the driver smoothly in Follow Mode
  useEffect(() => {
    if (!visible || !followMode || !mapRef.current || Platform.OS === "web") return;
    if (!simulating && !driverCoords) return;
    mapRef.current.animateCamera(
      {
        center: activePos,
        heading: activeHeading,
        pitch: 45,
        zoom: 16.5,
      },
      { duration: 650 }
    );
  }, [activeHeading, activePos, driverCoords, followMode, simulating, visible]);

  const handleOverview = () => {
    setFollowMode(false);
    if (mapRef.current && route && route.coordinates.length >= 2) {
      mapRef.current.fitToCoordinates(route.coordinates, {
        edgePadding: { top: 150, right: 48, bottom: 230, left: 48 },
        animated: true,
      });
    }
  };

  const handleRecenter = () => {
    setFollowMode(true);
    if (mapRef.current) {
      mapRef.current.animateCamera(
        {
          center: activePos,
          heading: activeHeading,
          pitch: 45,
          zoom: 16.8,
        },
        { duration: 500 }
      );
    }
  };

  const arrivalTimeText = useMemo(() => {
    const mins = progress?.remainingMinutes ?? route?.durationMinutes ?? 0;
    const eta = new Date(Date.now() + mins * 60_000);
    return eta.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }, [progress?.remainingMinutes, route?.durationMinutes]);

  const accentColor =
    mode === "DROPOFF" ? DRIVER_COLORS.emerald : DRIVER_COLORS.red;

  const displayStep = progress?.nextStep ?? progress?.activeStep ?? null;
  const upcomingStep =
    progress && progress.activeStepIndex + 2 < (route?.steps.length ?? 0)
      ? route!.steps[progress.activeStepIndex + 2]
      : null;

  return (
    <Modal
      visible={visible}
      animationType="slide"
      presentationStyle="fullScreen"
      onRequestClose={onClose}
    >
      <View style={styles.root}>
        {/* Full-screen Embedded Map (NO external app launch) */}
        {Platform.OS !== "web" ? (
          <MapView
            ref={mapRef}
            style={StyleSheet.absoluteFill}
            showsCompass={false}
            showsTraffic
            onPanDrag={() => setFollowMode(false)}
            initialRegion={{
              latitude: (initialStart.latitude + destinationCoords.latitude) / 2,
              longitude:
                (initialStart.longitude + destinationCoords.longitude) / 2,
              latitudeDelta: 0.05,
              longitudeDelta: 0.05,
            }}
          >
            {/* Completed route (muted gray) */}
            {progress && progress.completedCoordinates.length >= 2 ? (
              <Polyline
                coordinates={progress.completedCoordinates}
                strokeColor="rgba(100,116,139,0.55)"
                strokeWidth={5}
              />
            ) : null}

            {/* Remaining active route polyline */}
            {progress && progress.remainingCoordinates.length >= 2 ? (
              <Polyline
                coordinates={progress.remainingCoordinates}
                strokeColor={accentColor}
                strokeWidth={6}
              />
            ) : route && route.coordinates.length >= 2 ? (
              <Polyline
                coordinates={route.coordinates}
                strokeColor={accentColor}
                strokeWidth={6}
              />
            ) : null}

            {/* Branch Pickup Pin */}
            <Marker
              coordinate={branchCoords}
              title="Kwality Pickup"
              pinColor="#A81820"
            />

            {/* Destination Pin (drop-off mode) */}
            {mode === "DROPOFF" ? (
              <Marker
                coordinate={destinationCoords}
                title={`Drop-off: ${destinationTitle}`}
                description={destinationAddress}
                pinColor="#15803D"
              />
            ) : null}

            {/* Upcoming turn dots on road */}
            {route?.steps
              .slice(progress ? progress.activeStepIndex + 1 : 1, -1)
              .map((st) => (
                <Marker
                  key={`step-${st.index}`}
                  coordinate={st.location}
                  anchor={{ x: 0.5, y: 0.5 }}
                >
                  <View style={styles.turnDot} />
                </Marker>
              ))}

            {/* Directional Driver Navigation Puck */}
            <Marker
              coordinate={activePos}
              anchor={{ x: 0.5, y: 0.5 }}
              flat
              rotation={activeHeading}
            >
              <View style={styles.driverPuckOuter}>
                <Ionicons name="navigate" size={18} color="#FFFFFF" />
              </View>
            </Marker>
          </MapView>
        ) : (
          <View style={styles.webFallback}>
            <Ionicons name="map" size={44} color={DRIVER_COLORS.champagne} />
            <Text style={styles.webFallbackTitle}>
              In-App Turn-by-Turn Route Preview
            </Text>
            <Text style={styles.webFallbackSub}>
              Live vector map renders on iOS &amp; Android devices. All route steps are shown below.
            </Text>
          </View>
        )}

        {/* TOP TURN-BY-TURN HUD BANNER */}
        <SafeAreaView edges={["top", "left", "right"]} style={styles.topOverlay}>
          <TouchableOpacity
            activeOpacity={0.92}
            onPress={() => setShowAllSteps((v) => !v)}
            style={[styles.turnBanner, { backgroundColor: accentColor }]}
          >
            <View style={styles.turnIconBox}>
              {loadingRoute ? (
                <ActivityIndicator color={DRIVER_COLORS.white} />
              ) : (
                <Ionicons
                  name={getStepIconName(
                    displayStep?.maneuverType || "depart",
                    displayStep?.modifier || ""
                  )}
                  size={30}
                  color={DRIVER_COLORS.white}
                />
              )}
            </View>

            <View style={styles.turnTextCol}>
              <Text style={styles.turnDistance}>
                {progress?.arrived
                  ? "Arrived"
                  : displayStep
                  ? formatTurnDistance(
                      progress?.distanceToStepMeters ?? displayStep.distanceMeters
                    )
                  : "Routing…"}
              </Text>
              <Text style={styles.turnInstruction} numberOfLines={2}>
                {loadingRoute
                  ? `Calculating route to ${destinationTitle}…`
                  : progress?.arrived
                  ? `You have arrived at ${destinationTitle}`
                  : displayStep?.instruction ||
                    `Proceed to ${destinationTitle}`}
              </Text>
            </View>

            <View style={styles.stepsTogglePill}>
              <Ionicons
                name={showAllSteps ? "chevron-up" : "list"}
                size={16}
                color={DRIVER_COLORS.white}
              />
              <Text style={styles.stepsToggleText}>
                {route?.steps.length ?? 0}
              </Text>
            </View>
          </TouchableOpacity>

          {upcomingStep && !showAllSteps ? (
            <View style={styles.thenBar}>
              <Text style={styles.thenLabel}>THEN</Text>
              <Ionicons
                name={getStepIconName(
                  upcomingStep.maneuverType,
                  upcomingStep.modifier
                )}
                size={14}
                color={DRIVER_COLORS.champagne}
              />
              <Text style={styles.thenText} numberOfLines={1}>
                {upcomingStep.instruction}
              </Text>
            </View>
          ) : null}

          {/* Expandable Full Route-by-Route Step List */}
          {showAllSteps && route ? (
            <View style={styles.stepsDrawer}>
              <ScrollView style={{ maxHeight: 240 }}>
                {route.steps.map((st) => {
                  const isCurrent =
                    progress && st.index === (progress.nextStep?.index ?? progress.activeStepIndex);
                  const isDone =
                    progress && st.index < progress.activeStepIndex;
                  return (
                    <View
                      key={st.index}
                      style={[
                        styles.stepRow,
                        isCurrent && styles.stepRowActive,
                      ]}
                    >
                      <Ionicons
                        name={
                          isDone
                            ? "checkmark-circle"
                            : getStepIconName(st.maneuverType, st.modifier)
                        }
                        size={18}
                        color={
                          isDone
                            ? DRIVER_COLORS.emerald
                            : isCurrent
                            ? accentColor
                            : DRIVER_COLORS.muted
                        }
                      />
                      <Text
                        style={[
                          styles.stepRowText,
                          isDone && styles.stepRowDone,
                          isCurrent && styles.stepRowTextActive,
                        ]}
                      >
                        {st.instruction}
                      </Text>
                      {st.distanceMeters > 0 ? (
                        <Text style={styles.stepRowDist}>
                          {formatTurnDistance(st.distanceMeters)}
                        </Text>
                      ) : null}
                    </View>
                  );
                })}
              </ScrollView>
            </View>
          ) : null}
        </SafeAreaView>

        {/* Floating Map Controls (Recenter, Overview, Dev Simulate) */}
        <View style={styles.floatingControls}>
          <TouchableOpacity
            onPress={handleRecenter}
            style={[
              styles.fabBtn,
              followMode && { borderColor: accentColor, borderWidth: 2 },
            ]}
            accessibilityLabel="Follow driver"
          >
            <Ionicons name="locate" size={20} color={accentColor} />
          </TouchableOpacity>
          <TouchableOpacity
            onPress={handleOverview}
            style={styles.fabBtn}
            accessibilityLabel="Show full route overview"
          >
            <Ionicons name="map-outline" size={20} color={DRIVER_COLORS.ink} />
          </TouchableOpacity>
          {isDevPreview && route && route.coordinates.length >= 2 ? (
            <TouchableOpacity
              onPress={() => setSimulating((s) => !s)}
              style={[
                styles.fabBtn,
                simulating && { backgroundColor: DRIVER_COLORS.burgundyDark },
              ]}
              accessibilityLabel="Simulate driving along route"
            >
              <Ionicons
                name={simulating ? "pause" : "play"}
                size={18}
                color={simulating ? DRIVER_COLORS.champagne : DRIVER_COLORS.red}
              />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* BOTTOM NAVIGATION HUD */}
        <SafeAreaView edges={["bottom", "left", "right"]} style={styles.bottomSheet}>
          <View style={styles.etaRow}>
            <View style={styles.etaLeft}>
              <Text style={[styles.etaMin, { color: accentColor }]}>
                {progress?.remainingMinutes ?? route?.durationMinutes ?? "--"} min
              </Text>
              <Text style={styles.etaMeta}>
                {progress
                  ? (progress.remainingDistanceMeters / 1609.344).toFixed(1)
                  : route?.distanceMiles.toFixed(1) ?? "--"}{" "}
                mi • ETA {arrivalTimeText}
                {route?.source === "DIRECT" ? " • Direct" : ""}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <Ionicons name="close" size={20} color={DRIVER_COLORS.ink} />
            </TouchableOpacity>
          </View>

          <View style={styles.destRow}>
            <View
              style={[
                styles.destTag,
                {
                  backgroundColor:
                    mode === "DROPOFF" ? "#DCFCE7" : "#FEE2E2",
                },
              ]}
            >
              <Text
                style={[styles.destTagText, { color: accentColor }]}
              >
                {mode === "DROPOFF" ? "DROP-OFF" : "PICKUP"} • #{orderNumber}
              </Text>
            </View>
            <Text style={styles.destName} numberOfLines={1}>
              {destinationTitle}
            </Text>
            <Text style={styles.destAddress} numberOfLines={1}>
              {destinationAddress}
            </Text>
          </View>

          <TouchableOpacity
            disabled={mutating}
            onPress={onPrimaryAction}
            activeOpacity={0.88}
            style={[styles.primaryCta, { backgroundColor: accentColor }]}
          >
            <Ionicons
              name={mode === "DROPOFF" ? "camera" : "checkmark-circle"}
              size={20}
              color={DRIVER_COLORS.white}
            />
            <Text style={styles.primaryCtaText}>
              {mutating
                ? "Updating…"
                : mode === "DROPOFF"
                ? "Arrived — Take Drop-off Photo"
                : "I'm Here — Confirm Picked Up"}
            </Text>
          </TouchableOpacity>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: DRIVER_COLORS.burgundyDark,
  },
  webFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    gap: 10,
  },
  webFallbackTitle: {
    color: DRIVER_COLORS.white,
    fontSize: 18,
    fontWeight: "800",
    textAlign: "center",
  },
  webFallbackSub: {
    color: "rgba(250,246,240,0.75)",
    fontSize: 13,
    textAlign: "center",
  },
  topOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    paddingHorizontal: 12,
    paddingTop: 8,
    gap: 6,
  },
  turnBanner: {
    borderRadius: 18,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 8,
    elevation: 6,
  },
  turnIconBox: {
    width: 48,
    height: 48,
    borderRadius: 14,
    backgroundColor: "rgba(255,255,255,0.18)",
    alignItems: "center",
    justifyContent: "center",
  },
  turnTextCol: {
    flex: 1,
    minWidth: 0,
  },
  turnDistance: {
    color: DRIVER_COLORS.white,
    fontSize: 22,
    fontWeight: "900",
    lineHeight: 24,
  },
  turnInstruction: {
    color: "rgba(255,255,255,0.94)",
    fontSize: 13.5,
    fontWeight: "700",
    marginTop: 2,
  },
  stepsTogglePill: {
    backgroundColor: "rgba(0,0,0,0.22)",
    borderRadius: 12,
    paddingHorizontal: 8,
    paddingVertical: 6,
    alignItems: "center",
    gap: 2,
  },
  stepsToggleText: {
    color: DRIVER_COLORS.white,
    fontSize: 10,
    fontWeight: "800",
  },
  thenBar: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: DRIVER_COLORS.burgundyDark,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 6,
    maxWidth: "92%",
  },
  thenLabel: {
    color: DRIVER_COLORS.champagne,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  thenText: {
    color: DRIVER_COLORS.white,
    fontSize: 11.5,
    fontWeight: "700",
    flexShrink: 1,
  },
  stepsDrawer: {
    backgroundColor: DRIVER_COLORS.white,
    borderRadius: 16,
    padding: 8,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 6,
  },
  stepRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 10,
    paddingVertical: 9,
    borderRadius: 10,
  },
  stepRowActive: {
    backgroundColor: "#F0FDF4",
  },
  stepRowText: {
    flex: 1,
    fontSize: 12.5,
    fontWeight: "600",
    color: DRIVER_COLORS.ink,
  },
  stepRowTextActive: {
    fontWeight: "800",
  },
  stepRowDone: {
    color: DRIVER_COLORS.muted,
    textDecorationLine: "line-through",
  },
  stepRowDist: {
    fontSize: 11,
    fontWeight: "800",
    color: DRIVER_COLORS.muted,
  },
  floatingControls: {
    position: "absolute",
    right: 12,
    bottom: 205,
    gap: 10,
  },
  fabBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: DRIVER_COLORS.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    shadowColor: "#000",
    shadowOpacity: 0.2,
    shadowRadius: 5,
    elevation: 5,
  },
  driverPuckOuter: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#2563EB",
    borderWidth: 3,
    borderColor: "#FFFFFF",
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 5,
  },
  turnDot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    backgroundColor: "#FFFFFF",
    borderWidth: 2,
    borderColor: DRIVER_COLORS.burgundyDark,
  },
  bottomSheet: {
    position: "absolute",
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: DRIVER_COLORS.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    paddingHorizontal: 18,
    paddingTop: 14,
    paddingBottom: 12,
    gap: 10,
    shadowColor: "#000",
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 10,
  },
  etaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  etaLeft: {
    flex: 1,
    minWidth: 0,
  },
  etaMin: {
    fontSize: 24,
    fontWeight: "900",
    lineHeight: 26,
  },
  etaMeta: {
    fontSize: 12,
    fontWeight: "700",
    color: DRIVER_COLORS.muted,
    marginTop: 1,
  },
  closeBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: DRIVER_COLORS.ivory,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  destRow: {
    gap: 2,
  },
  destTag: {
    alignSelf: "flex-start",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },
  destTagText: {
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  destName: {
    fontSize: 15,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
    marginTop: 2,
  },
  destAddress: {
    fontSize: 12,
    color: DRIVER_COLORS.muted,
  },
  primaryCta: {
    borderRadius: 15,
    height: 52,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    marginTop: 2,
  },
  primaryCtaText: {
    color: DRIVER_COLORS.white,
    fontSize: 15,
    fontWeight: "900",
  },
});
