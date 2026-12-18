import React, { useMemo, useState } from "react";
import {
  Alert,
  FlatList,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";
import type { BranchId, MenuItem } from "@kwality/shared";
import { resolveMedia } from "../assets/mediaMap";
import { OwnerHeader } from "../components/OwnerHeader";
import { useOwnerApp } from "../context/OwnerAppContext";
import { useResponsive } from "../hooks/useResponsive";
import { OWNER_COLORS } from "../theme/ownerTheme";

export function MenuManageScreen() {
  const { db, syncing, mutating, refreshState, mutate } = useOwnerApp();
  const { horizontalPadding, maxContainerWidth, isTablet } = useResponsive();

  const [query, setQuery] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("ALL");
  const [availabilityMode, setAvailabilityMode] = useState<
    "ALL" | "PAUSED" | "LIVE"
  >("ALL");
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [priceDraft, setPriceDraft] = useState("");
  const [showAddDish, setShowAddDish] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPrice, setNewPrice] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [newCategory, setNewCategory] = useState("North Indian Station");
  const [newVeg, setNewVeg] = useState(true);
  const [newPhotoBase64, setNewPhotoBase64] = useState<string | null>(null);
  const [newPhotoMime, setNewPhotoMime] = useState("image/jpeg");

  const pickDishImage = async () => {
    try {
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.5,
        base64: true,
      });
      if (!res.canceled && res.assets?.[0]?.base64) {
        setNewPhotoBase64(res.assets[0].base64);
        setNewPhotoMime(res.assets[0].mimeType || "image/jpeg");
      }
    } catch {
      Alert.alert("Photo Picker", "Unable to open photo library.");
    }
  };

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

      <View
        style={[
          styles.controlsOuter,
          { paddingHorizontal: horizontalPadding },
        ]}
      >
        <View style={[styles.controlsInner, { maxWidth: maxContainerWidth }]}>
          <View style={styles.searchRow}>
            <View style={[styles.searchBar, { flex: 1 }]}>
            <Ionicons name="search" size={16} color={OWNER_COLORS.muted} />
            <TextInput
              value={query}
              onChangeText={setQuery}
              placeholder={`Search ${menuItems.length} dishes...`}
              placeholderTextColor="#9A8984"
              style={styles.searchInput}
            />
            {query ? (
              <TouchableOpacity onPress={() => setQuery("")} hitSlop={8}>
                <Ionicons
                  name="close-circle"
                  size={16}
                  color={OWNER_COLORS.muted}
                />
              </TouchableOpacity>
            ) : null}
            </View>
            <TouchableOpacity
              onPress={() => setShowAddDish(true)}
              style={styles.addDishBtn}
            >
              <Ionicons name="add" size={16} color={OWNER_COLORS.white} />
              <Text style={styles.addDishBtnText}>Add</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.availRow}>
            {(
              [
                ["ALL", `All (${menuItems.length})`],
                ["PAUSED", "Paused Items"],
                ["LIVE", "Both Live"],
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
                    numberOfLines={1}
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
            style={styles.catScroll}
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
                    numberOfLines={1}
                  >
                    {cat === "ALL" ? "All Categories" : cat}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      </View>

      <FlatList
        key={isTablet ? "menu-cols-2" : "menu-cols-1"}
        numColumns={isTablet ? 2 : 1}
        data={filteredItems}
        keyExtractor={(item) => item.id}
        columnWrapperStyle={isTablet ? styles.tabletColumns : undefined}
        contentContainerStyle={[
          styles.listContent,
          {
            paddingHorizontal: horizontalPadding,
            maxWidth: maxContainerWidth + horizontalPadding * 2,
            width: "100%",
            alignSelf: "center",
          },
        ]}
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
            <View style={[styles.dishCard, isTablet && { flex: 1 }]}>
              <View style={styles.dishTop}>
                <Image
                  source={
                    item.image.startsWith("http")
                      ? { uri: item.image }
                      : resolveMedia(item.image)
                  }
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
                  <Text style={styles.dishCat} numberOfLines={1}>
                    {item.category}
                  </Text>
                  <View style={styles.priceRow}>
                    <Text style={styles.dishPrice}>${item.price.toFixed(2)}</Text>
                    <TouchableOpacity
                      disabled={mutating}
                      onPress={() => {
                        setEditingItem(item);
                        setPriceDraft(item.price.toFixed(2));
                      }}
                      style={styles.editPriceChip}
                    >
                      <Ionicons
                        name="create-outline"
                        size={12}
                        color={OWNER_COLORS.ink}
                      />
                      <Text style={styles.editPriceText}>Edit Price</Text>
                    </TouchableOpacity>
                  </View>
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
                    numberOfLines={1}
                  >
                    Cal Ave: {calEnabled ? "Live" : "Paused"}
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
                    numberOfLines={1}
                  >
                    Panama: {panEnabled ? "Live" : "Paused"}
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          );
        }}
      />

      {/* Quick Dish Price Modal */}
      <Modal
        visible={Boolean(editingItem)}
        transparent
        animationType="fade"
        onRequestClose={() => setEditingItem(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle} numberOfLines={1}>
                Update Price • {editingItem?.name}
              </Text>
              <TouchableOpacity onPress={() => setEditingItem(null)}>
                <Ionicons name="close" size={20} color={OWNER_COLORS.ink} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={priceDraft}
              onChangeText={setPriceDraft}
              placeholder="0.00"
              keyboardType="decimal-pad"
              style={styles.modalInput}
            />
            <TouchableOpacity
              disabled={mutating}
              onPress={async () => {
                if (!editingItem) return;
                const ok = await mutate({
                  action: "UPDATE_MENU_ITEM",
                  itemId: editingItem.id,
                  price: Number(priceDraft),
                });
                if (ok) setEditingItem(null);
              }}
              style={styles.modalSaveBtn}
            >
              <Text style={styles.modalSaveText}>Save Live Price</Text>
            </TouchableOpacity>

            <TouchableOpacity
              disabled={mutating}
              onPress={() => {
                if (!editingItem) return;
                Alert.alert(
                  "Delete Dish?",
                  `Remove "${editingItem.name}" from Website, User App, and Owner Menu?`,
                  [
                    { text: "Cancel", style: "cancel" },
                    {
                      text: "Delete",
                      style: "destructive",
                      onPress: async () => {
                        const ok = await mutate({
                          action: "DELETE_MENU_ITEM",
                          itemId: editingItem.id,
                        });
                        if (ok) setEditingItem(null);
                      },
                    },
                  ]
                );
              }}
              style={styles.modalDeleteBtn}
            >
              <Text style={styles.modalDeleteText}>Delete Dish</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Add Dish Modal */}
      <Modal
        visible={showAddDish}
        transparent
        animationType="fade"
        onRequestClose={() => setShowAddDish(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHead}>
              <Text style={styles.modalTitle}>Add New Menu Dish</Text>
              <TouchableOpacity onPress={() => setShowAddDish(false)}>
                <Ionicons name="close" size={20} color={OWNER_COLORS.ink} />
              </TouchableOpacity>
            </View>
            <TextInput
              value={newName}
              onChangeText={setNewName}
              placeholder="Dish Name *"
              placeholderTextColor="#9A8984"
              style={styles.modalInput}
            />
            <TextInput
              value={newPrice}
              onChangeText={setNewPrice}
              placeholder="Price e.g. 14.99 *"
              placeholderTextColor="#9A8984"
              keyboardType="decimal-pad"
              style={styles.modalInput}
            />
            <TextInput
              value={newCategory}
              onChangeText={setNewCategory}
              placeholder="Category (e.g. North Indian Station)"
              placeholderTextColor="#9A8984"
              style={styles.modalInput}
            />
            <TextInput
              value={newDesc}
              onChangeText={setNewDesc}
              placeholder="Short description"
              placeholderTextColor="#9A8984"
              style={styles.modalInput}
            />
            <View style={styles.addOptionsRow}>
              <TouchableOpacity
                onPress={() => setNewVeg((v) => !v)}
                style={[
                  styles.smallToggleBtn,
                  newVeg && { backgroundColor: OWNER_COLORS.emeraldBg, borderColor: "#BBF7D0" },
                ]}
              >
                <Text
                  style={[
                    styles.smallToggleText,
                    { color: newVeg ? OWNER_COLORS.emerald : OWNER_COLORS.red },
                  ]}
                >
                  {newVeg ? "Vegetarian" : "Non-Veg"}
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => void pickDishImage()}
                style={styles.smallToggleBtn}
              >
                <Ionicons name="image-outline" size={14} color={OWNER_COLORS.ink} />
                <Text style={styles.smallToggleText}>
                  {newPhotoBase64 ? "Photo Ready ✓" : "Upload Photo"}
                </Text>
              </TouchableOpacity>
            </View>
            <TouchableOpacity
              disabled={mutating}
              onPress={async () => {
                const ok = await mutate({
                  action: "CREATE_MENU_ITEM",
                  name: newName,
                  price: Number(newPrice),
                  category: newCategory,
                  description: newDesc,
                  isVegetarian: newVeg,
                  ...(newPhotoBase64
                    ? { imageBase64: newPhotoBase64, imageMimeType: newPhotoMime }
                    : {}),
                });
                if (ok) {
                  setNewName("");
                  setNewPrice("");
                  setNewDesc("");
                  setNewPhotoBase64(null);
                  setShowAddDish(false);
                }
              }}
              style={styles.modalSaveBtn}
            >
              <Text style={styles.modalSaveText}>Publish Live Dish</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: OWNER_COLORS.ivory,
  },
  controlsOuter: {
    paddingTop: 12,
    paddingBottom: 6,
  },
  controlsInner: {
    width: "100%",
    alignSelf: "center",
    gap: 9,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  addDishBtn: {
    height: 44,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: OWNER_COLORS.red,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  addDishBtnText: {
    color: OWNER_COLORS.white,
    fontSize: 13,
    fontWeight: "800",
  },
  addOptionsRow: {
    flexDirection: "row",
    gap: 8,
  },
  smallToggleBtn: {
    flex: 1,
    minHeight: 38,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 5,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  smallToggleText: {
    fontSize: 12,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  modalDeleteBtn: {
    borderRadius: 12,
    minHeight: 40,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: OWNER_COLORS.dangerBg,
  },
  modalDeleteText: {
    color: OWNER_COLORS.danger,
    fontSize: 13,
    fontWeight: "800",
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
    minWidth: 0,
    fontSize: 13,
    color: OWNER_COLORS.ink,
    paddingVertical: 0,
    textAlignVertical: "center",
  },
  availRow: {
    flexDirection: "row",
    gap: 6,
  },
  availBtn: {
    flex: 1,
    minHeight: 36,
    paddingHorizontal: 6,
    borderRadius: 10,
    backgroundColor: OWNER_COLORS.cream,
    alignItems: "center",
    justifyContent: "center",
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
  catScroll: {
    flexGrow: 0,
  },
  catRow: {
    alignItems: "center",
    gap: 7,
  },
  catChip: {
    paddingHorizontal: 12,
    minHeight: 32,
    justifyContent: "center",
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
    paddingTop: 10,
    paddingBottom: 28,
    gap: 10,
  },
  tabletColumns: {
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
    flexShrink: 0,
  },
  dishMeta: {
    flex: 1,
    minWidth: 0,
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
    flexShrink: 0,
  },
  dietDotInner: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dishName: {
    flex: 1,
    minWidth: 0,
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
  priceRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 2,
  },
  editPriceChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: OWNER_COLORS.cream,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
  },
  editPriceText: {
    fontSize: 10.5,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(26, 6, 9, 0.55)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: OWNER_COLORS.ivory,
    borderRadius: 20,
    padding: 18,
    gap: 12,
  },
  modalHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  modalTitle: {
    flex: 1,
    fontSize: 16,
    fontWeight: "800",
    color: OWNER_COLORS.ink,
  },
  modalInput: {
    backgroundColor: OWNER_COLORS.white,
    borderWidth: 1,
    borderColor: OWNER_COLORS.border,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    fontSize: 15,
    fontWeight: "700",
    color: OWNER_COLORS.ink,
  },
  modalSaveBtn: {
    backgroundColor: OWNER_COLORS.red,
    borderRadius: 12,
    minHeight: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  modalSaveText: {
    color: OWNER_COLORS.white,
    fontSize: 14,
    fontWeight: "800",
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
    minHeight: 38,
    paddingHorizontal: 8,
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
    fontSize: 11.5,
    fontWeight: "800",
  },
});
