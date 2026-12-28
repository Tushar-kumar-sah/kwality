import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Linking,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useNavigation } from "@react-navigation/native";
import type { CompositeNavigationProp } from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { SERVICE_TIMING, type MenuItem } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { DishCardMobile } from "../components/DishCardMobile";
import { KwalityHeader } from "../components/KwalityHeader";
import { useMobileApp } from "../context/MobileAppContext";
import { KWALITY_COLORS } from "../theme/kwalityTheme";
import type { MainTabParamList, RootStackParamList } from "../types/navigation";

type HomeNav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, "Home">,
  NativeStackNavigationProp<RootStackParamList>
>;

const SPECIALTIES = [
  {
    id: "indian-cuisine",
    title: "Indian Cuisine",
    subtitle: "Slow-simmered curries, clay-oven tandoori & garlic naan.",
    priceTag: "From $13.99",
    img: "/images/curry-naan.jpg",
    category: "North Indian Station",
    bgColors: ["#7E141D", "#4A080E"] as const,
  },
  {
    id: "ice-creams",
    title: "Ice Creams",
    subtitle: "Rose Pistachio, Alphonso Mango, Malai Kulfi & Falooda.",
    priceTag: "From $4.75",
    img: "/images/ice-cream-showcase.jpg",
    category: "Ice Creams",
    bgColors: ["#A6264E", "#590E24"] as const,
  },
  {
    id: "starters",
    title: "Chaat Station",
    subtitle: "Delhi samosa chaat, pav bhaji, wraps, rolls & pakoras.",
    priceTag: "From $4.99",
    img: "/images/chaat-samosa.jpg",
    category: "Chaat Station",
    bgColors: ["#B54E14", "#632707"] as const,
  },
  {
    id: "south-indian",
    title: "South Indian",
    subtitle: "Crispy golden masala dosas with sambar & coconut chutney.",
    priceTag: "From $10.99",
    img: "/images/masala-dosa.jpg",
    category: "South Indian Station",
    bgColors: ["#1B523B", "#0E2B1F"] as const,
  },
];

const PILLARS = [
  { label: "Dine-In", icon: "restaurant", target: "Locations" as const },
  { label: "Takeout", icon: "bag-handle", target: "Menu" as const },
  { label: "Delivery", icon: "bicycle", target: "Order" as const },
  { label: "Catering", icon: "sparkles", target: "Explore" as const },
];

const GUEST_REVIEWS = [
  {
    id: "rev-1",
    customerName: "Simran K. · California Avenue",
    rating: 5,
    comment:
      "Best Paneer Butter Masala and garlic naan in Bakersfield, and finishing dinner with Rose Pistachio ice cream is unbeatable.",
  },
  {
    id: "rev-2",
    customerName: "David R. · Panama Lane",
    rating: 5,
    comment:
      "Crispy Masala Dosa and Royal Kulfi Falooda are phenomenal. Online pickup ordering is super fast and always accurate.",
  },
  {
    id: "rev-3",
    customerName: "Neha M. · Catering Client",
    rating: 5,
    comment:
      "Kwality catered our 200-guest engagement party—their live chaat station and Alphonso Mango ice cream had everyone asking for seconds!",
  },
];

