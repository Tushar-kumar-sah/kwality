import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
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
  useNavigation,
  useRoute,
  type RouteProp,
} from "@react-navigation/native";
import type { NativeStackNavigationProp } from "@react-navigation/native-stack";
import type { SpiceLevel } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { useMobileApp } from "../context/MobileAppContext";
import { KWALITY_COLORS } from "../theme/kwalityTheme";
import type { RootStackParamList } from "../types/navigation";

const SPICE_LEVELS: SpiceLevel[] = ["Mild", "Medium", "Hot", "Extra Hot"];

export function DishDetailScreen() {
  const navigation =
    useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "DishDetail">>();
  const { menuItems, addToCart, favorites, toggleFavorite } = useMobileApp();

  const item = menuItems.find((m) => m.id === route.params.itemId);

  const [selectedVariation, setSelectedVariation] = useState(
    item?.variations?.[0]?.id ?? ""
  );
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [spiceLevel, setSpiceLevel] = useState<SpiceLevel>("Medium");
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState("");
  const [justAdded, setJustAdded] = useState(false);

  const heroScale = useRef(new Animated.Value(0.92)).current;
  const contentOpacity = useRef(new Animated.Value(0)).current;
  const contentY = useRef(new Animated.Value(24)).current;
  const addScale = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    heroScale.setValue(0.92);
    contentOpacity.setValue(0);
    contentY.setValue(24);
    Animated.parallel([
      Animated.spring(heroScale, {
        toValue: 1,
        speed: 16,
        bounciness: 6,
        useNativeDriver: true,
      }),
      Animated.timing(contentOpacity, {
        toValue: 1,
        duration: 320,
        useNativeDriver: true,
      }),
      Animated.spring(contentY, {
        toValue: 0,
        speed: 18,
        bounciness: 5,
        useNativeDriver: true,
      }),
    ]).start();
  }, [item?.id, heroScale, contentOpacity, contentY]);

  if (!item) {
    return (
      <SafeAreaView style={styles.notFoundWrap}>
        <Text style={styles.notFoundText}>Dish not found.</Text>
        <TouchableOpacity
          onPress={() => navigation.goBack()}
          style={styles.backPill}
        >
          <Text style={styles.backPillText}>Go Back</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const variationObj = item.variations?.find((v) => v.id === selectedVariation);
  const addonsTotal = (item.addons ?? [])
    .filter((a) => selectedAddons.includes(a.name))
    .reduce((sum, a) => sum + a.price, 0);
  const unitPrice = item.price + (variationObj?.priceDelta ?? 0) + addonsTotal;
  const lineTotal = unitPrice * quantity;
  const isFav = favorites.includes(item.id);

  const toggleAddon = (name: string) => {
    setSelectedAddons((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const handleAdd = () => {
    Animated.sequence([
      Animated.timing(addScale, {
        toValue: 0.94,
        duration: 75,
        useNativeDriver: true,
      }),
      Animated.spring(addScale, {
        toValue: 1,
        speed: 24,
        bounciness: 9,
        useNativeDriver: true,
      }),
    ]).start();

    addToCart({
      menuItem: item,
      quantity,
      unitPrice,
      variation: variationObj?.name,
      addons: selectedAddons,
      spiceLevel: item.supportsSpiceLevel ? spiceLevel : undefined,
      specialInstructions: instructions.trim() || undefined,
    });
    setJustAdded(true);
    setTimeout(() => {
      setJustAdded(false);
      navigation.goBack();
    }, 650);
  };

  return (
    <SafeAreaView edges={["top", "bottom"]} style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero Dish Photo */}
        <View style={styles.heroWrap}>
          <Animated.Image
            source={resolveMedia(item.image)}
            style={[styles.heroImg, { transform: [{ scale: heroScale }] }]}
            resizeMode="contain"
          />
          <TouchableOpacity
            onPress={() => navigation.goBack()}
            style={styles.topBtnLeft}
          >
            <Ionicons name="arrow-back" size={20} color={KWALITY_COLORS.ink} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => toggleFavorite(item.id)}
            style={styles.topBtnRight}
          >
            <Ionicons
              name={isFav ? "heart" : "heart-outline"}
              size={20}
              color={isFav ? KWALITY_COLORS.red : KWALITY_COLORS.ink}
            />
          </TouchableOpacity>
        </View>

        <Animated.View
          style={[
            styles.content,
            {
              opacity: contentOpacity,
              transform: [{ translateY: contentY }],
            },
          ]}
        >
          <View style={styles.metaRow}>
            <Text style={styles.categoryTag}>{item.category}</Text>
            <View style={styles.vegPill}>
              <View
                style={[
                  styles.vegDot,
                  {
                    backgroundColor: item.isVegetarian
                      ? KWALITY_COLORS.vegGreen
                      : KWALITY_COLORS.red,
                  },
                ]}
              />
              <Text
                style={[
                  styles.vegLabel,
                  {
                    color: item.isVegetarian
                      ? KWALITY_COLORS.vegGreen
                      : KWALITY_COLORS.red,
                  },
                ]}
              >
                {item.isVegetarian ? "Vegetarian" : "Non-Vegetarian"}
              </Text>
            </View>
          </View>

          <Text style={styles.title}>{item.name}</Text>
          <Text style={styles.price}>${item.price.toFixed(2)}</Text>
          <Text style={styles.description}>{item.description}</Text>

          {/* Variations (16 oz / 32 oz / Scoops) */}
          {item.variations && item.variations.length > 0 ? (
            <View style={styles.group}>
              <Text style={styles.groupLabel}>Select Portion / Size</Text>
              <View style={styles.chipWrap}>
                {item.variations.map((v) => {
                  const active = selectedVariation === v.id;
                  return (
                    <TouchableOpacity
                      key={v.id}
                      onPress={() => setSelectedVariation(v.id)}
                      style={[styles.optionChip, active && styles.optionActive]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          active && styles.optionTextActive,
                        ]}
                      >
                        {v.name}{" "}
                        {v.priceDelta > 0
                          ? `(+$${v.priceDelta.toFixed(2)})`
                          : ""}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Spice Level */}
          {item.supportsSpiceLevel ? (
            <View style={styles.group}>
              <Text style={styles.groupLabel}>Spice Level</Text>
              <View style={styles.chipWrap}>
                {SPICE_LEVELS.map((sp) => {
                  const active = spiceLevel === sp;
                  return (
                    <TouchableOpacity
                      key={sp}
                      onPress={() => setSpiceLevel(sp)}
                      style={[styles.optionChip, active && styles.optionActive]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          active && styles.optionTextActive,
                        ]}
                      >
                        {sp}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Add-ons */}
          {item.addons && item.addons.length > 0 ? (
            <View style={styles.group}>
              <Text style={styles.groupLabel}>Optional Add-Ons</Text>
              <View style={styles.addonsList}>
                {item.addons.map((a) => {
                  const active = selectedAddons.includes(a.name);
                  return (
                    <TouchableOpacity
                      key={a.id}
                      onPress={() => toggleAddon(a.name)}
                      style={[
                        styles.addonRow,
                        active && styles.addonRowActive,
                      ]}
                    >
                      <View style={styles.addonLeft}>
                        <Ionicons
                          name={active ? "checkbox" : "square-outline"}
                          size={18}
                          color={
                            active ? KWALITY_COLORS.red : KWALITY_COLORS.muted
                          }
                        />
                        <Text style={styles.addonName}>{a.name}</Text>
                      </View>
                      <Text style={styles.addonPrice}>
                        +${a.price.toFixed(2)}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Kitchen Notes */}
          <View style={styles.group}>
            <Text style={styles.groupLabel}>Special Instructions</Text>
              <TextInput
                value={instructions}
                onChangeText={setInstructions}
                placeholder="Allergies, extra chutney, no onions..."
                placeholderTextColor={KWALITY_COLORS.muted}
                multiline
                style={styles.notesInput}
              />
            </View>
        </Animated.View>
      </ScrollView>

      {/* Bottom Sticky Add Bar */}
      <View style={styles.bottomBar}>
        <View style={styles.qtyBox}>
          <TouchableOpacity
            onPress={() => setQuantity((q) => Math.max(1, q - 1))}
            style={styles.qtyBtn}
          >
            <Ionicons name="remove" size={18} color={KWALITY_COLORS.ink} />
          </TouchableOpacity>
          <Text style={styles.qtyValue}>{quantity}</Text>
          <TouchableOpacity
            onPress={() => setQuantity((q) => q + 1)}
            style={styles.qtyBtn}
          >
            <Ionicons name="add" size={18} color={KWALITY_COLORS.ink} />
          </TouchableOpacity>
        </View>

        <Animated.View style={{ flex: 1, transform: [{ scale: addScale }] }}>
          <TouchableOpacity
            onPress={handleAdd}
            activeOpacity={0.88}
            style={[styles.addBtn, justAdded && { backgroundColor: "#15803D" }]}
          >
            <Text style={styles.addBtnText}>
              {justAdded
                ? "Added to Order ✓"
                : `Add to Order · $${lineTotal.toFixed(2)}`}
            </Text>
          </TouchableOpacity>
        </Animated.View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: KWALITY_COLORS.ivory,
  },
  notFoundWrap: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    backgroundColor: KWALITY_COLORS.ivory,
  },
  notFoundText: {
    fontSize: 18,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  backPill: {
    backgroundColor: KWALITY_COLORS.red,
    borderRadius: 999,
    paddingHorizontal: 20,
    paddingVertical: 10,
  },
  backPillText: {
    color: "#FFF",
    fontWeight: "700",
  },
  scrollContent: {
    paddingBottom: 24,
  },
  heroWrap: {
    width: "100%",
    aspectRatio: 1.25,
    backgroundColor: KWALITY_COLORS.ivory,
  },
  heroImg: {
    width: "100%",
    height: "100%",
  },
  topBtnLeft: {
    position: "absolute",
    top: 14,
    left: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  topBtnRight: {
    position: "absolute",
    top: 14,
    right: 14,
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  content: {
    padding: 18,
    gap: 10,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  categoryTag: {
    fontSize: 11,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.5,
    color: KWALITY_COLORS.red,
  },
  vegPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 4,
  },
  vegDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  vegLabel: {
    fontSize: 11,
    fontWeight: "700",
  },
  title: {
    fontSize: 26,
    fontWeight: "900",
    color: KWALITY_COLORS.ink,
  },
  price: {
    fontSize: 20,
    fontWeight: "800",
    color: KWALITY_COLORS.red,
  },
  description: {
    fontSize: 13,
    lineHeight: 20,
    color: KWALITY_COLORS.muted,
  },
  group: {
    marginTop: 10,
    gap: 8,
  },
  groupLabel: {
    fontSize: 13,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  chipWrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  optionChip: {
    borderRadius: 999,
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  optionActive: {
    backgroundColor: KWALITY_COLORS.red,
    borderColor: KWALITY_COLORS.red,
  },
  optionText: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.ink,
  },
  optionTextActive: {
    color: "#FFF",
  },
  addonsList: {
    gap: 8,
  },
  addonRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
  },
  addonRowActive: {
    borderColor: KWALITY_COLORS.red,
    backgroundColor: "#FFF5F5",
  },
  addonLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addonName: {
    fontSize: 13,
    fontWeight: "600",
    color: KWALITY_COLORS.ink,
  },
  addonPrice: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.red,
  },
  notesInput: {
    backgroundColor: KWALITY_COLORS.white,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 12,
    padding: 12,
    fontSize: 13,
    color: KWALITY_COLORS.ink,
    minHeight: 72,
    textAlignVertical: "top",
  },
  bottomBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: KWALITY_COLORS.white,
    borderTopWidth: 1,
    borderTopColor: KWALITY_COLORS.border,
  },
  qtyBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: KWALITY_COLORS.ivory,
    borderWidth: 1,
    borderColor: KWALITY_COLORS.border,
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  qtyBtn: {
    padding: 4,
  },
  qtyValue: {
    fontSize: 15,
    fontWeight: "800",
    color: KWALITY_COLORS.ink,
  },
  addBtn: {
    flex: 1,
    backgroundColor: KWALITY_COLORS.red,
    borderRadius: 999,
    paddingVertical: 13,
    alignItems: "center",
  },
  addBtnText: {
    color: "#FFF",
    fontSize: 14,
    fontWeight: "800",
  },
});
