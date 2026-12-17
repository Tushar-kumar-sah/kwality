import React, { useMemo, useState } from "react";
import {
  FlatList,
  Image,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import type { BranchId } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { OwnerHeader } from "../components/OwnerHeader";
import { useOwnerApp } from "../context/OwnerAppContext";
import { OWNER_COLORS } from "../theme/ownerTheme";

export function MenuManageScreen() {
  const { db, syncing, mutating, refreshState, mutate } = useOwnerApp();

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [availabilityMode, setAvailabilityMode] = useState<
    "ALL" | "PAUSED" | "LIVE"
  >("ALL");

  const menuItems = db?.menuItems ?? [];

  const categories = useMemo(() => {
    const seen = new Set<string>();
    for (const item of menuItems) {
      seen.add(item.category);
    }
    return ["ALL", ...Array.from(seen)];
  }, [menuItems]);

  const filteredItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategory !== "ALL" && item.category !== selectedCategory) {
        return false;
      }
      if (availabilityMode === "PAUSED" && item.availableBranches.length === 2) {
        return false;
      }
      if (availabilityMode === "LIVE" && item.availableBranches.length < 2) {
        return false;
      }
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q)
      );
    });
  }, [availabilityMode, menuItems, query, selectedCategory]);

  const toggleDishBranch = (itemId: string, branchId: BranchId) => {
    void mutate({
      action: "TOGGLE_MENU_BRANCH",
      itemId,
      branchId,
    });
  };

  return (
    <View style={styles.root}>
      <OwnerHeader title="Menu Control" />

      <View style={styles.controlsWrap}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color={OWNER_COLORS.muted} />
          <TextInput
            value={query}
            onChangeText={setQuery}
            placeholder={`Search ${menuItems.length} dishes...`}
            placeholderTextColor="#9A8984"
            style={styles.searchInput}
          />
          {query ? (
            <TouchableOpacity onPress={() => setQuery("")}>
              <Ionicons
                name="close-circle"
                size={16}
                color={OWNER_COLORS.muted}
              />
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.availRow}>
          {(
            [
              ["ALL", `All (${menuItems.length})`],
              ["PAUSED", "86'd Anywhere"],
              ["LIVE", "Live Both Stores"],
            ] as const
          ).map(([id, label]) => {
            const active = availabilityMode === id;
            return (
              <TouchableOpacity
                key={id}
                onPress={() => setAvailabilityMode(id)}
                style={[styles.availBtn, active && styles.availBtnActive]}
              >
                <Text
                  style={[styles.availText, active && styles.availTextActive]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.catRow}
        >
          {categories.map((cat) => {
            const active = selectedCategory === cat;
            return (
              <TouchableOpacity
                key={cat}
                onPress={() => setSelectedCategory(cat)}
                style={[styles.catChip, active && styles.catChipActive]}
              >
                <Text
                  style={[styles.catText, active && styles.catTextActive]}
                >
                  {cat === "ALL" ? "All Categories" : cat}
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <FlatList
        data={filteredItems}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.listContent}
        initialNumToRender={12}
        refreshControl={
          <RefreshControl
            refreshing={syncing}
            onRefresh={() => void refreshState(false)}
            tintColor={OWNER_COLORS.red}
          />
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>No matching menu items found.</Text>
        }
        renderItem={({ item }) => {
          const calEnabled = item.availableBranches.includes("california-ave");
          const panEnabled = item.availableBranches.includes("panama-ln");

          return (
            <View style={styles.dishCard}>
              <View style={styles.dishTop}>
                <Image
                  source={resolveMedia(item.image)}
                  style={styles.dishImg}
                />
                <View style={styles.dishMeta}>
                  <View style={styles.dishNameRow}>
                    <View
                      style={[
                        styles.dietDot,
                        {
                          borderColor: item.isVegetarian
                            ? OWNER_COLORS.emerald
                            : OWNER_COLORS.red,
                        },
                      ]}
                    >
                      <View
                        style={[
                          styles.dietDotInner,
                          {
                            backgroundColor: item.isVegetarian
                              ? OWNER_COLORS.emerald
                              : OWNER_COLORS.red,
                          },
                        ]}
                      />
                    </View>
                    <Text style={styles.dishName} numberOfLines={1}>
                      {item.name}
                    </Text>
                  </View>
                  <Text style={styles.dishCat}>{item.category}</Text>
                  <Text style={styles.dishPrice}>${item.price.toFixed(2)}</Text>
                </View>
              </View>

              <View style={styles.branchToggles}>
                <TouchableOpacity
                  disabled={mutating}
                  onPress={() => toggleDishBranch(item.id, "california-ave")}
                  style={[
                    styles.branchBtn,
                    calEnabled ? styles.branchBtnOn : styles.branchBtnOff,
                  ]}
                >
                  <Ionicons
                    name={calEnabled ? "checkmark-circle" : "close-circle"}
                    size={14}
                    color={
                      calEnabled ? OWNER_COLORS.emerald : OWNER_COLORS.danger
                    }
                  />
                  <Text
                    style={[
                      styles.branchBtnText,
                      {
                        color: calEnabled
                          ? OWNER_COLORS.emerald
                          : OWNER_COLORS.danger,
                      },
                    ]}
                  >
                    Cal Ave: {calEnabled ? "In Stock" : "Paused"}
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  disabled={mutating}
                  onPress={() => toggleDishBranch(item.id, "panama-ln")}
                  style={[
                    styles.branchBtn,
                    panEnabled ? styles.branchBtnOn : styles.branchBtnOff,
                  ]}
                >
                  <Ionicons
                    name={panEnabled ? "checkmark-circle" : "close-circle"}
                    size={14}
                    color={
                      panEnabled ? OWNER_COLORS.emerald : OWNER_COLORS.danger
                    }
                  />
                  <Text
                    style={[
                      styles.branchBtnText,
                      {
                        color: panEnabled
                          ? OWNER_COLORS.emerald
                          : OWNER_COLORS.danger,
                      },
                    ]}
                  >
                    Panama Ln: {panEnabled ? "In Stock" : "Paused"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: OWNER_COLORS.ivory,
  },
  controlsWrap: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 6,
    gap: 9,
  },
  searchBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    fontSize: 13,
    color: OWNER_COLORS.ink,
  },
  availRow: {
    flexDirection: "row",
    gap: 6,
  },
  availBtn: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.cream,
    alignItems: "center",
  },
  availBtnActive: {
    backgroundColor: OWNER_COLORS.red,
  },
  availText: {
    fontSize: 11,
    fontWeight: "800",
    color: OWNER_COLORS.muted,
  },
  availTextActive: {
    color: OWNER_COLORS.white,
  },
  catRow: {
    gap: 7,
  },
  catChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  catChipActive: {
    backgroundColor: OWNER_COLORS.burgundyDark,
    borderColor: OWNER_COLORS.burgundyDark,
  },
  catText: {
    fontSize: 11,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  catTextActive: {
    color: OWNER_COLORS.champagne,
  },
  listContent: {
    padding: 16,
    paddingBottom: 28,
    gap: 10,
  },
  emptyText: {
    textAlign: "center",
    color: OWNER_COLORS.muted,
    marginTop: 32,
  },
  dishCard: {
    backgroundColor: OWNER_COLORS.white,
    borderRadius: 16,
    padding: 12,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    gap: 10,
  },
  dishTop: {
    flexDirection: "row",
    gap: 11,
    alignItems: "center",
  },
  dishImg: {
    width: 58,
    height: 58,
    borderRadius: 12,
    backgroundColor: OWNER_COLORS.cream,
  },
  dishMeta: {
    flex: 1,
    gap: 2,
  },
  dishNameRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  dietDot: {
    width: 12,
    height: 12,
    borderRadius: 3,
    borderWidth: 1.4,
    alignItems: "center",
    justifyContent: "center",
  },
  dietDotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dishName: {
    flex: 1,
    fontSize: 14,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  dishCat: {
    fontSize: 11,
    color: OWNER_COLORS.muted,
  },
  dishPrice: {
    fontSize: 13,
    fontWeight: "800",
    color: OWNER_COLORS.red,
  },
  branchToggles: {
    flexDirection: "row",
    gap: 8,
  },
  branchBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 10,
    paddingVertical: 8,
    borderWidth: 1,
  },
  branchBtnOn: {
    backgroundColor: OWNER_COLORS.emeraldBg,
    borderColor: "#BBF7D0",
  },
  branchBtnOff: {
    backgroundColor: OWNER_COLORS.dangerBg,
    borderColor: "#FECACA",
  },
  branchBtnText: {
    fontSize: 11,
    fontWeight: "800",
  },
});
