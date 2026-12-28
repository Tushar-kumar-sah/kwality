import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  LayoutAnimation,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  UIManager,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  useFocusEffect,
  useNavigation,
  useRoute,
  type CompositeNavigationProp,
  type RouteProp,
} from "@react-navigation/native";
import type { BottomTabNavigationProp } from "@react-navigation/bottom-tabs";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import {
  ALLERGEN_DISCLAIMER,
  MENU_CATEGORIES,
  type MenuItem,
} from "@kwality/shared";
import { DishCardMobile } from "../components/DishCardMobile";
import { KwalityHeader } from "../components/KwalityHeader";
import { useMobileApp } from "../context/MobileAppContext";
import { getCategoryTheme, KWALITY_COLORS } from "../theme/kwalityTheme";
import type { MainTabParamList, RootStackParamList } from "../types/navigation";

type MenuNav = CompositeNavigationProp<
  BottomTabNavigationProp<MainTabParamList, "Menu">,
  NativeStackNavigationProp<RootStackParamList>
>;

if (
  Platform.OS === "android" &&
  UIManager.setLayoutAnimationEnabledExperimental
) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

export function MenuScreen() {
  const navigation = useNavigation<MenuNav>();
  const route = useRoute<RouteProp<MainTabParamList, "Menu">>();
  const { menuItems, branchId } = useMobileApp();

  const [category, setCategory] = useState<string>(
    route.params?.initialCategory ?? "All"
  );
  const [diet, setDiet] = useState<"ALL" | "VEG" | "NON_VEG">("ALL");
  const [search, setSearch] = useState("");
  const [collapsedSections, setCollapsedSections] = useState<
    Record<string, boolean>
  >({});
  const [revealTick, setRevealTick] = useState(0);

  const feedOpacity = useRef(new Animated.Value(0)).current;
  const feedTranslateY = useRef(new Animated.Value(20)).current;
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);

  const playSectionOpenAnimation = useCallback(() => {
    feedOpacity.setValue(0);
    feedTranslateY.setValue(18);
    Animated.parallel([
      Animated.timing(feedOpacity, {
        toValue: 1,
        duration: 340,
        useNativeDriver: true,
      }),
      Animated.spring(feedTranslateY, {
        toValue: 0,
        speed: 18,
        bounciness: 6,
        useNativeDriver: true,
      }),
    ]).start();
    setRevealTick((t) => t + 1);
  }, [feedOpacity, feedTranslateY]);

  useFocusEffect(
    useCallback(() => {
      playSectionOpenAnimation();
    }, [playSectionOpenAnimation])
  );

  useEffect(() => {
    if (route.params?.initialCategory) {
      setCategory(route.params.initialCategory);
      playSectionOpenAnimation();
    }
  }, [route.params?.initialCategory, playSectionOpenAnimation]);

  const handleSelectCategory = (cat: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCategory(cat);
    setCollapsedSections({});
    scrollRef.current?.scrollTo({ y: 0, animated: true });
    playSectionOpenAnimation();
  };

  const handleToggleSection = (catName: string) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setCollapsedSections((prev) => ({
      ...prev,
      [catName]: !prev[catName],
    }));
  };

  const filtered = useMemo(() => {
    return menuItems.filter((item) => {
      if (!item.availableBranches.includes(branchId)) return false;
      if (category !== "All" && item.category !== category) return false;
      if (diet === "VEG" && !item.isVegetarian) return false;
      if (diet === "NON_VEG" && item.isVegetarian) return false;
      if (
        search.trim() &&
        !item.name.toLowerCase().includes(search.toLowerCase()) &&
        !item.description.toLowerCase().includes(search.toLowerCase()) &&
        !item.category.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      return true;
    });
  }, [menuItems, branchId, category, diet, search]);

  const sections = useMemo(() => {
    const groups: { category: string; items: MenuItem[] }[] = [];
    const order = MENU_CATEGORIES.filter((c) => c !== "All");

    for (const cat of order) {
      const catItems = filtered.filter((m) => m.category === cat);
      if (catItems.length > 0) {
        groups.push({ category: cat, items: catItems });
      }
    }

    const extraCats = Array.from(
      new Set(
        filtered
          .map((m) => m.category)
          .filter((c) => !order.includes(c as (typeof order)[number]))
      )
    );
    for (const extra of extraCats) {
      groups.push({
        category: extra,
        items: filtered.filter((m) => m.category === extra),
      });
    }
    return groups;
  }, [filtered]);

  return (
    <View style={styles.screen}>
      <KwalityHeader title="Menu" />

      {/* Search & Diet Controls */}
      <View style={styles.filterHeader}>
        <View style={styles.searchRow}>
          <View style={styles.searchBox}>
            <Ionicons name="search" size={16} color={KWALITY_COLORS.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              accessibilityLabel="Search menu dishes"
              placeholder="Search curries, chaats, biryani, kulfi..."
              placeholderTextColor={KWALITY_COLORS.muted}
              style={styles.searchInput}
            />
            {search.length > 0 ? (
              <TouchableOpacity
                onPress={() => setSearch("")}
                accessibilityRole="button"
                accessibilityLabel="Clear menu search"
              >
                <Ionicons
                  name="close-circle"
                  size={16}
                  color={KWALITY_COLORS.muted}
                />
              </TouchableOpacity>
            ) : null}
          </View>
        </View>

        <View style={styles.dietAndCountRow}>
          <View style={styles.dietGroup}>
            {(["ALL", "VEG", "NON_VEG"] as const).map((d) => {
              const active = diet === d;
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => setDiet(d)}
                  accessibilityRole="button"
                  accessibilityLabel={
                    d === "ALL"
                      ? "Show all dishes"
                      : d === "VEG"
                      ? "Show vegetarian dishes only"
                      : "Show non-vegetarian dishes only"
                  }
                  accessibilityState={{ selected: active }}
                  style={[
                    styles.dietChip,
                    active && {
                      backgroundColor:
                        d === "VEG"
                          ? KWALITY_COLORS.vegGreen
                          : d === "NON_VEG"
                          ? KWALITY_COLORS.red
                          : KWALITY_COLORS.ink,
                    },
                  ]}
                >
                  <Text
                    style={[styles.dietText, active && styles.dietTextActive]}
                  >
                    {d === "ALL" ? "All" : d === "VEG" ? "Veg" : "Non-Veg"}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={styles.countText}>
            {filtered.length} {filtered.length === 1 ? "dish" : "dishes"}
          </Text>
        </View>

        {/* Horizontal Color-Coded Category Pills */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.categoryScroll}
        >
          {MENU_CATEGORIES.map((cat) => {
            const theme = getCategoryTheme(cat);
            const active = category === cat;
            const pillColor = cat === "All" ? KWALITY_COLORS.red : theme.pillHex;

            return (
              <TouchableOpacity
                key={cat}
                onPress={() => handleSelectCategory(cat)}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityLabel={`Filter by ${cat}`}
                accessibilityState={{ selected: active }}
                style={[
                  styles.catPill,
                  active && {
                    backgroundColor: pillColor,
                    borderColor: pillColor,
                    transform: [{ scale: 1.04 }],
                  },
                ]}
              >
                {cat !== "All" ? (
                  <View
                    style={[
                      styles.catDot,
                      {
                        backgroundColor: active ? "#FFFFFF" : pillColor,
                      },
                    ]}
                  />
                ) : null}
                <Text
                  style={[styles.catText, active && styles.catTextActive]}
                >
                  {cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      {/* Section-Wise Menu Feed */}
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.sectionsContainer}
      >
        <View style={styles.allergenBanner}>
          <Ionicons
            name="information-circle-outline"
            size={15}
            color="#9A3412"
          />
          <Text style={styles.allergenBannerText}>{ALLERGEN_DISCLAIMER}</Text>
        </View>

        {sections.length === 0 ? (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyTitle}>No dishes found</Text>
            <Text style={styles.emptySub}>
              Try clearing your search or switching category filters.
            </Text>
            <TouchableOpacity
              onPress={() => {
                handleSelectCategory("All");
                setDiet("ALL");
                setSearch("");
              }}
              style={styles.resetBtn}
            >
              <Text style={styles.resetBtnText}>Reset Filters</Text>
            </TouchableOpacity>
          </View>
        ) : (
          <Animated.View
            style={{
              opacity: feedOpacity,
              transform: [{ translateY: feedTranslateY }],
            }}
          >
            {sections.map((sec, sIdx) => {
              const theme = getCategoryTheme(sec.category);
              const isCollapsed = Boolean(collapsedSections[sec.category]);
              return (
                <View
                  key={sec.category}
                  style={[styles.sectionBand, { backgroundColor: theme.bg }]}
                >
                  <TouchableOpacity
                    activeOpacity={0.8}
                    onPress={() => handleToggleSection(sec.category)}
                    accessibilityRole="button"
                    accessibilityLabel={`${isCollapsed ? "Expand" : "Collapse"} ${sec.category} section`}
                    accessibilityState={{ expanded: !isCollapsed }}
                    style={styles.sectionHeader}
                  >
                    <View style={styles.sectionHeaderTop}>
                      <Text
                        style={[styles.sectionBadge, { color: theme.accent }]}
                      >
                        {String(sIdx + 1).padStart(2, "0")} ·{" "}
                        {sec.category.toUpperCase()}
                      </Text>
                      <View
                        style={[
                          styles.sectionTogglePill,
                          {
                            borderColor: theme.isDark
                              ? "rgba(255,255,255,0.22)"
                              : KWALITY_COLORS.border,
                          },
                        ]}
                      >
                        <Text
                          style={[
                            styles.sectionToggleText,
                            { color: theme.accent },
                          ]}
                        >
                          {isCollapsed ? "Open" : "Hide"}
                        </Text>
                        <Ionicons
                          name={isCollapsed ? "chevron-down" : "chevron-up"}
                          size={13}
                          color={theme.accent}
                        />
                      </View>
                    </View>
                    <Text style={[styles.sectionTitle, { color: theme.text }]}>
                      {theme.subtitle}
                    </Text>
                    <Text style={[styles.sectionCount, { color: theme.muted }]}>
                      {sec.items.length}{" "}
                      {sec.items.length === 1 ? "dish" : "dishes"}
                    </Text>
                  </TouchableOpacity>

                  {!isCollapsed ? (
                    <View style={styles.cardsColumn}>
                      {sec.items.map((item, itemIdx) => (
                        <DishCardMobile
                          key={item.id}
                          item={item}
                          theme={theme}
                          index={sIdx === 0 ? itemIdx : 6}
                          revealKey={revealTick}
                          onPress={() =>
                            navigation.navigate("DishDetail", { itemId: item.id })
                          }
                        />
                      ))}
                    </View>
                  ) : null}
                </View>
              );
            })}
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: KWALITY_COLORS.ivory,
  },
  filterHeader: {
    backgroundColor: KWALITY_COLORS.ivory,
    borderBottomWidth: 1,
    borderBottomColor: KWALITY_COLORS.border,
    paddingTop: 10,
    paddingBottom: 10,
    gap: 9,
  },
  searchRow: {
    paddingHorizontal: 16,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: KWALITY_COLORS.ink,
    padding: 0,
  },
  dietAndCountRow: {
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  dietGroup: {
    flexDirection: "row",
    gap: 6,
  },
  dietChip: {
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  dietText: {
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  dietTextActive: {
    color: KWALITY_COLORS.white,
  },
  countText: {
    fontSize: 11,
    fontWeight: "700",
    color: KWALITY_COLORS.muted,
  },
  categoryScroll: {
    paddingHorizontal: 16,
    gap: 8,
  },
  catPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
  catDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  catText: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  catTextActive: {
    color: KWALITY_COLORS.white,
  },
  sectionsContainer: {
    paddingBottom: 140,
  },
  allergenBanner: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FED7AA",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 9,
  },
  allergenBannerText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: "#7C2D12",
  },
  sectionBand: {
    paddingHorizontal: 16,
    paddingVertical: 22,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(0,0,0,0.08)",
    gap: 14,
  },
  sectionHeader: {
    gap: 3,
  },
  sectionHeaderTop: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionTogglePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderWidth: 1,
    borderRadius: 999,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  sectionToggleText: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 0.8,
  },
  sectionBadge: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
  },
  sectionTitle: {
    fontSize: 21,
    fontWeight: "900",
    lineHeight: 26,
  },
  sectionCount: {
    fontSize: 11,
    fontWeight: "600",
  },
  cardsColumn: {
    gap: 14,
  },
  emptyCard: {
    margin: 24,
    padding: 24,
    borderRadius: 20,
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    alignItems: "center",
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  emptySub: {
    fontSize: 12,
    color: KWALITY_COLORS.muted,
    textAlign: "center",
  },
  resetBtn: {
    marginTop: 6,
    backgroundColor: KWALITY_COLORS.red,
    borderRadius: 999,
    paddingHorizontal: 18,
    paddingVertical: 9,
  },
  resetBtnText: {
    color: "#FFF",
    fontSize: 12,
    fontWeight: "800",
  },
});
