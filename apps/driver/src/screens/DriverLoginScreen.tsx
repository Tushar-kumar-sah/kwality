import React, { useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import {
  detectLocalApiUrl,
  PRODUCTION_API_URL,
  type ServerPreset,
  useDriverApp,
} from "../context/DriverAppContext";
import { DRIVER_COLORS } from "../theme/driverTheme";

export function DriverLoginScreen() {
  const { signIn, enterDevPreview, serverPreset, customUrl, apiBaseUrl, setServerConfig } =
    useDriverApp();

  const [identifier, setIdentifier] = useState("");
  const [pin, setPin] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [showServerPanel, setShowServerPanel] = useState(false);
  const [customDraft, setCustomDraft] = useState(customUrl);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!identifier.trim() || !pin.trim()) {
      setErrorMsg("Enter your Driver ID or phone number and PIN.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await signIn(identifier, pin);
      if (!result.ok) {
        setErrorMsg(result.error || "Sign in failed.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const selectPreset = (preset: ServerPreset) => {
    void setServerConfig(preset, customDraft);
  };

  return (
    <SafeAreaView style={styles.container}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.heroSection}>
            <Image
              source={require("../../assets/images/kwality-logo.png")}
              style={styles.logo}
              resizeMode="contain"
            />
            <Image
              source={require("../../assets/images/kwality-rider.png")}
              style={styles.riderImg}
              resizeMode="contain"
            />
            <View style={styles.fleetPill}>
              <Ionicons
                name="bicycle"
                size={13}
                color={DRIVER_COLORS.champagne}
              />
              <Text style={styles.fleetText}>KWALITY FLEET • DRIVER PORTAL</Text>
            </View>
          </View>

          <View style={styles.card}>
            <Text style={styles.heading}>Driver Sign In</Text>
            <Text style={styles.subheading}>
              Sign in with your verified Bakersfield driver ID or phone number
              to accept and deliver orders.
            </Text>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>DRIVER ID OR PHONE</Text>
              <View style={styles.inputWrap}>
                <Ionicons
                  name="person-outline"
                  size={17}
                  color={DRIVER_COLORS.muted}
                />
                <TextInput
                  value={identifier}
                  onChangeText={setIdentifier}
                  placeholder="drv-1 or (661) 555-0111"
                  placeholderTextColor="#9A8984"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={styles.input}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.label}>DRIVER PIN</Text>
              <View style={styles.inputWrap}>
                <Ionicons
                  name="keypad-outline"
                  size={17}
                  color={DRIVER_COLORS.muted}
                />
                <TextInput
                  value={pin}
                  onChangeText={setPin}
                  placeholder="Enter Driver PIN"
                  placeholderTextColor="#9A8984"
                  secureTextEntry={!showPin}
                  keyboardType="number-pad"
                  onSubmitEditing={() => void handleLogin()}
                  style={styles.input}
                />
                <TouchableOpacity
                  onPress={() => setShowPin((p) => !p)}
                  hitSlop={10}
                >
                  <Ionicons
                    name={showPin ? "eye-off-outline" : "eye-outline"}
                    size={18}
                    color={DRIVER_COLORS.muted}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {errorMsg ? (
              <View style={styles.errorBox}>
                <Ionicons
                  name="alert-circle"
                  size={16}
                  color={DRIVER_COLORS.danger}
                />
                <Text style={styles.errorText}>{errorMsg}</Text>
              </View>
            ) : null}

            <TouchableOpacity
              onPress={() => void handleLogin()}
              disabled={submitting}
              activeOpacity={0.85}
              style={[styles.signInBtn, submitting && { opacity: 0.7 }]}
            >
              {submitting ? (
                <ActivityIndicator color={DRIVER_COLORS.white} />
              ) : (
                <>
                  <Ionicons
                    name="navigate"
                    size={16}
                    color={DRIVER_COLORS.white}
                  />
                  <Text style={styles.signInBtnText}>Go Online &amp; Sign In</Text>
                </>
              )}
            </TouchableOpacity>

            {typeof __DEV__ !== "undefined" && __DEV__ ? (
              <TouchableOpacity
                onPress={enterDevPreview}
                activeOpacity={0.85}
                style={styles.devBtn}
              >
                <Ionicons
                  name="flash-outline"
                  size={15}
                  color={DRIVER_COLORS.burgundyDark}
                />
                <Text style={styles.devBtnText}>Dev Preview (Skip Login)</Text>
              </TouchableOpacity>
            ) : null}

            <TouchableOpacity
              onPress={() => setShowServerPanel((p) => !p)}
              style={styles.serverToggle}
              activeOpacity={0.8}
            >
              <Ionicons
                name="server-outline"
                size={13}
                color={DRIVER_COLORS.muted}
              />
              <Text style={styles.serverToggleText} numberOfLines={1}>
                Server: {apiBaseUrl.replace(/^https?:\/\//, "")}
              </Text>
              <Ionicons
                name={showServerPanel ? "chevron-up" : "chevron-down"}
                size={13}
                color={DRIVER_COLORS.muted}
              />
            </TouchableOpacity>

            {showServerPanel ? (
              <View style={styles.serverPanel}>
                <View style={styles.presetRow}>
                  <TouchableOpacity
                    onPress={() => selectPreset("local")}
                    style={[
                      styles.presetBtn,
                      serverPreset === "local" && styles.presetBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        serverPreset === "local" && styles.presetTextActive,
                      ]}
                    >
                      Local Dev
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => selectPreset("production")}
                    style={[
                      styles.presetBtn,
                      serverPreset === "production" && styles.presetBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        serverPreset === "production" && styles.presetTextActive,
                      ]}
                    >
                      Live Site
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => selectPreset("custom")}
                    style={[
                      styles.presetBtn,
                      serverPreset === "custom" && styles.presetBtnActive,
                    ]}
                  >
                    <Text
                      style={[
                        styles.presetText,
                        serverPreset === "custom" && styles.presetTextActive,
                      ]}
                    >
                      Custom URL
                    </Text>
                  </TouchableOpacity>
                </View>

                {serverPreset === "custom" ? (
                  <View style={styles.customRow}>
                    <TextInput
                      value={customDraft}
                      onChangeText={setCustomDraft}
                      placeholder={PRODUCTION_API_URL}
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.customInput}
                    />
                    <TouchableOpacity
                      onPress={() => void setServerConfig("custom", customDraft)}
                      style={styles.saveUrlBtn}
                    >
                      <Text style={styles.saveUrlText}>Use</Text>
                    </TouchableOpacity>
                  </View>
                ) : (
                  <Text style={styles.helperUrl}>
                    {serverPreset === "production"
                      ? PRODUCTION_API_URL
                      : detectLocalApiUrl()}
                  </Text>
                )}
              </View>
            ) : null}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: DRIVER_COLORS.burgundyDark,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 20,
    paddingVertical: 24,
    gap: 16,
  },
  heroSection: {
    alignItems: "center",
    gap: 8,
  },
  logo: {
    width: 130,
    height: 44,
  },
  riderImg: {
    width: 120,
    height: 92,
  },
  fleetPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(234, 209, 150, 0.3)",
  },
  fleetText: {
    color: DRIVER_COLORS.champagne,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  card: {
    backgroundColor: DRIVER_COLORS.ivory,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    gap: 12,
  },
  heading: {
    fontSize: 22,
    fontWeight: "800",
    color: DRIVER_COLORS.ink,
    textAlign: "center",
  },
  subheading: {
    fontSize: 12.5,
    lineHeight: 18,
    color: DRIVER_COLORS.muted,
    textAlign: "center",
  },
  fieldGroup: {
    gap: 5,
  },
  label: {
    fontSize: 10.5,
    fontWeight: "800",
    letterSpacing: 0.7,
    color: DRIVER_COLORS.muted,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: DRIVER_COLORS.white,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 46,
  },
  input: {
    flex: 1,
    fontSize: 14,
    color: DRIVER_COLORS.ink,
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: DRIVER_COLORS.dangerBg,
    borderRadius: 12,
    padding: 10,
  },
  errorText: {
    flex: 1,
    color: DRIVER_COLORS.danger,
    fontSize: 11.5,
    fontWeight: "600",
  },
  signInBtn: {
    marginTop: 4,
    backgroundColor: DRIVER_COLORS.red,
    borderRadius: 14,
    height: 48,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  signInBtnText: {
    color: DRIVER_COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },
  devBtn: {
    backgroundColor: DRIVER_COLORS.champagne,
    borderRadius: 12,
    height: 42,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
  },
  devBtnText: {
    color: DRIVER_COLORS.burgundyDark,
    fontSize: 13,
    fontWeight: "800",
  },
  serverToggle: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingTop: 4,
  },
  serverToggleText: {
    fontSize: 11,
    color: DRIVER_COLORS.muted,
    maxWidth: 230,
  },
  serverPanel: {
    backgroundColor: DRIVER_COLORS.cream,
    borderRadius: 14,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
  },
  presetRow: {
    flexDirection: "row",
    gap: 6,
  },
  presetBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: DRIVER_COLORS.white,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    alignItems: "center",
  },
  presetBtnActive: {
    backgroundColor: DRIVER_COLORS.burgundyDark,
    borderColor: DRIVER_COLORS.burgundyDark,
  },
  presetText: {
    fontSize: 11,
    fontWeight: "700",
    color: DRIVER_COLORS.ink,
  },
  presetTextActive: {
    color: DRIVER_COLORS.champagne,
  },
  customRow: {
    flexDirection: "row",
    gap: 6,
  },
  customInput: {
    flex: 1,
    backgroundColor: DRIVER_COLORS.white,
    borderWidth: 1,
    borderColor: DRIVER_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 36,
    fontSize: 12,
    color: DRIVER_COLORS.ink,
  },
  saveUrlBtn: {
    backgroundColor: DRIVER_COLORS.red,
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: "center",
  },
  saveUrlText: {
    color: DRIVER_COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  helperUrl: {
    fontSize: 11,
    color: DRIVER_COLORS.muted,
    textAlign: "center",
  },
});
