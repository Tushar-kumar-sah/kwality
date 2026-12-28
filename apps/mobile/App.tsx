import React from "react";
import { StatusBar } from "expo-status-bar";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { NavigationContainer, type LinkingOptions } from "@react-navigation/native";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Ionicons } from "@expo/vector-icons";
import { ChatbotModal } from "./src/components/ChatbotModal";
import { MobileAppProvider, useMobileApp } from "./src/context/MobileAppContext";
import { DishDetailScreen } from "./src/screens/DishDetailScreen";
import { ExploreScreen } from "./src/screens/ExploreScreen";
import { HomeScreen } from "./src/screens/HomeScreen";
import { LocationsScreen } from "./src/screens/LocationsScreen";
import { MenuScreen } from "./src/screens/MenuScreen";
import { OrderScreen } from "./src/screens/OrderScreen";
import { KWALITY_COLORS } from "./src/theme/kwalityTheme";
import type { MainTabParamList, RootStackParamList } from "./src/types/navigation";

const Tab = createBottomTabNavigator<MainTabParamList>();
const Stack = createNativeStackNavigator<RootStackParamList>();

function MainTabs() {
  const { itemCount } = useMobileApp();
  const [activeTab, setActiveTab] = React.useState<keyof MainTabParamList>("Home");

  return (
    <>
      <Tab.Navigator
        screenListeners={({ route }) => ({
          focus: () => setActiveTab(route.name as keyof MainTabParamList),
        })}
        screenOptions={({ route }) => ({
          headerShown: false,
          tabBarActiveTintColor: KWALITY_COLORS.red,
          tabBarInactiveTintColor: KWALITY_COLORS.muted,
          tabBarStyle: {
            backgroundColor: KWALITY_COLORS.ivory,
            borderTopColor: KWALITY_COLORS.border,
            height: 64,
            paddingBottom: 8,
            paddingTop: 6,
          },
          tabBarLabelStyle: {
            fontSize: 11,
            fontWeight: "700",
          },
          tabBarIcon: ({ color, size, focused }) => {
            let iconName: keyof typeof Ionicons.glyphMap = "home";
            if (route.name === "Home") {
              iconName = focused ? "home" : "home-outline";
            } else if (route.name === "Menu") {
              iconName = focused ? "restaurant" : "restaurant-outline";
            } else if (route.name === "Order") {
              iconName = focused ? "cart" : "cart-outline";
            } else if (route.name === "Locations") {
              iconName = focused ? "location" : "location-outline";
            } else if (route.name === "Explore") {
              iconName = focused ? "sparkles" : "sparkles-outline";
            }
            return <Ionicons name={iconName} size={size} color={color} />;
          },
        })}
      >
        <Tab.Screen name="Home" component={HomeScreen} />
        <Tab.Screen name="Menu" component={MenuScreen} />
        <Tab.Screen
          name="Order"
          component={OrderScreen}
          options={{
            tabBarBadge: itemCount > 0 ? itemCount : undefined,
            tabBarBadgeStyle: {
              backgroundColor: KWALITY_COLORS.red,
              color: KWALITY_COLORS.white,
              fontSize: 10,
              fontWeight: "800",
            },
          }}
        />
        <Tab.Screen name="Locations" component={LocationsScreen} />
        <Tab.Screen name="Explore" component={ExploreScreen} />
      </Tab.Navigator>

      <ChatbotModal hideFab={activeTab === "Order"} />
    </>
  );
}

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: ["kwality://", "https://www.kwalitybakersfield.com"],
  config: {
    screens: {
      Tabs: {
        screens: {
          Order: "order",
          Menu: "menu",
          Locations: "locations",
        },
      },
    },
  },
};

export default function App() {
  return (
    <SafeAreaProvider>
      <MobileAppProvider>
        <NavigationContainer linking={linking}>
          <StatusBar style="dark" />
          <Stack.Navigator screenOptions={{ headerShown: false }}>
            <Stack.Screen name="Tabs" component={MainTabs} />
            <Stack.Screen
              name="DishDetail"
              component={DishDetailScreen}
              options={{ presentation: "modal" }}
            />
          </Stack.Navigator>
        </NavigationContainer>
      </MobileAppProvider>
    </SafeAreaProvider>
  );
}
