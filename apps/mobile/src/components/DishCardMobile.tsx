import React, { useEffect, useRef, useState } from "react";
import {
  Animated,
  Image,
  Pressable,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { getIceCreamFlavorRule, type MenuItem } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { useMobileApp } from "../context/MobileAppContext";
import { KWALITY_COLORS, type CategoryThemeStyle } from "../theme/kwalityTheme";

interface DishCardMobileProps {
  item: MenuItem;
  theme?: CategoryThemeStyle;
  onPress: () => void;
  compact?: boolean;
  index?: number;
  revealKey?: string | number;
}

export function DishCardMobile({
  item,
  theme,
  onPress,
  compact = false,
  index = 0,
  revealKey = 0,
}: DishCardMobileProps) {
  const { addToCart, favorites, toggleFavorite } = useMobileApp();
  const [added, setAdded] = useState(false);
  const isFav = favorites.includes(item.id);
  const requiresFlavor = Boolean(getIceCreamFlavorRule(item.id));

  const pressScale = useRef(new Animated.Value(1)).current;
  const imageScale = useRef(new Animated.Value(1)).current;
  const addScale = useRef(new Animated.Value(1)).current;
  const heartScale = useRef(new Animated.Value(1)).current;
  const enterAnim = useRef(new Animated.Value(index < 6 ? 0 : 1)).current;

  useEffect(() => {
    if (index >= 6) {
      enterAnim.setValue(1);
      return;
    }
    enterAnim.setValue(0);
    Animated.timing(enterAnim, {
      toValue: 1,
      duration: 340,
      delay: Math.min(index, 5) * 45,
      useNativeDriver: true,
    }).start();
  }, [enterAnim, index, revealKey]);

  const cardBg = theme ? theme.cardBg : KWALITY_COLORS.white;
  const textColor = theme ? theme.text : KWALITY_COLORS.ink;
  const mutedColor = theme ? theme.muted : KWALITY_COLORS.muted;
  const accentColor = theme ? theme.accent : KWALITY_COLORS.red;
  const isDark = theme ? theme.isDark : false;

  const handlePressIn = () => {
    Animated.parallel([
      Animated.spring(pressScale, {
        toValue: 0.965,
        speed: 38,
        bounciness: 4,
        useNativeDriver: true,
      }),
      Animated.timing(imageScale, {
        toValue: 1.06,
        duration: 160,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handlePressOut = () => {
    Animated.parallel([
      Animated.spring(pressScale, {
        toValue: 1,
        speed: 24,
        bounciness: 8,
        useNativeDriver: true,
      }),
      Animated.timing(imageScale, {
        toValue: 1,
        duration: 220,
        useNativeDriver: true,
      }),
    ]).start();
  };

  const handleCardPress = () => {
    Animated.sequence([
      Animated.timing(pressScale, {
        toValue: 0.95,
        duration: 60,
        useNativeDriver: true,
      }),
      Animated.spring(pressScale, {
        toValue: 1,
        speed: 26,
        bounciness: 7,
        useNativeDriver: true,
      }),
    ]).start();
    onPress();
  };

  const handleToggleFav = () => {
    Animated.sequence([
      Animated.spring(heartScale, {
        toValue: 1.32,
        speed: 45,
        useNativeDriver: true,
      }),
      Animated.spring(heartScale, {
        toValue: 1,
        speed: 30,
        useNativeDriver: true,
      }),
    ]).start();
    toggleFavorite(item.id);
  };

  const handleQuickAdd = () => {
    if (requiresFlavor) {
      handleCardPress();
      return;
    }
    Animated.sequence([
      Animated.timing(addScale, {
        toValue: 0.88,
        duration: 70,
        useNativeDriver: true,
      }),
      Animated.spring(addScale, {
        toValue: 1,
        speed: 28,
        bounciness: 10,
        useNativeDriver: true,
      }),
    ]).start();

    addToCart({
      menuItem: item,
      quantity: 1,
      unitPrice: item.price,
      variation: item.variations?.[0]?.name,
      addons: [],
      spiceLevel: item.supportsSpiceLevel ? "Medium" : undefined,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 1100);
  };

  const enterTranslateY = enterAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [18, 0],
  });

  return (
    <Animated.View
      style={{
        width: compact ? 225 : "100%",
        opacity: enterAnim,
        transform: [{ translateY: enterTranslateY }, { scale: pressScale }],
      }}
    >
      <Pressable
        onPress={handleCardPress}
        onPressIn={handlePressIn}
        onPressOut={handlePressOut}
        style={[
          styles.card,
          {
            backgroundColor: cardBg,
            borderColor: isDark ? "rgba(255,255,255,0.14)" : KWALITY_COLORS.border,
          },
        ]}
      >
        <View
          style={[
            styles.imageWrap,
            compact && styles.imageWrapCompact,
            { backgroundColor: isDark ? "rgba(0,0,0,0.28)" : KWALITY_COLORS.ivory },
          ]}
        >
          <Animated.Image
            source={resolveMedia(item.image)}
            style={[styles.image, { transform: [{ scale: imageScale }] }]}
            resizeMode="contain"
          />

          <View style={styles.badgeLeft}>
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
                styles.vegText,
                {
                  color: item.isVegetarian
                    ? KWALITY_COLORS.vegGreen
                    : KWALITY_COLORS.red,
                },
              ]}
            >
              {item.isVegetarian ? "Veg" : "Non-Veg"}
            </Text>
          </View>

          <TouchableOpacity
            onPress={handleToggleFav}
            hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            accessibilityRole="button"
            accessibilityLabel={
              isFav
                ? `Remove ${item.name} from favorites`
                : `Add ${item.name} to favorites`
            }
            accessibilityState={{ selected: isFav }}
            style={styles.heartBtn}
          >
            <Animated.View style={{ transform: [{ scale: heartScale }] }}>
              <Ionicons
                name={isFav ? "heart" : "heart-outline"}
                size={16}
                color={isFav ? KWALITY_COLORS.red : KWALITY_COLORS.muted}
              />
            </Animated.View>
          </TouchableOpacity>
        </View>

        <View style={styles.body}>
          <Text
            style={[styles.categoryLabel, { color: accentColor }]}
            numberOfLines={1}
          >
            {item.category}
          </Text>
          <Text style={[styles.title, { color: textColor }]} numberOfLines={1}>
            {item.name}
          </Text>
          <Text
            style={[styles.desc, { color: mutedColor }]}
            numberOfLines={2}
          >
            {item.description}
          </Text>

          <View
            style={[
              styles.footerRow,
              {
                borderTopColor: isDark
                  ? "rgba(255,255,255,0.12)"
                  : KWALITY_COLORS.cream,
              },
            ]}
          >
            <View style={{ flexShrink: 1, paddingRight: 8 }}>
              <Text style={[styles.price, { color: textColor }]}>
                ${item.price.toFixed(2)}
              </Text>
              {requiresFlavor ? (
                <Text style={[styles.sizeNote, { color: mutedColor }]}>
                  Flavor required
                </Text>
              ) : item.supportsSpiceLevel ? (
                <Text style={[styles.sizeNote, { color: mutedColor }]}>
                  Quick-add: Medium
                </Text>
              ) : item.variations && item.variations.length > 1 ? (
                <Text style={[styles.sizeNote, { color: mutedColor }]}>
                  {item.variations.length} sizes
                </Text>
              ) : null}
            </View>

            <Animated.View style={{ transform: [{ scale: addScale }] }}>
              <TouchableOpacity
                onPress={handleQuickAdd}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel={
                  requiresFlavor
                    ? `Choose flavor for ${item.name}`
                    : added
                    ? `${item.name} added to order`
                    : `Quick add ${item.name} to order`
                }
                style={[
                  styles.addBtn,
                  {
                    backgroundColor: added
                      ? "#15803D"
                      : isDark
                      ? accentColor
                      : KWALITY_COLORS.red,
                  },
                ]}
              >
                <Ionicons
                  name={
                    added ? "checkmark" : requiresFlavor ? "options" : "add"
                  }
                  size={15}
                  color={added || !isDark ? KWALITY_COLORS.white : KWALITY_COLORS.ink}
                />
                <Text
                  style={[
                    styles.addText,
                    {
                      color:
                        added || !isDark ? KWALITY_COLORS.white : KWALITY_COLORS.ink,
                    },
                  ]}
                >
                  {added ? "Added" : requiresFlavor ? "Choose Flavor" : "Add"}
                </Text>
              </TouchableOpacity>
            </Animated.View>
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 18,
    borderWidth: 1,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOpacity: 0.08,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 3 },
    elevation: 2,
  },
  imageWrap: {
    width: "100%",
    aspectRatio: 1.25,
    backgroundColor: KWALITY_COLORS.ivory,
  },
  imageWrapCompact: {
    aspectRatio: 1.25,
  },
  image: {
    width: "100%",
    height: "100%",
  },
  badgeLeft: {
    position: "absolute",
    top: 10,
    left: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    backgroundColor: "rgba(255,255,255,0.95)",
    borderRadius: 999,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  vegDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  vegText: {
    fontSize: 10,
    fontWeight: "700",
  },
  heartBtn: {
    position: "absolute",
    top: 10,
    right: 10,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "rgba(255,255,255,0.92)",
    alignItems: "center",
    justifyContent: "center",
  },
  body: {
    padding: 13,
    gap: 4,
  },
  categoryLabel: {
    fontSize: 10,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.2,
  },
  title: {
    fontSize: 16,
    fontWeight: "800",
  },
  desc: {
    fontSize: 12,
    lineHeight: 17,
  },
  footerRow: {
    marginTop: 8,
    paddingTop: 9,
    borderTopWidth: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  price: {
    fontSize: 17,
    fontWeight: "800",
  },
  sizeNote: {
    fontSize: 10,
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 999,
    paddingHorizontal: 13,
    paddingVertical: 7,
  },
  addText: {
    fontSize: 12,
    fontWeight: "800",
  },
});
