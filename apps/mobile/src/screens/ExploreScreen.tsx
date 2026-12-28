import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useRoute, type RouteProp } from "@react-navigation/native";
import { ALLERGEN_DISCLAIMER, KWALITY_SUPPORT_EMAIL } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { KwalityHeader } from "../components/KwalityHeader";
import { useMobileApp } from "../context/MobileAppContext";
import { KWALITY_COLORS } from "../theme/kwalityTheme";
import type { MainTabParamList } from "../types/navigation";

const ABOUT_POSTERS = [
  { id: 1, path: "/images/about-gallery/kwality-showcase-10.jpg", title: "A Celebration of Indian Flavors" },
  { id: 2, path: "/images/about-gallery/kwality-showcase-1.jpg", title: "Weekend Live Indian Music" },
  { id: 3, path: "/images/about-gallery/kwality-showcase-2.jpg", title: "Authentic North Indian Classics" },
  { id: 4, path: "/images/about-gallery/kwality-showcase-4.jpg", title: "Live Music & Signature Thali" },
  { id: 5, path: "/images/about-gallery/kwality-showcase-8.jpg", title: "Bold Indo-Chinese Specials" },
  { id: 6, path: "/images/about-gallery/kwality-showcase-9.jpg", title: "Aromatic Chicken Dum Biryani" },
  { id: 7, path: "/images/about-gallery/kwality-showcase-6.jpg", title: "Royal Shahi Paneer" },
  { id: 8, path: "/images/about-gallery/kwality-showcase-3.jpg", title: "Bakersfield Event Catering" },
  { id: 9, path: "/images/about-gallery/kwality-showcase-11.jpg", title: "Weekend Tunes & Plates" },
  { id: 10, path: "/images/about-gallery/kwality-showcase-5.jpg", title: "Veg Grill Sandwich" },
  { id: 11, path: "/images/about-gallery/kwality-showcase-7.jpg", title: "Shahi Paneer with Naan" },
];

type PolicyKey = "privacy" | "terms" | "refund" | "contact";

const POLICY_DOCS: Record<
  PolicyKey,
  { title: string; body: string[] }
> = {
  privacy: {
    title: "Privacy Policy",
    body: [
      "Last updated: December 20, 2026.",
      "We collect only the contact details, delivery address, and order items required to prepare, fulfill, and support your direct orders.",
      "Payments are processed securely by Stripe; card numbers are never stored on our servers. We use Google Maps/OpenStreetMap for address lookup and delivery zones, and Supabase/Firebase for real-time order updates and notifications.",
      `We never sell personal information. For privacy requests, contact ${KWALITY_SUPPORT_EMAIL}.`,
    ],
  },
  terms: {
    title: "Terms & Conditions",
    body: [
      "Last updated: December 20, 2026.",
      "Prices are listed in USD and exclude applicable California sales tax (8.25%) and delivery fees ($3.99 within 8 miles of either Bakersfield branch).",
      "Menu dishes, 16oz/32oz portions, and creamery flavors are subject to daily availability. Include apartment/suite numbers and gate codes in delivery fields.",
      ALLERGEN_DISCLAIMER,
    ],
  },
  refund: {
    title: "Refund / Cancellation Policy",
    body: [
      "Last updated: December 20, 2026.",
      "Please call California Ave (+1 661-447-4088) or Panama Ln (+1 661-501-1317) immediately to cancel before cooking begins for a full refund.",
      "For missing or incorrect items on direct orders, contact the fulfilling branch within 2 hours or use the 'Need help with this order?' form inside Order Tracker.",
      "Catering orders canceled 48+ hours prior qualify for a full deposit refund.",
    ],
  },
  contact: {
    title: "Contact Kwality Bakersfield",
    body: [
      "California Ave: 5625 California Ave, Suite 200, Bakersfield, CA 93309 · +1 661-447-4088 (11:00 AM – 10:00 PM daily)",
      "Panama Lane: 3541 Panama Ln #100, Bakersfield, CA 93313 · +1 661-501-1317 (11:00 AM – 10:30 PM daily)",
      `Email: ${KWALITY_SUPPORT_EMAIL}`,
    ],
  },
};

