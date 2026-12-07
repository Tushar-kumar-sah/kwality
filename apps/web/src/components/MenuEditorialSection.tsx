"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  Plus,
  Sparkles,
} from "lucide-react";
import type { MenuItem } from "@kwality/shared";
import { useCart } from "@/context/CartContext";

export type EditorialTheme =
  | "ivory"
  | "crimson-noir"
  | "cardamom-forest"
  | "saffron-roast"
  | "terracotta-clay"
  | "charcoal-ember"
  | "sand"
  | "rose-velvet"
  | "pistachio-cream"
  | "burgundy"
  | "honey-champagne"
  | "mango-spice";

export interface MenuSectionMeta {
  id: string;
  number: string;
  eyebrow: string;
  headline: string;
  subline: string;
  watermark: string;
  categories: readonly string[];
  theme: EditorialTheme;
}

interface ThemeToken {
  isDark: boolean;
  pillHex: string;
  sectionBg: string;
  textPrimary: string;
  textMuted: string;
  eyebrowColor: string;
  divider: string;
  watermarkColor: string;
  plateRing: string;
  controlBtn: string;
  ctaBg: string;
  ctaHover: string;
  cardBg: string;
  cardActive: string;
  progressTrack: string;
  progressFill: string;
  spotlight: string;
}