export function HomeScreen() {
  const navigation = useNavigation<HomeNav>();
  const { menuItems, branches, coupons, setOrderType } = useMobileApp();

  const [specIdx, setSpecIdx] = useState(0);
  const [plateTab, setPlateTab] = useState<"all" | "indian" | "ice-cream">(
    "all"
  );
  const plateFade = useRef(new Animated.Value(1)).current;
  const plateScale = useRef(new Animated.Value(1)).current;

  const animateSpecialty = () => {
    plateFade.setValue(0.45);
    plateScale.setValue(0.9);
    Animated.parallel([
      Animated.timing(plateFade, {
        toValue: 1,
        duration: 420,
        useNativeDriver: true,
      }),
      Animated.spring(plateScale, {
        toValue: 1,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();
  };

  useEffect(() => {
    const timer = setInterval(() => {
      setSpecIdx((prev) => (prev + 1) % SPECIALTIES.length);
      animateSpecialty();
    }, 3800);
    return () => clearInterval(timer);
  }, []);

  const currentSpec = SPECIALTIES[specIdx];

  const handlePrevSpec = () => {
    setSpecIdx((prev) => (prev - 1 + SPECIALTIES.length) % SPECIALTIES.length);
    animateSpecialty();
  };

  const handleNextSpec = () => {
    setSpecIdx((prev) => (prev + 1) % SPECIALTIES.length);
    animateSpecialty();
  };

  const plateDishes: MenuItem[] =
    plateTab === "all"
      ? [
          menuItems.find((m) => m.id === "shahi-paneer"),
          menuItems.find((m) => m.id === "butter-chicken"),
          menuItems.find((m) => m.id === "masala-dosa"),
          menuItems.find((m) => m.id === "badshah-falooda"),
        ].filter((m): m is MenuItem => Boolean(m))
      : menuItems.filter((m) => m.section === plateTab).slice(0, 6);

  return (
    <View style={styles.screen}>
      <KwalityHeader />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* 1. Hero Showcase */}
        <View style={styles.heroCard}>
          <Image
            source={resolveMedia("/images/hero-feast.jpg")}
            style={StyleSheet.absoluteFill}
            resizeMode="cover"
          />
          <LinearGradient
            colors={[
              "rgba(36, 5, 8, 0.92)",
              "rgba(56, 8, 13, 0.72)",
              "rgba(56, 8, 13, 0.35)",
            ]}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroOverlay}>
            <Text style={styles.heroEyebrow}>Bakersfield Heritage · Est. 1990</Text>
            <Text style={styles.heroTitle}>
              Authentic Indian{"\n"}Cuisine &amp; Ice Creams
            </Text>
            <Text style={styles.heroSubtitle}>
              Rich North Indian curries, sizzling tandoori, crispy dosas &amp;
              hand-churned artisanal kulfi.
            </Text>
            <View style={styles.heroActions}>
              <TouchableOpacity
                onPress={() => navigation.navigate("Order", { initialMode: "CART" })}
                accessibilityRole="button"
                accessibilityLabel="Order online"
                style={styles.heroPrimaryBtn}
              >
                <Text style={styles.heroPrimaryText}>Order Online</Text>
                <Ionicons name="arrow-forward" size={14} color="#FFF" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => navigation.navigate("Menu")}
                accessibilityRole="button"
                accessibilityLabel="View full menu"
                style={styles.heroSecondaryBtn}
              >
                <Text style={styles.heroSecondaryText}>Full Menu</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>

        {/* 2. 4 Service Pillars */}
        <View style={styles.pillarsRow}>
          {PILLARS.map((p) => (
            <TouchableOpacity
              key={p.label}
              onPress={() => {
                if (p.label === "Delivery") {
                  setOrderType("DELIVERY");
                  navigation.navigate("Order", { initialMode: "CART" });
                } else if (p.label === "Takeout") {
                  setOrderType("PICKUP");
                  navigation.navigate("Menu");
                } else if (p.label === "Catering") {
                  navigation.navigate("Explore", { initialSection: "CATERING" });
                } else {
                  navigation.navigate("Locations");
                }
              }}
              style={styles.pillarTile}
            >
              <View style={styles.pillarIconWrap}>
                <Ionicons
                  name={p.icon as keyof typeof Ionicons.glyphMap}
                  size={18}
                  color={KWALITY_COLORS.red}
                />
              </View>
              <Text style={styles.pillarLabel}>{p.label}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* 3. Transparent Scooter Delivery Highlight */}
        <View style={styles.deliveryHighlightCard}>
          <Image
            source={resolveMedia("/images/kwality-delivery-feature.png")}
            style={styles.deliveryImg}
            resizeMode="contain"
          />
          <Text style={styles.deliveryEyebrow}>Fast Doorstep Delivery</Text>
          <Text style={styles.deliveryHeadline}>
            Fresh From Our Bakersfield Kitchens Straight to Your Door
          </Text>
          <Text style={styles.deliveryCopy}>
            Pickup ready in {SERVICE_TIMING.PICKUP.rangeLabel} · Local delivery
            in {SERVICE_TIMING.DELIVERY.rangeLabel}. Customize spice levels,
            flavors, and naan pairings across California Ave &amp; Panama Ln.
          </Text>
          <TouchableOpacity
            onPress={() => navigation.navigate("Order", { initialMode: "CART" })}
            style={styles.deliveryCta}
          >
            <Text style={styles.deliveryCtaText}>Order Online Now</Text>
            <Ionicons name="arrow-forward" size={14} color="#FFF" />
          </TouchableOpacity>
        </View>

        {/* 4. Interactive Auto-Sliding Our Specialties Stage */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeadingCenter}>Our Specialties</Text>
          <LinearGradient
            colors={[currentSpec.bgColors[0], currentSpec.bgColors[1]]}
            style={styles.specialtiesCard}
          >
            <View style={styles.specTopRow}>
              <Text style={styles.specCounter}>
                [ {specIdx + 1} / {SPECIALTIES.length} ]
              </Text>
              <Text style={styles.specTag}>SIGNATURE CATEGORIES</Text>
            </View>

            <Animated.View
              style={[
                styles.specPlateWrap,
                { opacity: plateFade, transform: [{ scale: plateScale }] },
              ]}
            >
              <Image
                source={resolveMedia(currentSpec.img)}
                style={styles.specPlateImg}
                resizeMode="cover"
              />
            </Animated.View>

            <Text style={styles.specTitle}>{currentSpec.title}</Text>
            <Text style={styles.specSub}>{currentSpec.subtitle}</Text>

            <View style={styles.specBottomRow}>
              <View>
                <Text style={styles.specPrice}>{currentSpec.priceTag}</Text>
                <TouchableOpacity
                  onPress={() =>
                    navigation.navigate("Menu", {
                      initialCategory: currentSpec.category,
                    })
                  }
                  style={styles.specExploreBtn}
                >
                  <Text style={styles.specExploreText}>Explore</Text>
                  <Ionicons
                    name="arrow-forward"
                    size={13}
                    color={KWALITY_COLORS.ink}
                  />
                </TouchableOpacity>
              </View>

              <View style={styles.specArrows}>
                <TouchableOpacity
                  onPress={handlePrevSpec}
                  accessibilityRole="button"
                  accessibilityLabel="Previous specialty"
                  style={styles.arrowCircle}
                >
                  <Ionicons name="arrow-back" size={16} color="#FFF" />
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleNextSpec}
                  accessibilityRole="button"
                  accessibilityLabel="Next specialty"
                  style={styles.arrowCircle}
                >
                  <Ionicons name="arrow-forward" size={16} color="#FFF" />
                </TouchableOpacity>
              </View>
            </View>
          </LinearGradient>
        </View>

        {/* 5. What's on Our Plate (Tabbed Horizontal Reel) */}
        <View style={styles.sectionBlock}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionHeading}>What&apos;s on Our Plate</Text>
            <TouchableOpacity
              onPress={() => navigation.navigate("Menu")}
              accessibilityRole="button"
              accessibilityLabel={`See all ${menuItems.length} menu items`}
            >
              <Text style={styles.linkText}>See All {menuItems.length} →</Text>
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.tabRow}
          >
            {[
              { id: "all", label: "Signature Mix" },
              { id: "indian", label: "Indian Cuisine" },
              { id: "ice-cream", label: "Ice Creams & Kulfi" },
            ].map((t) => {
              const active = plateTab === t.id;
              return (
                <TouchableOpacity
                  key={t.id}
                  onPress={() => setPlateTab(t.id as typeof plateTab)}
                  style={[styles.plateTab, active && styles.plateTabActive]}
                >
                  <Text
                    style={[
                      styles.plateTabText,
                      active && styles.plateTabTextActive,
                    ]}
                  >
                    {t.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalReel}
          >
            {plateDishes.map((item) => (
              <DishCardMobile
                key={item.id}
                item={item}
                compact
                onPress={() =>
                  navigation.navigate("DishDetail", { itemId: item.id })
                }
              />
            ))}
          </ScrollView>
        </View>

        {/* 6. Active Promo Strip */}
        {coupons.filter((c) => c.active).length > 0 ? (
          <View style={styles.promoBanner}>
            <View style={styles.promoHeader}>
              <Ionicons
                name="pricetag"
                size={15}
                color={KWALITY_COLORS.champagne}
              />
              <Text style={styles.promoTitle}>TODAY&apos;S OFFERS</Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={{ gap: 10 }}
            >
              {coupons
                .filter((c) => c.active)
                .map((c) => (
                  <View key={c.id} style={styles.promoChip}>
                    <Text style={styles.promoCode}>{c.code}</Text>
                    <Text style={styles.promoDesc}>{c.description}</Text>
                  </View>
                ))}
            </ScrollView>
          </View>
        ) : null}

        {/* 7. Quick Locations Strip */}
        <View style={styles.sectionBlock}>
          <View style={styles.rowBetween}>
            <Text style={styles.sectionHeading}>Bakersfield Locations</Text>
            <TouchableOpacity onPress={() => navigation.navigate("Locations")}>
              <Text style={styles.linkText}>Directions →</Text>
            </TouchableOpacity>
          </View>

          {branches.map((b) => (
            <View key={b.id} style={styles.branchMiniCard}>
              <View style={{ flex: 1 }}>
                <Text style={styles.branchMiniName}>{b.name}</Text>
                <Text style={styles.branchMiniAddress}>
                  {b.address}, {b.cityStateZip}
                </Text>
                <Text style={styles.branchMiniHours}>{b.hours}</Text>
              </View>
              <TouchableOpacity
                onPress={() =>
                  Linking.openURL(`tel:${b.phone.replace(/[^+\d]/g, "")}`)
                }
                accessibilityRole="button"
                accessibilityLabel={`Call ${b.name}`}
                style={styles.callCircle}
              >
                <Ionicons name="call" size={16} color={KWALITY_COLORS.white} />
              </TouchableOpacity>
            </View>
          ))}
        </View>

        {/* 8. Guest Reviews */}
        <View style={styles.sectionBlock}>
          <Text style={styles.sectionHeading}>Loved in Bakersfield</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.horizontalReel}
          >
            {GUEST_REVIEWS.map((rev) => (
              <View key={rev.id} style={styles.reviewCard}>
                <View style={styles.starsRow}>
                  {Array.from({ length: rev.rating }).map((_, idx) => (
                    <Ionicons
                      key={idx}
                      name="star"
                      size={13}
                      color={KWALITY_COLORS.gold}
                    />
                  ))}
                </View>
                <Text style={styles.reviewComment}>&ldquo;{rev.comment}&rdquo;</Text>
                <Text style={styles.reviewAuthor}>— {rev.customerName}</Text>
              </View>
            ))}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: KWALITY_COLORS.ivory,
  },
  scrollContent: {
    paddingBottom: 140,
  },
  heroCard: {
    height: 310,
    backgroundColor: KWALITY_COLORS.burgundyDark,
    justifyContent: "center",
    overflow: "hidden",
  },
  heroOverlay: {
    paddingHorizontal: 20,
    maxWidth: 330,
    gap: 8,
  },
  heroEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 2,
    textTransform: "uppercase",
    color: KWALITY_COLORS.champagne,
  },
  heroTitle: {
    fontSize: 28,
    fontWeight: "900",
    color: KWALITY_COLORS.white,
    lineHeight: 33,
  },
  heroSubtitle: {
    fontSize: 13,
    color: "rgba(250,246,240,0.9)",
    lineHeight: 19,
  },
  heroActions: {
    flexDirection: "row",
    gap: 10,
    marginTop: 8,
  },
  heroPrimaryBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#B5121B",
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 10,
  },
  heroPrimaryText: {
    color: "#FFF",
    fontSize: 13,
    fontWeight: "800",
  },
  heroSecondaryBtn: {
    borderRadius: 999,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.champagne,
    backgroundColor: "rgba(0,0,0,0.35)",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  heroSecondaryText: {
    color: "#FFF",
    fontSize: 13,
    fontWeight: "700",
  },
  pillarsRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: KWALITY_COLORS.white,
    borderBottomWidth: 1,
    borderBottomColor: KWALITY_COLORS.border,
  },
  pillarTile: {
    alignItems: "center",
    gap: 5,
    flex: 1,
  },
  pillarIconWrap: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    alignItems: "center",
    justifyContent: "center",
  },
  pillarLabel: {
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  deliveryHighlightCard: {
    margin: 16,
    borderRadius: 22,
    backgroundColor: KWALITY_COLORS.cream,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    padding: 16,
    alignItems: "center",
    gap: 8,
  },
  deliveryImg: {
    width: "100%",
    height: 170,
  },
  deliveryEyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
    textTransform: "uppercase",
    color: KWALITY_COLORS.red,
  },
  deliveryHeadline: {
    fontSize: 19,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
    textAlign: "center",
  },
  deliveryCopy: {
    fontSize: 12,
    color: KWALITY_COLORS.muted,
    textAlign: "center",
    lineHeight: 18,
  },
  deliveryCta: {
    marginTop: 4,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: KWALITY_COLORS.red,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  deliveryCtaText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "800",
  },
  sectionBlock: {
    paddingHorizontal: 16,
    marginTop: 18,
    gap: 12,
  },
  sectionHeadingCenter: {
    fontSize: 22,
    fontWeight: "900",
    color: KWALITY_COLORS.burgundy,
    textAlign: "center",
  },
  specialtiesCard: {
    borderRadius: 24,
    padding: 18,
    gap: 10,
  },
  specTopRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  specCounter: {
    fontSize: 11,
    fontWeight: "700",
    color: "rgba(255,255,255,0.8)",
  },
  specTag: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
    color: KWALITY_COLORS.champagne,
  },
  specPlateWrap: {
    alignSelf: "center",
    marginVertical: 8,
    width: 170,
    height: 170,
    borderRadius: 85,
    padding: 6,
    backgroundColor: "rgba(255,255,255,0.18)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.35)",
  },
  specPlateImg: {
    width: "100%",
    height: "100%",
    borderRadius: 80,
  },
  specTitle: {
    fontSize: 24,
    fontWeight: "900",
    color: "#FFF",
    textAlign: "center",
  },
  specSub: {
    fontSize: 12,
    color: "rgba(255,255,255,0.88)",
    textAlign: "center",
    lineHeight: 17,
  },
  specBottomRow: {
    marginTop: 6,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-end",
  },
  specPrice: {
    fontSize: 14,
    fontWeight: "800",
    color: KWALITY_COLORS.champagne,
    marginBottom: 6,
  },
  specExploreBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "#FFF",
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 7,
    alignSelf: "flex-start",
  },
  specExploreText: {
    fontSize: 12,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  specArrows: {
    flexDirection: "row",
    gap: 8,
  },
  arrowCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "rgba(255,255,255,0.16)",
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.3)",
    alignItems: "center",
    justifyContent: "center",
  },
  rowBetween: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  sectionHeading: {
    fontSize: 20,
    fontWeight: "900",
    color: KWALITY_COLORS.ink,
  },
  linkText: {
    fontSize: 12,
    fontWeight: "800",
    color: KWALITY_COLORS.red,
  },
  tabRow: {
    gap: 8,
  },
  plateTab: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 999,
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
  },
  plateTabActive: {
    backgroundColor: KWALITY_COLORS.red,
    borderColor: KWALITY_COLORS.red,
  },
  plateTabText: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  plateTabTextActive: {
    color: "#FFF",
  },
  horizontalReel: {
    gap: 12,
    paddingVertical: 4,
  },
  promoBanner: {
    marginHorizontal: 16,
    marginTop: 18,
    borderRadius: 18,
    backgroundColor: KWALITY_COLORS.burgundyDark,
    padding: 14,
    gap: 10,
  },
  promoHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  promoTitle: {
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.5,
    color: KWALITY_COLORS.champagne,
  },
  promoChip: {
    backgroundColor: "rgba(255,255,255,0.1)",
    borderWidth: 1,
    borderColor: "rgba(234,209,150,0.35)",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  promoCode: {
    fontSize: 13,
    fontWeight: "900",
    color: KWALITY_COLORS.champagne,
  },
  promoDesc: {
    fontSize: 11,
    color: "#FFF",
    marginTop: 2,
  },
  branchMiniCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: KWALITY_COLORS.white,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    padding: 14,
  },
  branchMiniName: {
    fontSize: 14,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  branchMiniAddress: {
    fontSize: 12,
    color: KWALITY_COLORS.muted,
    marginTop: 2,
  },
  branchMiniHours: {
    fontSize: 11,
    fontWeight: "600",
    color: KWALITY_COLORS.red,
    marginTop: 2,
  },
  callCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: KWALITY_COLORS.red,
    alignItems: "center",
    justifyContent: "center",
  },
  reviewCard: {
    width: 245,
    borderRadius: 16,
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    padding: 14,
    gap: 8,
  },
  starsRow: {
    flexDirection: "row",
    gap: 3,
  },
  reviewComment: {
    fontSize: 12,
    color: KWALITY_COLORS.ink,
    lineHeight: 17,
  },
  reviewAuthor: {
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.muted,
  },
});
