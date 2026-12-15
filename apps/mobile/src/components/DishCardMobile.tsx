import React, { useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { MenuItem } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { useMobileApp } from "../context/MobileAppContext";
import { KWALITY_COLORS, type CategoryThemeStyle } from "../theme/kwalityTheme";

interface DishCardMobileProps {
  item: MenuItem;
  theme?: CategoryThemeStyle;
  onPress: () => void;
  compact?: boolean;
}

export function DishCardMobile({
  item,
  theme,
  onPress,
  compact = false,
}: DishCardMobileProps) {
  const { addToCart, favorites, toggleFavorite } = useMobileApp();
  const [added, setAdded] = useState(false);
  const isFav = favorites.includes(item.id);

  const cardBg = theme ? theme.cardBg : KWALITY_COLORS.white;
  const textColor = theme ? theme.text : KWALITY_COLORS.ink;
  const mutedColor = theme ? theme.muted : KWALITY_COLORS.muted;
  const accentColor = theme ? theme.accent : KWALITY_COLORS.red;
  const isDark = theme ? theme.isDark : false;

  const handleQuickAdd = () => {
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

  return (
    <TouchableOpacity
      activeOpacity={0.9}
      onPress={onPress}
      style={[
        styles.card,
        {
          backgroundColor: cardBg,
          borderColor: isDark ? "rgba(255,255,255,0.14)" : KWALITY_COLORS.border,
          width: compact ? 225 : "100%",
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
        <Image
          source={resolveMedia(item.image)}
          style={styles.image}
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
          onPress={() => toggleFavorite(item.id)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          style={styles.heartBtn}
        >
          <Ionicons
            name={isFav ? "heart" : "heart-outline"}
            size={16}
            color={isFav ? KWALITY_COLORS.red : KWALITY_COLORS.muted}
          />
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
          <View>
            <Text style={[styles.price, { color: textColor }]}>
              ${item.price.toFixed(2)}
            </Text>
            {item.variations && item.variations.length > 1 ? (
              <Text style={[styles.sizeNote, { color: mutedColor }]}>
                {item.variations.length} sizes
              </Text>
            ) : null}
          </View>

          <TouchableOpacity
            onPress={handleQuickAdd}
            activeOpacity={0.85}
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
              name={added ? "checkmark" : "add"}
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
              {added ? "Added" : "Add"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </TouchableOpacity>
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