export function ExploreScreen() {
  const route = useRoute<RouteProp<MainTabParamList, "Explore">>();
  const { apiBaseUrl, branchId } = useMobileApp();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const cateringYRef = useRef<number>(0);

  const [posterIdx, setPosterIdx] = useState<number | null>(null);
  const [activePolicy, setActivePolicy] = useState<PolicyKey | null>(null);

  // Catering inquiry state
  const [catName, setCatName] = useState("");
  const [catPhone, setCatPhone] = useState("");
  const [catEmail, setCatEmail] = useState("");
  const [catEvent, setCatEvent] = useState("");
  const [catDate, setCatDate] = useState("");
  const [catGuests, setCatGuests] = useState("50");
  const [catNotes, setCatNotes] = useState("");
  const [catSent, setCatSent] = useState(false);
  const [catError, setCatError] = useState<string | null>(null);
  const [catSubmitting, setCatSubmitting] = useState(false);

  useEffect(() => {
    if (route.params?.initialSection === "CATERING") {
      const t = setTimeout(() => {
        scrollRef.current?.scrollTo({
          y: Math.max(0, cateringYRef.current - 12),
          animated: true,
        });
      }, 150);
      return () => clearTimeout(t);
    }
    if (route.params?.initialSection === "GALLERY") {
      scrollRef.current?.scrollTo({ y: 0, animated: true });
    }
  }, [route.params?.initialSection]);

  const submitCatering = async () => {
    if (catSubmitting) return;
    if (!catName.trim() || catPhone.replace(/\D/g, "").length < 10) {
      setCatError("Please enter your full name and a valid 10-digit phone number.");
      return;
    }
    setCatError(null);
    setCatSubmitting(true);
    try {
      const res = await fetch(`${apiBaseUrl}/api/catering`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          customerName: catName.trim(),
          phone: catPhone.trim(),
          email: catEmail.trim(),
          eventType: catEvent.trim() || "Family Celebration",
          eventDate: catDate.trim(),
          guestCount: Number(catGuests) || 50,
          notes: catNotes.trim(),
          branchId,
        }),
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        setCatError(d.error || "Unable to submit catering enquiry right now. Please call us directly.");
        return;
      }
      setCatSent(true);
    } catch {
      setCatError("Network error. Please check your connection or call our Bakersfield locations.");
    } finally {
      setCatSubmitting(false);
    }
  };

  return (
    <View style={styles.screen}>
      <KwalityHeader title="Explore" />

      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scrollContent}
      >
        {/* About Kwality & Gallery Posters */}
        <View style={styles.section}>
          <Text style={styles.eyebrow}>About Kwality Bakersfield</Text>
          <Text style={styles.title}>Flavors, Music &amp; Community</Text>
          <Text style={styles.subtitle}>
            Tap any poster from our Weekend Live Music nights, Signature Thalis,
            and Catering events to preview full screen.
          </Text>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.posterStrip}
          >
            {ABOUT_POSTERS.map((p, idx) => (
              <TouchableOpacity
                key={p.id}
                onPress={() => setPosterIdx(idx)}
                style={styles.posterCard}
              >
                <Image
                  source={resolveMedia(p.path)}
                  style={styles.posterImg}
                  resizeMode="cover"
                />
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>

        {/* Catering Inquiry Card */}
        <View
          onLayout={(e) => {
            cateringYRef.current = e.nativeEvent.layout.y;
          }}
          style={styles.card}
        >
          <Text style={styles.cardEyebrow}>Weddings · Corporate · Parties</Text>
          <Text style={styles.cardTitle}>Request Catering Quote</Text>
          {catSent ? (
            <View style={styles.sentBox}>
              <Ionicons name="checkmark-circle" size={34} color="#15803D" />
              <Text style={styles.sentTitle}>Catering Request Sent!</Text>
              <Text style={styles.sentSub}>
                Our Bakersfield catering coordinator will reach out shortly.
              </Text>
              <TouchableOpacity
                onPress={() => setCatSent(false)}
                style={styles.resetLink}
              >
                <Text style={styles.resetLinkText}>Send Another Request</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <>
              <TextInput
                value={catName}
                onChangeText={setCatName}
                accessibilityLabel="Full name for catering enquiry"
                placeholder="Your Full Name *"
                placeholderTextColor={KWALITY_COLORS.muted}
                style={styles.input}
              />
              <TextInput
                value={catPhone}
                onChangeText={setCatPhone}
                accessibilityLabel="Phone number for catering enquiry"
                placeholder="Phone Number *"
                keyboardType="phone-pad"
                placeholderTextColor={KWALITY_COLORS.muted}
                style={styles.input}
              />
              <TextInput
                value={catEmail}
                onChangeText={setCatEmail}
                accessibilityLabel="Email address for catering enquiry"
                placeholder="Email Address"
                keyboardType="email-address"
                autoCapitalize="none"
                placeholderTextColor={KWALITY_COLORS.muted}
                style={styles.input}
              />
              <View style={styles.rowGap}>
                <TextInput
                  value={catEvent}
                  onChangeText={setCatEvent}
                  accessibilityLabel="Event type"
                  placeholder="Event Type"
                  placeholderTextColor={KWALITY_COLORS.muted}
                  style={[styles.input, { flex: 1 }]}
                />
                <TextInput
                  value={catGuests}
                  onChangeText={setCatGuests}
                  accessibilityLabel="Estimated guest count"
                  placeholder="Guests"
                  keyboardType="numeric"
                  placeholderTextColor={KWALITY_COLORS.muted}
                  style={[styles.input, { width: 90 }]}
                />
              </View>
              <TextInput
                value={catDate}
                onChangeText={setCatDate}
                accessibilityLabel="Preferred event date"
                placeholder="Event Date (optional, e.g. Jan 18, 2027)"
                placeholderTextColor={KWALITY_COLORS.muted}
                style={styles.input}
              />
              <TextInput
                value={catNotes}
                onChangeText={setCatNotes}
                accessibilityLabel="Menu notes and dietary requests"
                placeholder="Menu preferences, dietary notes, or live chaat/kulfi counter..."
                placeholderTextColor={KWALITY_COLORS.muted}
                multiline
                style={[styles.input, { minHeight: 68, textAlignVertical: "top" }]}
              />
              {catError ? (
                <Text accessibilityRole="alert" style={styles.catErrorText}>
                  {catError}
                </Text>
              ) : null}
              <TouchableOpacity
                onPress={submitCatering}
                disabled={catSubmitting}
                accessibilityRole="button"
                accessibilityLabel="Submit catering enquiry"
                style={styles.submitBtn}
              >
                {catSubmitting ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <Text style={styles.submitBtnText}>
                    Submit Catering Enquiry
                  </Text>
                )}
              </TouchableOpacity>
            </>
          )}
        </View>

        {/* Policies & Support Links */}
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Policies &amp; Support</Text>
          {(
            [
              { key: "privacy", label: "Privacy Policy" },
              { key: "terms", label: "Terms & Conditions" },
              { key: "refund", label: "Refund / Cancellation Policy" },
              { key: "contact", label: "Contact Us" },
            ] as const
          ).map((item) => (
            <TouchableOpacity
              key={item.key}
              onPress={() => setActivePolicy(item.key)}
              style={styles.policyRow}
            >
              <Text style={styles.policyLabel}>{item.label}</Text>
              <Ionicons
                name="chevron-forward"
                size={16}
                color={KWALITY_COLORS.muted}
              />
            </TouchableOpacity>
          ))}
        </View>

        {/* Social & Attribution Footer */}
        <View style={styles.footerBox}>
          <View style={styles.socialRow}>
            <TouchableOpacity
              onPress={() =>
                Linking.openURL(
                  "https://www.instagram.com/kwality_indian_cuisine?avpt=djRhcTNzN2YzMWtq"
                )
              }
              style={styles.socialBtn}
            >
              <Ionicons name="logo-instagram" size={18} color="#FFF" />
              <Text style={styles.socialText}>Instagram</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                Linking.openURL("https://www.facebook.com/share/1CfwzCDbdS/")
              }
              style={styles.socialBtn}
            >
              <Ionicons name="logo-facebook" size={18} color="#FFF" />
              <Text style={styles.socialText}>Facebook</Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            onPress={() => Linking.openURL("https://risings.digital/")}
          >
            <Text style={styles.poweredBy}>
              Powered by{" "}
              <Text style={styles.poweredBrand}>RISINGS DIGITAL</Text>
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* Gallery Poster Lightbox */}
      <Modal
        visible={posterIdx !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPosterIdx(null)}
      >
        <View style={styles.lightbox}>
          <TouchableOpacity
            onPress={() => setPosterIdx(null)}
            accessibilityRole="button"
            accessibilityLabel="Close image preview"
            style={styles.closeLightBtn}
          >
            <Ionicons name="close" size={24} color="#FFF" />
          </TouchableOpacity>
          {posterIdx !== null ? (
            <>
              <Image
                source={resolveMedia(ABOUT_POSTERS[posterIdx].path)}
                style={styles.lightboxImg}
                resizeMode="contain"
              />
              <Text style={styles.lightboxTitle}>
                {ABOUT_POSTERS[posterIdx].title} ({posterIdx + 1}/
                {ABOUT_POSTERS.length})
              </Text>
            </>
          ) : null}
        </View>
      </Modal>

      {/* Policy Modal */}
      <Modal
        visible={activePolicy !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setActivePolicy(null)}
      >
        <View style={styles.policyModalBg}>
          <View style={styles.policySheet}>
            <View style={styles.policyModalHeader}>
              <Text style={styles.policyModalTitle}>
                {activePolicy ? POLICY_DOCS[activePolicy].title : ""}
              </Text>
              <TouchableOpacity
                onPress={() => setActivePolicy(null)}
                accessibilityRole="button"
                accessibilityLabel="Close policy dialog"
              >
                <Ionicons name="close" size={22} color={KWALITY_COLORS.ink} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={{ gap: 12, paddingVertical: 8 }}>
              {activePolicy
                ? POLICY_DOCS[activePolicy].body.map((para, i) => (
                    <Text key={i} style={styles.policyPara}>
                      {para}
                    </Text>
                  ))
                : null}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: KWALITY_COLORS.ivory,
  },
  scrollContent: {
    padding: 16,
    gap: 18,
    paddingBottom: 140,
  },
  section: {
    gap: 6,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: KWALITY_COLORS.red,
  },
  title: {
    fontSize: 24,
    fontWeight: "900",
    color: KWALITY_COLORS.ink,
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 18,
    color: KWALITY_COLORS.muted,
  },
  posterStrip: {
    gap: 12,
    paddingTop: 10,
  },
  posterCard: {
    width: 170,
    height: 215,
    borderRadius: 16,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    backgroundColor: KWALITY_COLORS.white,
  },
  posterImg: {
    width: "100%",
    height: "100%",
  },
  card: {
    backgroundColor: KWALITY_COLORS.white,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    padding: 16,
    gap: 10,
  },
  cardEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.5,
    color: KWALITY_COLORS.red,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: KWALITY_COLORS.ink,
  },
  input: {
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 13,
    color: KWALITY_COLORS.ink,
  },
  rowGap: {
    flexDirection: "row",
    gap: 8,
  },
  submitBtn: {
    backgroundColor: KWALITY_COLORS.red,
    borderRadius: 999,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 4,
  },
  catErrorText: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.red,
  },
  submitBtnText: {
    color: "#FFF",
    fontSize: 13,
    fontWeight: "800",
  },
  sentBox: {
    alignItems: "center",
    paddingVertical: 16,
    gap: 6,
  },
  sentTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  sentSub: {
    fontSize: 12,
    color: KWALITY_COLORS.muted,
    textAlign: "center",
  },
  resetLink: {
    marginTop: 6,
  },
  resetLinkText: {
    fontSize: 12,
    fontWeight: "800",
    color: KWALITY_COLORS.red,
  },
  policyRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: KWALITY_COLORS.cream,
  },
  policyLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: KWALITY_COLORS.ink,
  },
  footerBox: {
    backgroundColor: KWALITY_COLORS.burgundyDark,
    borderRadius: 20,
    padding: 18,
    alignItems: "center",
    gap: 12,
  },
  socialRow: {
    flexDirection: "row",
    gap: 12,
  },
  socialBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(255,255,255,0.12)",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  socialText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "700",
  },
  poweredBy: {
    color: "rgba(255,255,255,0.72)",
    fontSize: 12,
  },
  poweredBrand: {
    color: KWALITY_COLORS.gold,
    fontWeight: "800",
  },
  lightbox: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.92)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  closeLightBtn: {
    position: "absolute",
    top: 48,
    right: 20,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.2)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 10,
  },
  lightboxImg: {
    width: "100%",
    height: "75%",
  },
  lightboxTitle: {
    marginTop: 14,
    color: KWALITY_COLORS.champagne,
    fontSize: 14,
    fontWeight: "800",
  },
  policyModalBg: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.5)",
    justifyContent: "flex-end",
  },
  policySheet: {
    maxHeight: "75%",
    backgroundColor: KWALITY_COLORS.ivory,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
  },
  policyModalHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingBottom: 10,
    borderBottomWidth: 1,
    borderBottomColor: KWALITY_COLORS.border,
  },
  policyModalTitle: {
    fontSize: 18,
    fontWeight: "900",
    color: KWALITY_COLORS.ink,
  },
  policyPara: {
    fontSize: 14,
    lineHeight: 21,
    color: KWALITY_COLORS.muted,
  },
});