export const THEME_STYLES: Record<EditorialTheme, ThemeToken> = {
  ivory: {
    isDark: false,
    pillHex: "#A81820",
    sectionBg: "bg-[#FAF6F0]",
    textPrimary: "text-[#241918]",
    textMuted: "text-[#6C5B57]",
    eyebrowColor: "text-[#A81820]",
    divider: "border-[#E3D5C1]",
    watermarkColor: "text-[#241918]/[0.05]",
    plateRing:
      "bg-white border-[#E5D7C3] shadow-[0_28px_55px_rgba(36,25,24,0.18)]",
    controlBtn:
      "bg-white hover:bg-[#A81820] text-[#241918] hover:text-white border-[#DFD1BD] shadow-xs",
    ctaBg: "bg-[#A81820] text-white",
    ctaHover: "hover:bg-[#881219]",
    cardBg:
      "bg-white/85 border-[#E7DAC8] hover:border-[#A81820]/60 text-[#241918]",
    cardActive: "bg-white border-[#A81820] ring-2 ring-[#A81820]/20 shadow-md",
    progressTrack: "bg-[#241918]/12",
    progressFill: "bg-[#A81820]",
    spotlight:
      "radial-gradient(circle at 60% 45%, rgba(201,162,77,0.14) 0%, transparent 65%)",
  },
  "crimson-noir": {
    isDark: true,
    pillHex: "#881219",
    sectionBg: "bg-[#1A0609]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#DFCFC6]/80",
    eyebrowColor: "text-[#EAD196]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.045]",
    plateRing:
      "bg-[#2C0B10] border-white/20 shadow-[0_32px_65px_rgba(0,0,0,0.72)]",
    controlBtn:
      "bg-white/10 hover:bg-white text-white hover:text-[#1A0609] border-white/25",
    ctaBg: "bg-[#EAD196] text-[#1A0609]",
    ctaHover: "hover:bg-white",
    cardBg:
      "bg-white/[0.06] border-white/12 hover:border-[#EAD196]/60 text-white",
    cardActive:
      "bg-white/[0.14] border-[#EAD196] ring-2 ring-[#EAD196]/25 shadow-lg",
    progressTrack: "bg-white/15",
    progressFill: "bg-[#EAD196]",
    spotlight:
      "radial-gradient(circle at 62% 45%, rgba(168,24,32,0.32) 0%, rgba(0,0,0,0) 68%)",
  },
  "cardamom-forest": {
    isDark: true,
    pillHex: "#1B523B",
    sectionBg: "bg-[#112A21]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#CFE0D6]/85",
    eyebrowColor: "text-[#EAD196]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.05]",
    plateRing:
      "bg-[#1B3D30] border-[#EAD196]/25 shadow-[0_32px_65px_rgba(0,0,0,0.6)]",
    controlBtn:
      "bg-white/10 hover:bg-[#EAD196] text-white hover:text-[#112A21] border-white/25",
    ctaBg: "bg-[#EAD196] text-[#112A21]",
    ctaHover: "hover:bg-white",
    cardBg:
      "bg-white/[0.07] border-white/12 hover:border-[#EAD196]/60 text-white",
    cardActive:
      "bg-white/[0.15] border-[#EAD196] ring-2 ring-[#EAD196]/25 shadow-lg",
    progressTrack: "bg-white/15",
    progressFill: "bg-[#EAD196]",
    spotlight:
      "radial-gradient(circle at 60% 45%, rgba(45,122,88,0.28) 0%, transparent 65%)",
  },
  "saffron-roast": {
    isDark: true,
    pillHex: "#9A4D0D",
    sectionBg: "bg-[#2B1506]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#E7D5C1]/85",
    eyebrowColor: "text-[#F4C97A]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.05]",
    plateRing:
      "bg-[#3E200B] border-[#F4C97A]/25 shadow-[0_32px_65px_rgba(0,0,0,0.65)]",
    controlBtn:
      "bg-white/10 hover:bg-[#F4C97A] text-white hover:text-[#2B1506] border-white/25",
    ctaBg: "bg-[#F4C97A] text-[#2B1506]",
    ctaHover: "hover:bg-white",
    cardBg:
      "bg-white/[0.07] border-white/12 hover:border-[#F4C97A]/60 text-white",
    cardActive:
      "bg-white/[0.15] border-[#F4C97A] ring-2 ring-[#F4C97A]/25 shadow-lg",
    progressTrack: "bg-white/15",
    progressFill: "bg-[#F4C97A]",
    spotlight:
      "radial-gradient(circle at 60% 45%, rgba(217,119,6,0.26) 0%, transparent 65%)",
  },
  "terracotta-clay": {
    isDark: true,
    pillHex: "#9E2F1B",
    sectionBg: "bg-[#5D1B12]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#F0D9CE]/85",
    eyebrowColor: "text-[#F5CF95]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.055]",
    plateRing:
      "bg-[#762519] border-[#F5CF95]/25 shadow-[0_32px_65px_rgba(0,0,0,0.58)]",
    controlBtn:
      "bg-white/10 hover:bg-white text-white hover:text-[#5D1B12] border-white/25",
    ctaBg: "bg-white text-[#5D1B12]",
    ctaHover: "hover:bg-[#F5CF95]",
    cardBg:
      "bg-black/20 border-white/15 hover:border-[#F5CF95]/60 text-white",
    cardActive:
      "bg-black/35 border-[#F5CF95] ring-2 ring-[#F5CF95]/25 shadow-lg",
    progressTrack: "bg-white/20",
    progressFill: "bg-[#F5CF95]",
    spotlight:
      "radial-gradient(circle at 62% 45%, rgba(245,207,149,0.18) 0%, transparent 65%)",
  },
  "charcoal-ember": {
    isDark: true,
    pillHex: "#B34218",
    sectionBg: "bg-[#181211]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#D7CBC7]/80",
    eyebrowColor: "text-[#F29D52]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.045]",
    plateRing:
      "bg-[#29201E] border-[#F29D52]/25 shadow-[0_32px_65px_rgba(0,0,0,0.75)]",
    controlBtn:
      "bg-white/10 hover:bg-[#F29D52] text-white hover:text-[#181211] border-white/25",
    ctaBg: "bg-[#F29D52] text-[#181211]",
    ctaHover: "hover:bg-white",
    cardBg:
      "bg-white/[0.06] border-white/12 hover:border-[#F29D52]/60 text-white",
    cardActive:
      "bg-white/[0.14] border-[#F29D52] ring-2 ring-[#F29D52]/25 shadow-lg",
    progressTrack: "bg-white/15",
    progressFill: "bg-[#F29D52]",
    spotlight:
      "radial-gradient(circle at 60% 45%, rgba(234,88,12,0.22) 0%, transparent 65%)",
  },
  sand: {
    isDark: false,
    pillHex: "#9C4312",
    sectionBg: "bg-[#EFE4D3]",
    textPrimary: "text-[#241918]",
    textMuted: "text-[#63514C]",
    eyebrowColor: "text-[#9C4312]",
    divider: "border-[#DCCBB3]",
    watermarkColor: "text-[#241918]/[0.055]",
    plateRing:
      "bg-[#FAF6F0] border-[#D9C7AE] shadow-[0_28px_55px_rgba(36,25,24,0.18)]",
    controlBtn:
      "bg-[#FAF6F0] hover:bg-[#9C4312] text-[#241918] hover:text-white border-[#D6C4AB] shadow-xs",
    ctaBg: "bg-[#9C4312] text-white",
    ctaHover: "hover:bg-[#7A320B]",
    cardBg:
      "bg-[#FAF6F0]/80 border-[#DDD0BC] hover:border-[#9C4312]/60 text-[#241918]",
    cardActive:
      "bg-[#FAF6F0] border-[#9C4312] ring-2 ring-[#9C4312]/20 shadow-md",
    progressTrack: "bg-[#241918]/12",
    progressFill: "bg-[#9C4312]",
    spotlight:
      "radial-gradient(circle at 60% 45%, rgba(156,67,18,0.10) 0%, transparent 65%)",
  },
  "rose-velvet": {
    isDark: true,
    pillHex: "#9E2550",
    sectionBg: "bg-[#52122B]",
    textPrimary: "text-[#FFF7F5]",
    textMuted: "text-[#F2D5DF]/85",
    eyebrowColor: "text-[#FAD1C4]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.055]",
    plateRing:
      "bg-[#6C1A3A] border-[#FAD1C4]/25 shadow-[0_32px_65px_rgba(0,0,0,0.6)]",
    controlBtn:
      "bg-white/10 hover:bg-[#FAD1C4] text-white hover:text-[#52122B] border-white/25",
    ctaBg: "bg-[#FAD1C4] text-[#52122B]",
    ctaHover: "hover:bg-white",
    cardBg:
      "bg-black/20 border-white/15 hover:border-[#FAD1C4]/60 text-white",
    cardActive:
      "bg-black/35 border-[#FAD1C4] ring-2 ring-[#FAD1C4]/25 shadow-lg",
    progressTrack: "bg-white/20",
    progressFill: "bg-[#FAD1C4]",
    spotlight:
      "radial-gradient(circle at 60% 45%, rgba(244,114,182,0.22) 0%, transparent 65%)",
  },
  "pistachio-cream": {
    isDark: false,
    pillHex: "#2A6041",
    sectionBg: "bg-[#E8EFE5]",
    textPrimary: "text-[#1A2B20]",
    textMuted: "text-[#485E4F]",
    eyebrowColor: "text-[#2A6041]",
    divider: "border-[#CBD8C6]",
    watermarkColor: "text-[#1A2B20]/[0.055]",
    plateRing:
      "bg-white border-[#C5D5BF] shadow-[0_28px_55px_rgba(26,43,32,0.16)]",
    controlBtn:
      "bg-white hover:bg-[#2A6041] text-[#1A2B20] hover:text-white border-[#C4D4BE] shadow-xs",
    ctaBg: "bg-[#2A6041] text-white",
    ctaHover: "hover:bg-[#1E472F]",
    cardBg:
      "bg-white/85 border-[#CFDDC9] hover:border-[#2A6041]/60 text-[#1A2B20]",
    cardActive:
      "bg-white border-[#2A6041] ring-2 ring-[#2A6041]/20 shadow-md",
    progressTrack: "bg-[#1A2B20]/12",
    progressFill: "bg-[#2A6041]",
    spotlight:
      "radial-gradient(circle at 60% 45%, rgba(42,96,65,0.12) 0%, transparent 65%)",
  },
  burgundy: {
    isDark: true,
    pillHex: "#6E1023",
    sectionBg: "bg-[#380811]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#EADFD4]/80",
    eyebrowColor: "text-[#F5C7C0]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.05]",
    plateRing:
      "bg-[#4F0C19] border-white/25 shadow-[0_32px_65px_rgba(0,0,0,0.65)]",
    controlBtn:
      "bg-white/10 hover:bg-[#F5C7C0] text-white hover:text-[#380811] border-white/25",
    ctaBg: "bg-white text-[#380811]",
    ctaHover: "hover:bg-[#F5C7C0]",
    cardBg:
      "bg-black/20 border-white/15 hover:border-[#F5C7C0]/60 text-white",
    cardActive:
      "bg-black/35 border-[#F5C7C0] ring-2 ring-[#F5C7C0]/25 shadow-lg",
    progressTrack: "bg-white/20",
    progressFill: "bg-[#F5C7C0]",
    spotlight:
      "radial-gradient(circle at 62% 45%, rgba(245,199,192,0.16) 0%, transparent 65%)",
  },
  "honey-champagne": {
    isDark: false,
    pillHex: "#B06516",
    sectionBg: "bg-[#F5E8D0]",
    textPrimary: "text-[#2D170E]",
    textMuted: "text-[#6D4D3D]",
    eyebrowColor: "text-[#9E5A14]",
    divider: "border-[#DFCAA8]",
    watermarkColor: "text-[#2D170E]/[0.055]",
    plateRing:
      "bg-[#FFFBF4] border-[#DCC39B] shadow-[0_28px_55px_rgba(45,23,14,0.18)]",
    controlBtn:
      "bg-[#FFFBF4] hover:bg-[#B06516] text-[#2D170E] hover:text-white border-[#D9BE94] shadow-xs",
    ctaBg: "bg-[#B06516] text-white",
    ctaHover: "hover:bg-[#8C4D0D]",
    cardBg:
      "bg-[#FFFBF4]/80 border-[#E2CFAF] hover:border-[#B06516]/60 text-[#2D170E]",
    cardActive:
      "bg-[#FFFBF4] border-[#B06516] ring-2 ring-[#B06516]/20 shadow-md",
    progressTrack: "bg-[#2D170E]/12",
    progressFill: "bg-[#B06516]",
    spotlight:
      "radial-gradient(circle at 60% 45%, rgba(176,101,22,0.12) 0%, transparent 65%)",
  },
  "mango-spice": {
    isDark: true,
    pillHex: "#B86B0A",
    sectionBg: "bg-[#3C2207]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#EADBC9]/85",
    eyebrowColor: "text-[#F8C962]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.05]",
    plateRing:
      "bg-[#52300B] border-[#F8C962]/25 shadow-[0_32px_65px_rgba(0,0,0,0.62)]",
    controlBtn:
      "bg-white/10 hover:bg-[#F8C962] text-white hover:text-[#3C2207] border-white/25",
    ctaBg: "bg-[#F8C962] text-[#3C2207]",
    ctaHover: "hover:bg-white",
    cardBg:
      "bg-black/20 border-white/15 hover:border-[#F8C962]/60 text-white",
    cardActive:
      "bg-black/35 border-[#F8C962] ring-2 ring-[#F8C962]/25 shadow-lg",
    progressTrack: "bg-white/20",
    progressFill: "bg-[#F8C962]",
    spotlight:
      "radial-gradient(circle at 60% 45%, rgba(248,201,98,0.2) 0%, transparent 65%)",
  },
};

