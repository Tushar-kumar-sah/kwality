import React from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider, useSafeAreaInsets } from "react-native-safe-area-context";
import { NavigationContainer } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { resolveMedia } from "./src/assets/mediaMap";
import { OwnerAppProvider, useOwnerApp } from "./src/context/OwnerAppContext";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { DispatchScreen } from "./src/screens/DispatchScreen";
import { MenuManageScreen } from "./src/screens/MenuManageScreen";
import { OperationsScreen } from "./src/screens/OperationsScreen";
import { OrdersScreen } from "./src/screens/OrdersScreen";
import { OwnerLoginScreen } from "./src/screens/OwnerLoginScreen";
import { OWNER_COLORS } from "./src/theme/ownerTheme";
import type {
  OwnerStackParamList,
  OwnerTabParamList,
} from "./src/types/navigation";

const Tab = createBottomTabNavigator<OwnerTabParamList>();
const Stack = createNativeStackNavigator<OwnerStackParamList>();

function OwnerTabs() {
  const { activeOrderCount } = useOwnerApp();
  const insets = useSafeAreaInsets();
  const bottomPad = Math.max(insets.bottom, 8);

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: OWNER_COLORS.red,
        tabBarInactiveTintColor: OWNER_COLORS.muted,
        tabBarStyle: {
          backgroundColor: OWNER_COLORS.ivory,
          borderTopColor: OWNER_COLORS.border,
          borderTopWidth: 1,
          height: 56 + bottomPad,
          paddingBottom: bottomPad,
          paddingTop: 6,
        },
        tabBarItemStyle: {
          justifyContent: "center",
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "700",
        },
        tabBarIcon: ({ color, size, focused }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "grid";
          if (route.name === "Dashboard") {
            iconName = focused ? "grid" : "grid-outline";
          } else if (route.name === "Orders") {
            iconName = focused ? "receipt" : "receipt-outline";
          } else if (route.name === "Dispatch") {
            iconName = focused ? "car" : "car-outline";
          } else if (route.name === "Menu") {
            iconName = focused ? "restaurant" : "restaurant-outline";
          } else if (route.name === "Operations") {
            iconName = focused ? "settings" : "settings-outline";
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen
        name="Orders"
        component={OrdersScreen}
        options={{
          tabBarBadge: activeOrderCount > 0 ? activeOrderCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: OWNER_COLORS.red,
            color: OWNER_COLORS.white,
            fontSize: 10,
            fontWeight: "800",
          },
        }}
      />
      <Tab.Screen name="Dispatch" component={DispatchScreen} />
      <Tab.Screen name="Menu" component={MenuManageScreen} />
      <Tab.Screen
        name="Operations"
        component={OperationsScreen}
        options={{ title: "More" }}
      />
    </Tab.Navigator>
  );
}

function RootRouter() {
  const { status } = useOwnerApp();

  if (status === "booting") {
    return (
      <View style={styles.bootWrap}>
        <Image
          source={resolveMedia("/images/kwality-logo.png")}
          style={styles.bootLogo}
          resizeMode="contain"
        />
        <ActivityIndicator size="large" color={OWNER_COLORS.champagne} />
        <Text style={styles.bootText}>Verifying Owner Session...</Text>
      </View>
    );
  }

  if (status === "unauthenticated") {
    return <OwnerLoginScreen />;
  }

  return (
    <NavigationContainer>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={OwnerTabs} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <OwnerAppProvider>
        <StatusBar style="light" />
        <RootRouter />
      </OwnerAppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bootWrap: {
    flex: 1,
    backgroundColor: OWNER_COLORS.burgundyDark,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  bootLogo: {
    width: 140,
    height: 48,
  },
  bootText: {
    color: OWNER_COLORS.champagne,
    fontSize: 12,
    fontWeight: "700",
  },
});
