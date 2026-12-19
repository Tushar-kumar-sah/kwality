import type { NavigatorScreenParams } from "@react-navigation/native";

export type MainTabParamList = {
  Home: undefined;
  Menu: { initialCategory?: string } | undefined;
  Order:
    | {
        initialMode?: "CART" | "TRACK";
        session_id?: string;
        order?: string;
        canceled?: string;
      }
    | undefined;
  Locations: undefined;
  Explore: { initialSection?: "HUB" | "CATERING" | "GALLERY" } | undefined;
};

export type RootStackParamList = {
  Tabs: NavigatorScreenParams<MainTabParamList> | undefined;
  DishDetail: { itemId: string };
};