export const CATEGORY_THEME_META: Record<
  string,
  Omit<MenuSectionMeta, "id" | "number" | "categories">
> = {
  "North Indian": {
    eyebrow: "North Indian",
    headline: "Royal Mughlai & Punjabi Heritage.",
    subline:
      "Slow-simmered gravies, hand-stretched breads, and aromatic whole-spice recipes passed down for generations.",
    watermark: "NORTH INDIAN",
    theme: "crimson-noir",
  },
  "South Indian": {
    eyebrow: "South Indian",
    headline: "Golden Crispy Dosas & Temple Spices.",
    subline:
      "Fermented rice-lentil crepes roasted golden crisp with tempered mustard seed, curry leaf sambar & fresh chutney.",
    watermark: "SOUTH INDIAN",
    theme: "cardamom-forest",
  },
  Appetizers: {
    eyebrow: "Appetizers",
    headline: "Golden Crispness & Artisanal Starters.",
    subline:
      "Hand-crafted pakoras and savory starters fried light and served piping hot with mint and tamarind chutneys.",
    watermark: "APPETIZERS",
    theme: "ivory",
  },
  Biryani: {
    eyebrow: "Biryani",
    headline: "Royal Saffron Dum Basmati.",
    subline:
      "Long-grain aged basmati layered with caramelized onions, mint, and slow-sealed aromatic dum spices.",
    watermark: "DUM BIRYANI",
    theme: "saffron-roast",
  },
  Curries: {
    eyebrow: "Curries",
    headline: "Velvety Slow-Simmered Curries.",
    subline:
      "Rich tomato-cashew bases, roasted garlic, and fenugreek butter simmered low for deep warmth.",
    watermark: "CURRIES",
    theme: "terracotta-clay",
  },
  Tandoori: {
    eyebrow: "Tandoori",
    headline: "Charcoal Clay-Oven Perfection.",
    subline:
      "24-hour spiced yogurt marinades charred over glowing embers for unmistakable smoky tenderness.",
    watermark: "TANDOOR FIRE",
    theme: "charcoal-ember",
  },
  "Snacks & Chaats": {
    eyebrow: "Snacks & Chaats",
    headline: "Vibrant Delhi Street Chaats.",
    subline:
      "Sweet, tangy, spicy, and crunchy textures layered with whipped yogurt, pomegranate, and crispy sev.",
    watermark: "CHAAT BAZAAR",
    theme: "sand",
  },
  "Ice Creams": {
    eyebrow: "Ice Creams",
    headline: "Small-Batch Artisanal Creamery.",
    subline:
      "Churning Alphonso mango, fragrant Damascus rose petals, and roasted pistachios since 1990.",
    watermark: "ICE CREAMS",
    theme: "rose-velvet",
  },
  Kulfi: {
    eyebrow: "Kulfi",
    headline: "Hand-Churned Malai & Saffron Kulfi.",
    subline:
      "Dense slow-reduced milk infused with green cardamom, Kashmiri saffron strands, and crushed nuts.",
    watermark: "MALAI KULFI",
    theme: "pistachio-cream",
  },
  Falooda: {
    eyebrow: "Falooda",
    headline: "Layered Rose Milk & Royal Falooda.",
    subline:
      "Chilled rose milk layered over sweet basil seeds, vermicelli sev, malai kulfi, and Kwality ice cream.",
    watermark: "ROYAL FALOODA",
    theme: "burgundy",
  },
  Desserts: {
    eyebrow: "Desserts",
    headline: "Warm Heritage Indian Sweets.",
    subline:
      "Cardamom syrup-soaked gulab jamun paired with chilled creamery scoops for unforgettable contrast.",
    watermark: "DESSERTS",
    theme: "honey-champagne",
  },
  Beverages: {
    eyebrow: "Beverages",
    headline: "Velvety Mango Lassi & Chilled Classics.",
    subline:
      "Blended whipped yogurt, Alphonso mango puree, and fragrant spices served frosty cold.",
    watermark: "BEVERAGES",
    theme: "mango-spice",
  },
};

