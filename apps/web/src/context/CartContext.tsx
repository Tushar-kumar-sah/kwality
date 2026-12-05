"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import type { BranchId, OrderType, SpiceLevel, MenuItem } from "@kwality/shared";

export interface CartEntry {
  key: string;
  menuItem: MenuItem;
  quantity: number;
  unitPrice: number;
  variation?: string;
  addons: string[];
  spiceLevel?: SpiceLevel;
  specialInstructions?: string;
}

interface CartContextValue {
  branchId: BranchId;
  setBranchId: (id: BranchId) => void;
  orderType: OrderType;
  setOrderType: (type: OrderType) => void;
  items: CartEntry[];
  favorites: string[];
  toggleFavorite: (id: string) => void;
  addToCart: (entry: Omit<CartEntry, "key">) => void;
  updateQty: (key: string, delta: number) => void;
  removeItem: (key: string) => void;
  clearCart: () => void;
  subtotal: number;
  itemCount: number;
  isDrawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [branchId, setBranchId] = useState<BranchId>("california-ave");
  const [orderType, setOrderType] = useState<OrderType>("DELIVERY");
  const [items, setItems] = useState<CartEntry[]>([]);
  const [favorites, setFavorites] = useState<string[]>([
    "paneer-butter-masala",
    "rose-pistachio-ice-cream",
  ]);
  const [isDrawerOpen, setDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      const saved = localStorage.getItem("kwality_cart_v1");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed.items)) setItems(parsed.items);
        if (parsed.branchId) setBranchId(parsed.branchId);
        if (parsed.orderType) setOrderType(parsed.orderType);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "kwality_cart_v1",
        JSON.stringify({ items, branchId, orderType })
      );
    } catch {
      // ignore
    }
  }, [items, branchId, orderType]);

  const toggleFavorite = (id: string) => {
    setFavorites((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const addToCart = (entry: Omit<CartEntry, "key">) => {
    const key = [
      entry.menuItem.id,
      entry.variation ?? "std",
      entry.addons.slice().sort().join(","),
      entry.spiceLevel ?? "none",
      entry.specialInstructions ?? "",
    ].join("::");

    setItems((prev) => {
      const existing = prev.find((i) => i.key === key);
      if (existing) {
        return prev.map((i) =>
          i.key === key ? { ...i, quantity: i.quantity + entry.quantity } : i
        );
      }
      return [...prev, { ...entry, key }];
    });
    setDrawerOpen(true);
  };

  const updateQty = (key: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((i) =>
          i.key === key ? { ...i, quantity: i.quantity + delta } : i
        )
        .filter((i) => i.quantity > 0)
    );
  };

  const removeItem = (key: string) => {
    setItems((prev) => prev.filter((i) => i.key !== key));
  };

  const clearCart = () => setItems([]);

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        branchId,
        setBranchId,
        orderType,
        setOrderType,
        items,
        favorites,
        toggleFavorite,
        addToCart,
        updateQty,
        removeItem,
        clearCart,
        subtotal,
        itemCount,
        isDrawerOpen,
        setDrawerOpen,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
