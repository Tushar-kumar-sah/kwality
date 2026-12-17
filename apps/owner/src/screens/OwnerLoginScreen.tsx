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
import { resolveMedia } from "../assets/mediaMap";
import {
  detectLocalApiUrl,
  PRODUCTION_API_URL,
  type ServerPreset,
  useOwnerApp,
} from "../context/OwnerAppContext";
import { useResponsive } from "../hooks/useResponsive";
import { OWNER_COLORS } from "../theme/ownerTheme";

export function OwnerLoginScreen() {
  const {
    signIn,
    serverPreset,
    customUrl,
    apiBaseUrl,
    setServerConfig,
  } = useOwnerApp();

  const { horizontalPadding, isCompact } = useResponsive();

  const [adminId, setAdminId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showServerPanel, setShowServerPanel] = useState(false);
  const [customDraft, setCustomDraft] = useState(customUrl);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleLogin = async () => {
    if (!adminId.trim() || !password) {
      setErrorMsg("Enter your Admin ID and Password.");
      return;
    }
    setSubmitting(true);
    setErrorMsg(null);
    try {
      const result = await signIn(adminId, password);
      if (!result.ok) {
        setErrorMsg(result.error || "Invalid owner credentials.");
      }
    } finally {
      setSubmitting(false);
    }
  };

  const selectPreset = (preset: ServerPreset) => {
    void setServerConfig(preset, customDraft);
  };

  return (
    <SafeAreaView style={styles.container} edges={["top", "bottom", "left", "right"]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.flexOne}
      >
        <ScrollView
          contentContainerStyle={[
            styles.scrollContent,
            { paddingHorizontal: horizontalPadding },
          ]}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.centerFrame}>
            <View style={styles.crestSection}>
              <Image
                source={resolveMedia("/images/kwality-logo.png")}
                style={[styles.logo, isCompact && { width: 132, height: 48 }]}
                resizeMode="contain"
              />
              <View style={styles.shieldPill}>
                <Ionicons
                  name="shield-checkmark"
                  size={13}
                  color={OWNER_COLORS.champagne}
                />
                <Text style={styles.shieldText}>PROTECTED OWNER PORTAL</Text>
              </View>
            </View>

            <View style={[styles.card, isCompact && { padding: 18 }]}>
              <Text style={[styles.heading, isCompact && { fontSize: 22 }]}>
                Owner Sign In
              </Text>
              <Text style={styles.subheading}>
                Manage live orders, dispatch, menu availability, and both
                Bakersfield branches.
              </Text>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>ADMIN ID</Text>
                <View style={styles.inputWrap}>
                  <Ionicons
                    name="person-outline"
                    size={17}
                    color={OWNER_COLORS.muted}
                  />
                  <TextInput
                    value={adminId}
                    onChangeText={setAdminId}
                    placeholder="Enter Admin ID"
                    placeholderTextColor="#9A8984"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={styles.input}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={styles.label}>PASSWORD</Text>
                <View style={styles.inputWrap}>
                  <Ionicons
                    name="lock-closed-outline"
                    size={17}
                    color={OWNER_COLORS.muted}
                  />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Enter Owner Password"
                    placeholderTextColor="#9A8984"
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    onSubmitEditing={() => void handleLogin()}
                    style={styles.input}
                  />
                  <TouchableOpacity
                    onPress={() => setShowPassword((prev) => !prev)}
                    hitSlop={10}
                  >
                    <Ionicons
                      name={showPassword ? "eye-off-outline" : "eye-outline"}
                      size={18}
                      color={OWNER_COLORS.muted}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {errorMsg ? (
                <View style={styles.errorBox}>
                  <Ionicons
                    name="alert-circle"
                    size={16}
                    color={OWNER_COLORS.danger}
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
                  <ActivityIndicator color={OWNER_COLORS.white} />
                ) : (
                  <>
                    <Ionicons
                      name="key-outline"
                      size={17}
                      color={OWNER_COLORS.white}
                    />
                    <Text style={styles.signInBtnText}>Unlock Owner App</Text>
                  </>
                )}
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setShowServerPanel((p) => !p)}
                style={styles.serverToggle}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="server-outline"
                  size={13}
                  color={OWNER_COLORS.muted}
                />
                <Text style={styles.serverToggleText} numberOfLines={1}>
                  Server: {apiBaseUrl.replace(/^https?:\/\//, "")}
                </Text>
                <Ionicons
                  name={showServerPanel ? "chevron-up" : "chevron-down"}
                  size={13}
                  color={OWNER_COLORS.muted}
                />
              </TouchableOpacity>

              {showServerPanel ? (
                <View style={styles.serverPanel}>
                  <View style={styles.presetRow}>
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
                        numberOfLines={1}
                      >
                        Live Site
                      </Text>
                    </TouchableOpacity>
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
                        numberOfLines={1}
                      >
                        Local Dev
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
                        numberOfLines={1}
                      >
                        Custom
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
                    <Text style={styles.helperUrl} numberOfLines={1}>
                      {serverPreset === "production"
                        ? PRODUCTION_API_URL
                        : detectLocalApiUrl()}
                    </Text>
                  )}
                </View>
              ) : null}
            </View>

            <Text style={styles.footerText}>
              Kwality Indian Cuisine & Ice Cream • Bakersfield, CA
            </Text>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: OWNER_COLORS.burgundyDark,
  },
  flexOne: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    paddingVertical: 24,
  },
  centerFrame: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    gap: 18,
  },
  crestSection: {
    alignItems: "center",
    gap: 12,
  },
  logo: {
    width: 150,
    height: 54,
  },
  shieldPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: "rgba(255,255,255,0.08)",
    borderWidth: 1,
    borderColor: "rgba(234, 209, 150, 0.32)",
  },
  shieldText: {
    color: OWNER_COLORS.champagne,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
  },
  card: {
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 24,
    padding: 22,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 14,
  },
  heading: {
    fontSize: 24,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
    textAlign: "center",
  },
  subheading: {
    fontSize: 13,
    lineHeight: 19,
    color: OWNER_COLORS.muted,
    textAlign: "center",
    marginBottom: 4,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 0.8,
    color: OWNER_COLORS.muted,
  },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 13,
    height: 48,
  },
  input: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    color: OWNER_COLORS.ink,
    paddingVertical: 0,
    textAlignVertical: "center",
  },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: OWNER_COLORS.dangerBg,
    borderRadius: 12,
    padding: 11,
  },
  errorText: {
    flex: 1,
    color: OWNER_COLORS.danger,
    fontSize: 12,
    fontWeight: "600",
  },
  signInBtn: {
    marginTop: 4,
    backgroundColor: OWNER_COLORS.red,
    borderRadius: 14,
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  signInBtnText: {
    color: OWNER_COLORS.white,
    fontSize: 15,
    fontWeight: "800",
  },
  serverToggle: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 6,
  },
  serverToggleText: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
    flexShrink: 1,
  },
  serverPanel: {
    backgroundColor: OWNER_COLORS.cream,
    borderRadius: 14,
    padding: 10,
    gap: 8,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  presetRow: {
    flexDirection: "row",
    gap: 6,
  },
  presetBtn: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  presetBtnActive: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    borderColor: OWNER_COLORS.burgundyDark,
  },
  presetText: {
    fontSize: 11,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  presetTextActive: {
    color: OWNER_COLORS.champagne,
  },
  customRow: {
    flexDirection: "row",
    gap: 6,
  },
  customInput: {
    flex: 1,
    minWidth: 0,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    borderRadius: 10,
    paddingHorizontal: 10,
    height: 38,
    fontSize: 12,
    color: OWNER_COLORS.ink,
    paddingVertical: 0,
  },
  saveUrlBtn: {
    backgroundColor: OWNER_COLORS.red,
    borderRadius: 10,
    paddingHorizontal: 14,
    height: 38,
    justifyContent: "center",
    alignItems: "center",
  },
  saveUrlText: {
    color: OWNER_COLORS.white,
    fontSize: 12,
    fontWeight: "700",
  },
  helperUrl: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
    textAlign: "center",
  },
  footerText: {
    textAlign: "center",
    color: "rgba(250, 246, 240, 0.55)",
    fontSize: 11,
  },
});