const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const TRANSITION_MS = 680;

interface ReelState {
  active: number;
  prev: number | null;
  dir: 1 | -1;
  stepId: number;
}

export function MenuEditorialSection({
  meta,
  items,
  sectionIndex,
}: {
  meta: MenuSectionMeta;
  items: MenuItem[];
  sectionIndex: number;
}) {
  const { addToCart, favorites, toggleFavorite } = useCart();
  const [reel, setReel] = useState<ReelState>({
    active: 0,
    prev: null,
    dir: 1,
    stepId: 0,
  });
  const [addedId, setAddedId] = useState<string | null>(null);
  const cleanupRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const safeActive = items.length > 0 ? reel.active % items.length : 0;
  const safePrev =
    reel.prev !== null && reel.prev < items.length ? reel.prev : null;

  const autoPlayMs = 5000 + sectionIndex * 650;

  const transitionTo = useCallback(
    (nextIdx: number, dir: 1 | -1) => {
      if (items.length <= 1) return;
      setReel((curr) => {
        const currentIdx = curr.active % items.length;
        if (nextIdx === currentIdx) return curr;
        return {
          active: nextIdx,
          prev: currentIdx,
          dir,
          stepId: curr.stepId + 1,
        };
      });

      if (cleanupRef.current) clearTimeout(cleanupRef.current);
      cleanupRef.current = setTimeout(() => {
        setReel((curr) => ({ ...curr, prev: null }));
      }, TRANSITION_MS + 40);
    },
    [items.length]
  );

  useEffect(() => {
    setReel({ active: 0, prev: null, dir: 1, stepId: 0 });
  }, [items.length, meta.id]);

  useEffect(() => {
    return () => {
      if (cleanupRef.current) clearTimeout(cleanupRef.current);
    };
  }, []);

  useEffect(() => {
    if (items.length <= 1) return;
    const id = setTimeout(() => {
      const nextIdx = (safeActive + 1) % items.length;
      transitionTo(nextIdx, 1);
    }, autoPlayMs);
    return () => clearTimeout(id);
  }, [items.length, safeActive, reel.stepId, autoPlayMs, transitionTo]);

  if (items.length === 0) return null;

  const theme = THEME_STYLES[meta.theme];
  const current = items[safeActive];
  const previous = safePrev !== null ? items[safePrev] : null;
  const hasAnimated = reel.stepId > 0;
  const isDark = theme.isDark;

  const prevPeekIdx = (safeActive - 1 + items.length) % items.length;
  const nextPeekIdx = (safeActive + 1) % items.length;

  const handleQuickAdd = (item: MenuItem) => {
    addToCart({
      menuItem: item,
      quantity: 1,
      unitPrice: item.price,
      variation: item.variations?.[0]?.name,
      addons: [],
      spiceLevel: item.supportsSpiceLevel ? "Medium" : undefined,
    });
    setAddedId(item.id);
    setTimeout(() => {
      setAddedId((curr) => (curr === item.id ? null : curr));
    }, 1200);
  };

  return (
    <section
      id={`section-${meta.id}`}
      className={`relative overflow-hidden py-14 sm:py-20 border-b transition-colors duration-700 ${theme.sectionBg} ${theme.divider} scroll-mt-20`}
    >
      {/* Ambient Radial Studio Light */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: theme.spotlight }}
      />

      {/* Giant Background Watermark Typography */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-center overflow-hidden"
      >
        <span
          className={`font-serif text-[5.5rem] sm:text-[9rem] lg:text-[12rem] font-extrabold uppercase tracking-wider whitespace-nowrap ${theme.watermarkColor}`}
        >
          {meta.watermark}
        </span>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        {/* Top Editorial Header Row */}
        <div
          className={`pb-8 border-b ${theme.divider} grid grid-cols-1 lg:grid-cols-12 gap-6 items-end`}
        >
          <div className="lg:col-span-7">
            <div className="flex items-center gap-3 mb-3">
              <span
                className={`text-[11px] font-bold uppercase tracking-[0.24em] ${theme.eyebrowColor}`}
              >
                {meta.number} — {meta.eyebrow}
              </span>
              <span
                className={`h-px flex-1 max-w-[120px] ${
                  isDark ? "bg-white/25" : "bg-[#241918]/20"
                }`}
              />
            </div>
            <h2
              className={`font-serif text-3xl sm:text-5xl font-bold leading-[1.08] tracking-tight ${theme.textPrimary}`}
            >
              {meta.headline}
            </h2>
          </div>

          <div className="lg:col-span-5 flex flex-col lg:items-end justify-end gap-2">
            <p
              className={`text-xs sm:text-sm leading-relaxed max-w-md lg:text-right ${theme.textMuted}`}
            >
              {meta.subline}
            </p>
            <span
              className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest ${theme.eyebrowColor}`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {items.length}{" "}
              {items.length === 1 ? "Signature Dish" : "Signature Dishes"}
            </span>
          </div>
        </div>

        {/* Center Interactive Kinetic Plate Stage */}
        <div className="py-10 sm:py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Dish Narrative + Price + Add CTA */}
          <div className="lg:col-span-5 order-2 lg:order-1 relative min-h-[230px] flex items-center overflow-hidden">
            {previous && (
              <div
                key={`out-info-${reel.stepId}`}
                style={{
                  animation: `${
                    reel.dir === 1 ? "kwalityTextOutNext" : "kwalityTextOutPrev"
                  } 540ms ${EASING} both`,
                }}
                className="absolute inset-0 flex items-center pointer-events-none"
              >
                <div className="w-full space-y-3 text-center lg:text-left">
                  <span
                    className={`inline-block text-[11px] font-bold uppercase tracking-widest ${theme.eyebrowColor}`}
                  >
                    {previous.category} ·{" "}
                    {previous.isVegetarian ? "Veg" : "Non-Veg"}
                  </span>
                  <h3
                    className={`font-serif text-2xl sm:text-4xl font-bold leading-tight ${theme.textPrimary}`}
                  >
                    {previous.name}
                  </h3>
                  <p
                    className={`text-xs sm:text-sm leading-relaxed max-w-md mx-auto lg:mx-0 ${theme.textMuted}`}
                  >
                    {previous.description}
                  </p>
                </div>
              </div>
            )}

            <div
              key={`in-info-${reel.stepId}`}
              style={
                hasAnimated
                  ? {
                      animation: `${
                        reel.dir === 1
                          ? "kwalityTextInNext"
                          : "kwalityTextInPrev"
                      } 600ms ${EASING} both`,
                    }
                  : undefined
              }
              className="relative w-full space-y-3.5 text-center lg:text-left"
            >
              <div className="flex flex-wrap items-center justify-center lg:justify-start gap-2">
                <span
                  className={`text-[11px] font-bold uppercase tracking-[0.2em] ${theme.eyebrowColor}`}
                >
                  {current.category}
                </span>
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold ${
                    isDark
                      ? current.isVegetarian
                        ? "bg-emerald-600/20 text-emerald-300 border border-emerald-400/30"
                        : "bg-[#A81820]/25 text-[#F6A5AA] border border-[#A81820]/40"
                      : current.isVegetarian
                      ? "bg-emerald-100 text-emerald-800 border border-emerald-200"
                      : "bg-[#A81820]/10 text-[#A81820] border border-[#A81820]/20"
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      current.isVegetarian ? "bg-emerald-500" : "bg-[#A81820]"
                    }`}
                  />
                  {current.isVegetarian ? "Veg" : "Non-Veg"}
                </span>
                {current.popular && (
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold border ${
                      isDark
                        ? "border-white/25 text-white/90"
                        : "border-current/25 opacity-80"
                    }`}
                  >
                    House Favorite
                  </span>
                )}
              </div>

              <h3
                className={`font-serif text-3xl sm:text-4xl font-bold leading-tight ${theme.textPrimary}`}
              >
                <Link
                  href={`/menu/${current.id}`}
                  className="hover:underline underline-offset-4"
                >
                  {current.name}
                </Link>
              </h3>

              <p
                className={`text-xs sm:text-sm leading-relaxed max-w-md mx-auto lg:mx-0 ${theme.textMuted}`}
              >
                {current.description}
              </p>

              <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-3">
                <span
                  className={`font-serif text-2xl font-bold ${theme.textPrimary}`}
                >
                  ${current.price.toFixed(2)}
                </span>

                <button
                  type="button"
                  onClick={() => handleQuickAdd(current)}
                  className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-bold shadow-lg transition hover:scale-105 active:scale-95 cursor-pointer ${theme.ctaBg} ${theme.ctaHover}`}
                >
                  {addedId === current.id ? (
                    <>
                      <Check className="w-3.5 h-3.5" />
                      <span>Added to Order</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add to Order</span>
                    </>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => toggleFavorite(current.id)}
                  aria-label={`Favorite ${current.name}`}
                  className={`w-9 h-9 rounded-full border flex items-center justify-center transition cursor-pointer ${theme.controlBtn}`}
                >
                  <Heart
                    className={`w-4 h-4 ${
                      favorites.includes(current.id)
                        ? "fill-[#A81820] text-[#A81820]"
                        : ""
                    }`}
                  />
                </button>
              </div>
            </div>
          </div>

          {/* Right/Center Rotating Overhead Plate Carousel Stage */}
          <div className="lg:col-span-7 order-1 lg:order-2 relative h-[270px] sm:h-[320px] flex items-center justify-center overflow-hidden">
            {items.length > 1 && (
              <button
                type="button"
                onClick={() => transitionTo(prevPeekIdx, -1)}
                aria-label={`Preview ${items[prevPeekIdx].name}`}
                className="hidden sm:block absolute left-2 lg:left-6 z-0 w-28 h-28 md:w-36 md:h-36 rounded-full overflow-hidden opacity-30 hover:opacity-65 scale-90 hover:scale-95 transition-all duration-500 cursor-pointer border border-white/15"
              >
                <img
                  src={items[prevPeekIdx].image}
                  alt={items[prevPeekIdx].name}
                  className="w-full h-full object-cover"
                />
              </button>
            )}

            {items.length > 1 && (
              <button
                type="button"
                onClick={() => transitionTo(nextPeekIdx, 1)}
                aria-label={`Preview ${items[nextPeekIdx].name}`}
                className="hidden sm:block absolute right-2 lg:right-6 z-0 w-28 h-28 md:w-36 md:h-36 rounded-full overflow-hidden opacity-30 hover:opacity-65 scale-90 hover:scale-95 transition-all duration-500 cursor-pointer border border-white/15"
              >
                <img
                  src={items[nextPeekIdx].image}
                  alt={items[nextPeekIdx].name}
                  className="w-full h-full object-cover"
                />
              </button>
            )}

            {previous && (
              <div
                key={`out-plate-${reel.stepId}`}
                style={{
                  animation: `${
                    reel.dir === 1
                      ? "kwalityReelPlateOutNext"
                      : "kwalityReelPlateOutPrev"
                  } ${TRANSITION_MS}ms ${EASING} both`,
                }}
                className="absolute inset-0 flex items-center justify-center pointer-events-none z-10"
              >
                <div
                  className={`w-52 h-52 sm:w-64 sm:h-64 rounded-full p-2.5 border ${theme.plateRing} overflow-hidden`}
                >
                  <img
                    src={previous.image}
                    alt={previous.name}
                    className="w-full h-full rounded-full object-cover"
                  />
                </div>
              </div>
            )}

            <div
              key={`in-plate-${reel.stepId}`}
              style={
                hasAnimated
                  ? {
                      animation: `${
                        reel.dir === 1
                          ? "kwalityReelPlateInNext"
                          : "kwalityReelPlateInPrev"
                      } ${TRANSITION_MS}ms ${EASING} both`,
                    }
                  : undefined
              }
              className="relative z-20"
            >
              <Link
                href={`/menu/${current.id}`}
                className="block animate-float-slow group"
              >
                <div
                  className={`w-52 h-52 sm:w-64 sm:h-64 rounded-full p-2.5 border ${theme.plateRing} overflow-hidden`}
                >
                  <img
                    src={current.image}
                    alt={current.name}
                    className="w-full h-full rounded-full object-cover group-hover:scale-105 transition-transform duration-700"
                  />
                </div>
              </Link>
            </div>
          </div>
        </div>

        {/* Stage Control Bar */}
        <div
          className={`py-4 border-t border-b ${theme.divider} flex flex-wrap items-center justify-between gap-4`}
        >
          <div className="flex items-center gap-4 min-w-[170px]">
            <span
              className={`text-xs font-bold tracking-[0.2em] tabular-nums ${theme.textPrimary}`}
            >
              {String(safeActive + 1).padStart(2, "0")} /{" "}
              {String(items.length).padStart(2, "0")}
            </span>
            {items.length > 1 && (
              <div className="flex items-center gap-1.5 flex-1 max-w-[140px]">
                {items.map((item, idx) => (
                  <button
                    key={item.id + "-dot"}
                    type="button"
                    onClick={() =>
                      transitionTo(idx, idx >= safeActive ? 1 : -1)
                    }
                    aria-label={`Spotlight ${item.name}`}
                    className={`h-1 flex-1 rounded-full overflow-hidden cursor-pointer ${theme.progressTrack}`}
                  >
                    {idx === safeActive ? (
                      <div
                        key={`sec-prog-${reel.stepId}`}
                        style={{
                          animation: `kwalitySlideProgress ${autoPlayMs}ms linear both`,
                          transformOrigin: "left center",
                        }}
                        className={`h-full w-full ${theme.progressFill}`}
                      />
                    ) : (
                      <div
                        className={`h-full ${
                          idx < safeActive
                            ? `w-full opacity-55 ${theme.progressFill}`
                            : "w-0"
                        }`}
                      />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>

          {items.length > 1 && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                onClick={() => transitionTo(prevPeekIdx, -1)}
                aria-label={`Previous dish in ${meta.eyebrow}`}
                className={`w-10 h-10 rounded-full border flex items-center justify-center transition active:scale-90 cursor-pointer ${theme.controlBtn}`}
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => transitionTo(nextPeekIdx, 1)}
                aria-label={`Next dish in ${meta.eyebrow}`}
                className={`w-10 h-10 rounded-full border flex items-center justify-center transition active:scale-90 cursor-pointer ${theme.controlBtn}`}
              >
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          )}

          <Link
            href={`/menu/${current.id}`}
            className={`text-[11px] font-bold uppercase tracking-[0.2em] inline-flex items-center gap-1.5 transition hover:gap-2.5 ${theme.eyebrowColor}`}
          >
            <span>Inspect {current.name}</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>

        {/* Quick-Select Cards Strip Within This Section */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          {items.map((item, idx) => {
            const isSelected = idx === safeActive;
            return (
              <div
                key={item.id}
                onClick={() => transitionTo(idx, idx >= safeActive ? 1 : -1)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    transitionTo(idx, idx >= safeActive ? 1 : -1);
                  }
                }}
                className={`group rounded-2xl border p-3 flex items-center gap-3 transition-all duration-300 cursor-pointer ${
                  isSelected ? theme.cardActive : theme.cardBg
                }`}
              >
                <img
                  src={item.image}
                  alt={item.name}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 group-hover:scale-105 transition-transform duration-300"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <span
                      className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                        item.isVegetarian ? "bg-emerald-500" : "bg-[#A81820]"
                      }`}
                    />
                    <span
                      className={`text-[10px] uppercase tracking-wider font-semibold truncate ${theme.textMuted}`}
                    >
                      {item.category}
                    </span>
                  </div>
                  <p className="font-serif text-sm font-bold truncate">
                    {item.name}
                  </p>
                  <p className={`text-xs font-semibold ${theme.eyebrowColor}`}>
                    ${item.price.toFixed(2)}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleQuickAdd(item);
                  }}
                  aria-label={`Quick add ${item.name}`}
                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 transition cursor-pointer ${theme.ctaBg} ${theme.ctaHover}`}
                >
                  {addedId === item.id ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
