import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { NativeModules, Platform, TurboModuleRegistry } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import {
  INITIAL_DB,
  KWALITY_TOPICS,
  subscribeKwalityRealtime,
  type Branch,
  type BranchId,
  type Coupon,
  type MenuItem,
  type Order,
  type OrderType,
  type SpiceLevel,
} from "@kwality/shared";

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

interface MobileAppContextValue {
  apiBaseUrl: string;
  branches: Branch[];
  menuItems: MenuItem[];
  coupons: Coupon[];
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
  lastOrderNumber: string;
  setLastOrderNumber: (num: string) => void;
  localOrders: Order[];
  saveLocalOrder: (order: Order) => void;
  isChatOpen: boolean;
  setChatOpen: (open: boolean) => void;
  refreshMenu: () => Promise<void>;
}

const STORAGE_KEY = "kwality_mobile_app_v1";

const PRODUCTION_API_URL = "https://www.kwalitybakersfield.com";

function resolveApiBaseUrl(): string {
  const envUrl = process.env.EXPO_PUBLIC_API_URL;
  if (envUrl) return envUrl.replace(/\/$/, "");
  if (typeof __DEV__ !== "undefined" && !__DEV__) {
    return PRODUCTION_API_URL;
  }
  if (Platform.OS === "web") return "http://localhost:3000";

  // Extract Metro bundler host IP so Expo Go on physical devices hits port 3000 automatically
  try {
    const turboSource = TurboModuleRegistry.get<{
      getConstants?: () => { scriptURL?: string };
    }>("SourceCode");
    const scriptURL: string | undefined =
      turboSource?.getConstants?.()?.scriptURL ||
      NativeModules?.SourceCode?.scriptURL;
    if (scriptURL) {
      const host = scriptURL.split("://")[1]?.split(":")[0];
      if (host && host !== "localhost") {
        return `http://${host}:3000`;
      }
    }
  } catch {
    // ignore
  }
  return Platform.OS === "android"
    ? "http://10.0.2.2:3000"
    : PRODUCTION_API_URL;
}

const MobileAppContext = createContext<MobileAppContextValue | null>(null);

export function MobileAppProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const apiBaseUrl = resolveApiBaseUrl();

  const [branches, setBranches] = useState<Branch[]>(INITIAL_DB.branches);
  const [menuItems, setMenuItems] = useState<MenuItem[]>(INITIAL_DB.menuItems);
  const [coupons, setCoupons] = useState<Coupon[]>(INITIAL_DB.coupons);
  const [branchId, setBranchId] = useState<BranchId>("california-ave");
  const [orderType, setOrderType] = useState<OrderType>("DELIVERY");
  const [items, setItems] = useState<CartEntry[]>([]);
  const [favorites, setFavorites] = useState<string[]>([
    "shahi-paneer",
    "badshah-falooda",
  ]);
  const [lastOrderNumber, setLastOrderNumber] = useState<string>("KW1084");
  const [localOrders, setLocalOrders] = useState<Order[]>(INITIAL_DB.orders);
  const [isChatOpen, setChatOpen] = useState(false);

  const refreshMenu = useCallback(async () => {
    try {
      const res = await fetch(`${apiBaseUrl}/api/menu`);
      if (!res.ok) return;
      const data = await res.json();
      if (Array.isArray(data.menuItems) && data.menuItems.length > 0) {
        setMenuItems(data.menuItems);
      }
      if (Array.isArray(data.branches) && data.branches.length > 0) {
        setBranches(data.branches);
      }
      if (Array.isArray(data.coupons)) {
        setCoupons(data.coupons);
      }
    } catch {
      // Fall back cleanly to @kwality/shared INITIAL_DB data when server is offline
    }
  }, [apiBaseUrl]);

  useEffect(() => {
    refreshMenu();
  }, [refreshMenu]);

  // Live Supabase Realtime WebSocket subscription for instant menu, price, branch-pause & promo sync
  useEffect(() => {
    const handle = subscribeKwalityRealtime({
      supabaseUrl: process.env.EXPO_PUBLIC_SUPABASE_URL,
      publishableKey: process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
      topics: [KWALITY_TOPICS.catalog],
      onEvent: () => {
        void refreshMenu();
      },
    });
    return () => handle.close();
  }, [refreshMenu]);

  useEffect(() => {
    AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        if (!raw) return;
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.items)) setItems(parsed.items);
        if (Array.isArray(parsed.favorites)) setFavorites(parsed.favorites);
        if (parsed.branchId) setBranchId(parsed.branchId);
        if (parsed.orderType) setOrderType(parsed.orderType);
        if (parsed.lastOrderNumber) setLastOrderNumber(parsed.lastOrderNumber);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    AsyncStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        items,
        favorites,
        branchId,
        orderType,
        lastOrderNumber,
      })
    ).catch(() => {});
  }, [items, favorites, branchId, orderType, lastOrderNumber]);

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

  const saveLocalOrder = (order: Order) => {
    setLocalOrders((prev) => [order, ...prev]);
    setLastOrderNumber(order.orderNumber);
  };

  const subtotal = items.reduce(
    (sum, item) => sum + item.unitPrice * item.quantity,
    0
  );
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <MobileAppContext.Provider
      value={{
        apiBaseUrl,
        branches,
        menuItems,
        coupons,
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
        lastOrderNumber,
        setLastOrderNumber,
        localOrders,
        saveLocalOrder,
        isChatOpen,
        setChatOpen,
        refreshMenu,
      }}
    >
      {children}
    </MobileAppContext.Provider>
  );
}

export function useMobileApp() {
  const ctx = useContext(MobileAppContext);
  if (!ctx) {
    throw new Error("useMobileApp must be used inside MobileAppProvider");
  }
  return ctx;
}
