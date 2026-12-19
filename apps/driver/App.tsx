import React from "react";
import { ActivityIndicator, Image, StyleSheet, Text, View } from "react-native";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import {
  createNavigationContainerRef,
  NavigationContainer,
} from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { DriverOrderAlertModal } from "./src/components/DriverOrderAlertModal";
import { DriverAppProvider, useDriverApp } from "./src/context/DriverAppContext";
import { ActiveDeliveryScreen } from "./src/screens/ActiveDeliveryScreen";
import { DeliveryQueueScreen } from "./src/screens/DeliveryQueueScreen";
import { DriverLoginScreen } from "./src/screens/DriverLoginScreen";
import { DriverProfileScreen } from "./src/screens/DriverProfileScreen";
import { EarningsScreen } from "./src/screens/EarningsScreen";
import { DRIVER_COLORS } from "./src/theme/driverTheme";
import type {
  DriverStackParamList,
  DriverTabParamList,
} from "./src/types/navigation";

const Tab = createBottomTabNavigator<DriverTabParamList>();
const Stack = createNativeStackNavigator<DriverStackParamList>();
const navRef = createNavigationContainerRef<DriverStackParamList>();

function DriverTabs() {
  const { state } = useDriverApp();
  const queueCount = state?.openQueueOrders.length ?? 0;

  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarActiveTintColor: DRIVER_COLORS.red,
        tabBarInactiveTintColor: DRIVER_COLORS.muted,
        tabBarStyle: {
          backgroundColor: DRIVER_COLORS.ivory,
          borderTopColor: DRIVER_COLORS.border,
          height: 64,
          paddingBottom: 8,
          paddingTop: 6,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: "700",
        },
        tabBarIcon: ({ color, size, focused }) => {
          let iconName: keyof typeof Ionicons.glyphMap = "navigate";
          if (route.name === "ActiveRun") {
            iconName = focused ? "navigate" : "navigate-outline";
          } else if (route.name === "Queue") {
            iconName = focused ? "list" : "list-outline";
          } else if (route.name === "Earnings") {
            iconName = focused ? "wallet" : "wallet-outline";
          } else if (route.name === "Profile") {
            iconName = focused ? "person" : "person-outline";
          }
          return <Ionicons name={iconName} size={size} color={color} />;
        },
      })}
    >
      <Tab.Screen
        name="ActiveRun"
        component={ActiveDeliveryScreen}
        options={{ title: "Active Run" }}
      />
      <Tab.Screen
        name="Queue"
        component={DeliveryQueueScreen}
        options={{
          title: "Open Queue",
          tabBarBadge: queueCount > 0 ? queueCount : undefined,
          tabBarBadgeStyle: {
            backgroundColor: DRIVER_COLORS.red,
            color: DRIVER_COLORS.white,
            fontSize: 10,
            fontWeight: "800",
          },
        }}
      />
      <Tab.Screen
        name="Earnings"
        component={EarningsScreen}
        options={{ title: "Trips & Pay" }}
      />
      <Tab.Screen
        name="Profile"
        component={DriverProfileScreen}
        options={{ title: "Profile" }}
      />
    </Tab.Navigator>
  );
}

function DriverRoot() {
  const { status } = useDriverApp();

  if (status === "booting") {
    return (
      <View style={styles.bootWrap}>
        <Image
          source={require("./assets/images/kwality-logo.png")}
          style={styles.bootLogo}
          resizeMode="contain"
        />
        <ActivityIndicator size="large" color={DRIVER_COLORS.champagne} />
        <Text style={styles.bootText}>Connecting Kwality Fleet...</Text>
      </View>
    );
  }

  if (status === "unauthenticated") {
    return <DriverLoginScreen />;
  }

  return (
    <NavigationContainer ref={navRef}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Tabs" component={DriverTabs} />
      </Stack.Navigator>
      <DriverOrderAlertModal
        onOpenActiveRun={() => {
          if (navRef.isReady()) {
            navRef.navigate("Tabs", { screen: "ActiveRun" } as never);
          }
        }}
      />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <DriverAppProvider>
        <StatusBar style="light" />
        <DriverRoot />
      </DriverAppProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  bootWrap: {
    flex: 1,
    backgroundColor: DRIVER_COLORS.burgundyDark,
    alignItems: "center",
    justifyContent: "center",
    gap: 14,
  },
  bootLogo: {
    width: 140,
    height: 48,
  },
  bootText: {
    color: DRIVER_COLORS.champagne,
    fontSize: 12,
    fontWeight: "700",
  },
});
