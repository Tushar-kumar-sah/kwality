export const KWALITY_COLORS = {
  ivory: "#FAF6F0",
  cream: "#F5EDE2",
  sand: "#EFE4D3",
  border: "#E7DAC8",
  red: "#A81820",
  redDark: "#881219",
  burgundy: "#5E0D16",
  burgundyDark: "#3D070D",
  noir: "#1A0609",
  gold: "#C9A24D",
  champagne: "#EAD196",
  ink: "#241918",
  muted: "#6C5B57",
  white: "#FFFFFF",
  vegGreen: "#15803D",
  vegBg: "#DCFCE7",
} as const;

export interface CategoryThemeStyle {
  bg: string;
  cardBg: string;
  text: string;
  muted: string;
  accent: string;
  pillHex: string;
  isDark: boolean;
  subtitle: string;
}

export const CATEGORY_THEMES: Record<string, CategoryThemeStyle> = {
  "Chaat Station": {
    bg: "#FAF6F0",
    cardBg: "#FFFFFF",
    text: "#241918",
    muted: "#6C5B57",
    accent: "#A81820",
    pillHex: "#A81820",
    isDark: false,
    subtitle: "Samosas, Street Chaats, Rolls, Sandwiches & Wraps",
  },
  "South Indian Station": {
    bg: "#112A21",
    cardBg: "#18392D",
    text: "#FAF6F0",
    muted: "#CFE0D6",
    accent: "#EAD196",
    pillHex: "#1B523B",
    isDark: true,
    subtitle: "Golden Crispy Dosas, Idli & Vada Sambhar",
  },
  "Indo-Chinese Station": {
    bg: "#181211",
    cardBg: "#251C1A",
    text: "#FAF6F0",
    muted: "#D7CBC7",
    accent: "#F29D52",
    pillHex: "#B34218",
    isDark: true,
    subtitle: "Hakka Noodles, Manchurian, Momos & Chilli Specials",
  },
  "North Indian Station": {
    bg: "#1A0609",
    cardBg: "#2A0D12",
    text: "#FAF6F0",
    muted: "#DFCFC6",
    accent: "#EAD196",
    pillHex: "#881219",
    isDark: true,
    subtitle: "Dal Makhani, Karahi Paneer, Saag & Classic Curries",
  },
  "Non Veg Specialties": {
    bg: "#5D1B12",
    cardBg: "#702218",
    text: "#FAF6F0",
    muted: "#F0D9CE",
    accent: "#F5CF95",
    pillHex: "#9E2F1B",
    isDark: true,
    subtitle: "Butter Chicken, Goat Karahi, Shrimp & Fish Curries",
  },
  "Biryani Specialties": {
    bg: "#EFE4D3",
    cardBg: "#FAF6F0",
    text: "#241918",
    muted: "#63514C",
    accent: "#9C4312",
    pillHex: "#9C4312",
    isDark: false,
    subtitle: "Chicken, Goat, Shrimp & Paneer Sabz Biryani & Rice",
  },
  Combos: {
    bg: "#F5E8D0",
    cardBg: "#FFFBF4",
    text: "#2D170E",
    muted: "#6D4D3D",
    accent: "#9E5A14",
    pillHex: "#B06516",
    isDark: false,
    subtitle: "Chole Bhatura, Makki Di Roti & Saag & House Thalis",
  },
  "Tandoor Specialties": {
    bg: "#2B1506",
    cardBg: "#3B1E0A",
    text: "#FAF6F0",
    muted: "#E7D5C1",
    accent: "#F4C97A",
    pillHex: "#9A4D0D",
    isDark: true,
    subtitle: "Clay-Oven Paneer & Chicken Tikka, Tandoori & Fish",
  },
  "Paratha Station": {
    bg: "#E8EFE5",
    cardBg: "#FFFFFF",
    text: "#1A2B20",
    muted: "#485E4F",
    accent: "#2A6041",
    pillHex: "#2A6041",
    isDark: false,
    subtitle: "Plain, Aloo, Muli, Gobi, Paneer & Mix Parathas",
  },
  "Naan Station": {
    bg: "#380811",
    cardBg: "#4A0D18",
    text: "#FAF6F0",
    muted: "#EADFD4",
    accent: "#F5C7C0",
    pillHex: "#6E1023",
    isDark: true,
    subtitle: "Garlic, Butter, Chilli & Cheese Naan, Roti & Poori",
  },
  Drinks: {
    bg: "#3C2207",
    cardBg: "#4D2C0A",
    text: "#FAF6F0",
    muted: "#EADBC9",
    accent: "#F8C962",
    pillHex: "#B86B0A",
    isDark: true,
    subtitle: "Chai, Lassi, Limca, Thums Up & Milkshakes",
  },
  Desserts: {
    bg: "#F5E8D0",
    cardBg: "#FFFBF4",
    text: "#2D170E",
    muted: "#6D4D3D",
    accent: "#9E5A14",
    pillHex: "#B06516",
    isDark: false,
    subtitle: "Gulab Jamun, Gajrela, Kheer, Pastries & Rasmalai",
  },
  "Ice Creams": {
    bg: "#52122B",
    cardBg: "#651735",
    text: "#FFF7F5",
    muted: "#F2D5DF",
    accent: "#FAD1C4",
    pillHex: "#9E2550",
    isDark: true,
    subtitle: "Badshah & Mango Falooda, Sundaes, Scoops & Pints",
  },
};

export function getCategoryTheme(category: string): CategoryThemeStyle {
  return CATEGORY_THEMES[category] ?? CATEGORY_THEMES["Chaat Station"];
}
