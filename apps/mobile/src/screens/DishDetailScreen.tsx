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
import {
  ALLERGEN_DISCLAIMER,
  ICE_CREAM_FLAVORS,
  getIceCreamFlavorRule,
  type SpiceLevel,
} from "@kwality/shared";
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
  const flavorRule = item ? getIceCreamFlavorRule(item.id) : null;

  const [selectedVariation, setSelectedVariation] = useState(
    item?.variations?.[0]?.id ?? ""
  );
  const [selectedFlavors, setSelectedFlavors] = useState<string[]>([]);
  const [flavorError, setFlavorError] = useState<string | null>(null);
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

  const toggleFlavor = (flavorName: string) => {
    if (!flavorRule) return;
    setFlavorError(null);
    if (flavorRule.max === 1) {
      setSelectedFlavors([flavorName]);
      return;
    }
    setSelectedFlavors((prev) => {
      if (prev.includes(flavorName)) {
        return prev.filter((f) => f !== flavorName);
      }
      if (prev.length >= flavorRule.max) {
        return [...prev.slice(1), flavorName];
      }
      return [...prev, flavorName];
    });
  };

  const handleAdd = () => {
    if (flavorRule && selectedFlavors.length < flavorRule.min) {
      setFlavorError(
        flavorRule.max === 1
          ? "Please select a flavor before adding to your order."
          : `Please select 1–${flavorRule.max} flavors before adding to your order.`
      );
      return;
    }
    setFlavorError(null);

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

    const flavorVariation =
      flavorRule && selectedFlavors.length > 0
        ? `${flavorRule.max === 1 ? "Flavor" : "Flavors"}: ${selectedFlavors.join(", ")}`
        : variationObj?.name;

    addToCart({
      menuItem: item,
      quantity,
      unitPrice,
      variation: flavorVariation,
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
            accessibilityRole="button"
            accessibilityLabel="Go back"
            style={styles.topBtnLeft}
          >
            <Ionicons name="arrow-back" size={20} color={KWALITY_COLORS.ink} />
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => toggleFavorite(item.id)}
            accessibilityRole="button"
            accessibilityLabel={
              isFav
                ? `Remove ${item.name} from favorites`
                : `Add ${item.name} to favorites`
            }
            accessibilityState={{ selected: isFav }}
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

          {/* Required Ice Cream Flavor Selector */}
          {flavorRule ? (
            <View style={styles.group}>
              <View style={styles.labelRow}>
                <Text style={styles.groupLabel}>{flavorRule.label}</Text>
                <Text style={styles.requiredBadge}>
                  {selectedFlavors.length}/{flavorRule.max} picked
                </Text>
              </View>
              <Text style={styles.helperSub}>{flavorRule.helperText}</Text>
              <View style={styles.chipWrap}>
                {ICE_CREAM_FLAVORS.map((fl) => {
                  const active = selectedFlavors.includes(fl.name);
                  return (
                    <TouchableOpacity
                      key={fl.id}
                      disabled={!fl.available}
                      onPress={() => toggleFlavor(fl.name)}
                      accessibilityRole="button"
                      accessibilityLabel={`${fl.name}${fl.available ? "" : " (sold out)"}`}
                      accessibilityState={{ selected: active, disabled: !fl.available }}
                      style={[
                        styles.optionChip,
                        active && styles.optionActive,
                        !fl.available && { opacity: 0.45 },
                      ]}
                    >
                      <Text
                        style={[
                          styles.optionText,
                          active && styles.optionTextActive,
                        ]}
                      >
                        {fl.name}
                        {!fl.available ? " (Sold out)" : ""}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              {flavorError ? (
                <Text accessibilityRole="alert" style={styles.inlineError}>
                  {flavorError}
                </Text>
              ) : null}
            </View>
          ) : null}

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
                      accessibilityRole="button"
                      accessibilityLabel={`Select ${v.name}`}
                      accessibilityState={{ selected: active }}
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
              <View style={styles.labelRow}>
                <Text style={styles.groupLabel}>Spice Level</Text>
                <Text style={styles.defaultNote}>Default: Medium</Text>
              </View>
              <View style={styles.chipWrap}>
                {SPICE_LEVELS.map((sp) => {
                  const active = spiceLevel === sp;
                  return (
                    <TouchableOpacity
                      key={sp}
                      onPress={() => setSpiceLevel(sp)}
                      accessibilityRole="button"
                      accessibilityLabel={`Spice level ${sp}`}
                      accessibilityState={{ selected: active }}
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
                      accessibilityRole="checkbox"
                      accessibilityLabel={`${a.name}, plus $${a.price.toFixed(2)}`}
                      accessibilityState={{ checked: active }}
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

          {/* Kitchen Allergen Disclaimer */}
          <View style={styles.allergenBox}>
            <Ionicons
              name="information-circle-outline"
              size={15}
              color={KWALITY_COLORS.burgundy}
            />
            <Text style={styles.allergenText}>{ALLERGEN_DISCLAIMER}</Text>
          </View>

          {/* Kitchen Notes */}
          <View style={styles.group}>
            <Text style={styles.groupLabel}>Special Instructions</Text>
            <TextInput
              value={instructions}
              onChangeText={setInstructions}
              accessibilityLabel={`Special instructions for ${item.name}`}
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
            accessibilityRole="button"
            accessibilityLabel={`Decrease ${item.name} quantity`}
            style={styles.qtyBtn}
          >
            <Ionicons name="remove" size={18} color={KWALITY_COLORS.ink} />
          </TouchableOpacity>
          <Text style={styles.qtyValue} accessibilityLabel={`Quantity ${quantity}`}>
            {quantity}
          </Text>
          <TouchableOpacity
            onPress={() => setQuantity((q) => q + 1)}
            accessibilityRole="button"
            accessibilityLabel={`Increase ${item.name} quantity`}
            style={styles.qtyBtn}
          >
            <Ionicons name="add" size={18} color={KWALITY_COLORS.ink} />
          </TouchableOpacity>
        </View>

        <Animated.View style={{ flex: 1, transform: [{ scale: addScale }] }}>
          <TouchableOpacity
            onPress={handleAdd}
            activeOpacity={0.88}
            accessibilityRole="button"
            accessibilityLabel={
              justAdded
                ? "Added to order"
                : flavorRule && selectedFlavors.length < flavorRule.min
                ? "Select required flavor first"
                : `Add ${quantity} ${item.name} to order for $${lineTotal.toFixed(2)}`
            }
            style={[
              styles.addBtn,
              justAdded && { backgroundColor: "#15803D" },
              flavorRule &&
                selectedFlavors.length < flavorRule.min && {
                  backgroundColor: KWALITY_COLORS.burgundyDark,
                },
            ]}
          >
            <Text style={styles.addBtnText}>
              {justAdded
                ? "Added to Order ✓"
                : flavorRule && selectedFlavors.length < flavorRule.min
                ? "Select Flavor First"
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
  labelRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  requiredBadge: {
    fontSize: 11,
    fontWeight: "800",
    color: KWALITY_COLORS.red,
  },
  defaultNote: {
    fontSize: 11,
    fontWeight: "600",
    color: KWALITY_COLORS.muted,
  },
  helperSub: {
    fontSize: 12,
    color: KWALITY_COLORS.muted,
  },
  inlineError: {
    fontSize: 12,
    fontWeight: "700",
    color: KWALITY_COLORS.red,
  },
  allergenBox: {
    marginTop: 10,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 7,
    backgroundColor: "#FFF7ED",
    borderWidth: 1,
    borderColor: "#FED7AA",
    borderRadius: 12,
    padding: 11,
  },
  allergenText: {
    flex: 1,
    fontSize: 11,
    lineHeight: 16,
    color: "#7C2D12",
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
