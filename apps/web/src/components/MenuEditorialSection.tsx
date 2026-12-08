"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Check, Heart, Plus, Sparkles } from "lucide-react";
import type { MenuItem } from "@kwality/shared";
import { ScrollReveal } from "@/components/ScrollReveal";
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
  badgeBg: string;
  cardBg: string;
  ctaBg: string;
  ctaHover: string;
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
    divider: "border-[#E5D7C3]",
    watermarkColor: "text-[#241918]/[0.045]",
    badgeBg: "bg-[#A81820]/10 text-[#A81820] border-[#A81820]/20",
    cardBg:
      "bg-white border-[#E7DAC8] hover:border-[#A81820]/60 text-[#241918]",
    ctaBg: "bg-[#A81820] text-white",
    ctaHover: "hover:bg-[#881219]",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(201,162,77,0.14) 0%, transparent 60%)",
  },
  "crimson-noir": {
    isDark: true,
    pillHex: "#881219",
    sectionBg: "bg-[#1A0609]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#DFCFC6]/85",
    eyebrowColor: "text-[#EAD196]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.045]",
    badgeBg: "bg-white/10 text-[#EAD196] border-[#EAD196]/30",
    cardBg:
      "bg-[#260C10]/90 border-white/15 hover:border-[#EAD196]/60 text-white",
    ctaBg: "bg-[#EAD196] text-[#1A0609]",
    ctaHover: "hover:bg-white",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(168,24,32,0.32) 0%, transparent 62%)",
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
    badgeBg: "bg-white/10 text-[#EAD196] border-[#EAD196]/30",
    cardBg:
      "bg-[#18392D]/90 border-white/15 hover:border-[#EAD196]/60 text-white",
    ctaBg: "bg-[#EAD196] text-[#112A21]",
    ctaHover: "hover:bg-white",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(45,122,88,0.28) 0%, transparent 60%)",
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
    badgeBg: "bg-white/10 text-[#F4C97A] border-[#F4C97A]/30",
    cardBg:
      "bg-[#3B1E0A]/90 border-white/15 hover:border-[#F4C97A]/60 text-white",
    ctaBg: "bg-[#F4C97A] text-[#2B1506]",
    ctaHover: "hover:bg-white",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(217,119,6,0.26) 0%, transparent 60%)",
  },
  "terracotta-clay": {
    isDark: true,
    pillHex: "#9E2F1B",
    sectionBg: "bg-[#5D1B12]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#F0D9CE]/85",
    eyebrowColor: "text-[#F5CF95]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.05]",
    badgeBg: "bg-white/10 text-[#F5CF95] border-[#F5CF95]/30",
    cardBg:
      "bg-[#702218]/90 border-white/15 hover:border-[#F5CF95]/60 text-white",
    ctaBg: "bg-white text-[#5D1B12]",
    ctaHover: "hover:bg-[#F5CF95]",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(245,207,149,0.20) 0%, transparent 60%)",
  },
  "charcoal-ember": {
    isDark: true,
    pillHex: "#B34218",
    sectionBg: "bg-[#181211]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#D7CBC7]/85",
    eyebrowColor: "text-[#F29D52]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.045]",
    badgeBg: "bg-white/10 text-[#F29D52] border-[#F29D52]/30",
    cardBg:
      "bg-[#251C1A]/90 border-white/15 hover:border-[#F29D52]/60 text-white",
    ctaBg: "bg-[#F29D52] text-[#181211]",
    ctaHover: "hover:bg-white",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(234,88,12,0.22) 0%, transparent 60%)",
  },
  sand: {
    isDark: false,
    pillHex: "#9C4312",
    sectionBg: "bg-[#EFE4D3]",
    textPrimary: "text-[#241918]",
    textMuted: "text-[#63514C]",
    eyebrowColor: "text-[#9C4312]",
    divider: "border-[#DCCBB3]",
    watermarkColor: "text-[#241918]/[0.05]",
    badgeBg: "bg-[#9C4312]/10 text-[#9C4312] border-[#9C4312]/20",
    cardBg:
      "bg-[#FAF6F0] border-[#DDD0BC] hover:border-[#9C4312]/60 text-[#241918]",
    ctaBg: "bg-[#9C4312] text-white",
    ctaHover: "hover:bg-[#7A320B]",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(156,67,18,0.10) 0%, transparent 60%)",
  },
  "rose-velvet": {
    isDark: true,
    pillHex: "#9E2550",
    sectionBg: "bg-[#52122B]",
    textPrimary: "text-[#FFF7F5]",
    textMuted: "text-[#F2D5DF]/85",
    eyebrowColor: "text-[#FAD1C4]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.05]",
    badgeBg: "bg-white/10 text-[#FAD1C4] border-[#FAD1C4]/30",
    cardBg:
      "bg-[#651735]/90 border-white/15 hover:border-[#FAD1C4]/60 text-white",
    ctaBg: "bg-[#FAD1C4] text-[#52122B]",
    ctaHover: "hover:bg-white",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(244,114,182,0.22) 0%, transparent 60%)",
  },
  "pistachio-cream": {
    isDark: false,
    pillHex: "#2A6041",
    sectionBg: "bg-[#E8EFE5]",
    textPrimary: "text-[#1A2B20]",
    textMuted: "text-[#485E4F]",
    eyebrowColor: "text-[#2A6041]",
    divider: "border-[#CBD8C6]",
    watermarkColor: "text-[#1A2B20]/[0.05]",
    badgeBg: "bg-[#2A6041]/10 text-[#2A6041] border-[#2A6041]/20",
    cardBg:
      "bg-white border-[#CFDDC9] hover:border-[#2A6041]/60 text-[#1A2B20]",
    ctaBg: "bg-[#2A6041] text-white",
    ctaHover: "hover:bg-[#1E472F]",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(42,96,65,0.12) 0%, transparent 60%)",
  },
  burgundy: {
    isDark: true,
    pillHex: "#6E1023",
    sectionBg: "bg-[#380811]",
    textPrimary: "text-[#FAF6F0]",
    textMuted: "text-[#EADFD4]/85",
    eyebrowColor: "text-[#F5C7C0]",
    divider: "border-white/15",
    watermarkColor: "text-white/[0.05]",
    badgeBg: "bg-white/10 text-[#F5C7C0] border-[#F5C7C0]/30",
    cardBg:
      "bg-[#4A0D18]/90 border-white/15 hover:border-[#F5C7C0]/60 text-white",
    ctaBg: "bg-white text-[#380811]",
    ctaHover: "hover:bg-[#F5C7C0]",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(245,199,192,0.18) 0%, transparent 60%)",
  },
  "honey-champagne": {
    isDark: false,
    pillHex: "#B06516",
    sectionBg: "bg-[#F5E8D0]",
    textPrimary: "text-[#2D170E]",
    textMuted: "text-[#6D4D3D]",
    eyebrowColor: "text-[#9E5A14]",
    divider: "border-[#DFCAA8]",
    watermarkColor: "text-[#2D170E]/[0.05]",
    badgeBg: "bg-[#B06516]/10 text-[#9E5A14] border-[#B06516]/20",
    cardBg:
      "bg-[#FFFBF4] border-[#E2CFAF] hover:border-[#B06516]/60 text-[#2D170E]",
    ctaBg: "bg-[#B06516] text-white",
    ctaHover: "hover:bg-[#8C4D0D]",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(176,101,22,0.12) 0%, transparent 60%)",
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
    badgeBg: "bg-white/10 text-[#F8C962] border-[#F8C962]/30",
    cardBg:
      "bg-[#4D2C0A]/90 border-white/15 hover:border-[#F8C962]/60 text-white",
    ctaBg: "bg-[#F8C962] text-[#3C2207]",
    ctaHover: "hover:bg-white",
    spotlight:
      "radial-gradient(circle at 80% 20%, rgba(248,201,98,0.20) 0%, transparent 60%)",
  },
};

export const CATEGORY_THEME_META: Record<
  string,
  Omit<MenuSectionMeta, "id" | "number" | "categories">
> = {
  Starters: {
    eyebrow: "Starters",
    headline: "Crisp Samosas, Street Chaats, Wraps & Pakoras.",
    subline:
      "Crispy Punjabi samosas, chaats, wraps, paratha combos, Hakka noodles & savory starters.",
    watermark: "STARTERS & CHAATS",
    theme: "ivory",
  },
  "Main Veg Course": {
    eyebrow: "Main Veg Course",
    headline: "Slow-Simmered Vegetarian Heritage.",
    subline:
      "Creamy Dal Makhani, Shahi & Saag Paneer, Veg Biryani, Makki Roti & Saag, and Veg Combo platters (16oz / 32oz).",
    watermark: "MAIN VEG COURSE",
    theme: "crimson-noir",
  },
  "Main Non-Veg": {
    eyebrow: "Main Non-Veg",
    headline: "Rich Curries, Dum Biryani & Clay-Oven Classics.",
    subline:
      "Butter Chicken, Chicken Tikka Masala, Goat Curry Masala, Dum Biryani & Non Veg Combo (16oz / 32oz).",
    watermark: "MAIN NON-VEG",
    theme: "terracotta-clay",
  },
  "South Indian": {
    eyebrow: "South Indian",
    headline: "Golden Crispy Dosas & Temple Spices.",
    subline:
      "Fermented rice-lentil crepes roasted golden crisp with tempered mustard seed, curry leaf sambar & fresh chutney.",
    watermark: "SOUTH INDIAN",
    theme: "cardamom-forest",
  },
  Breads: {
    eyebrow: "Breads",
    headline: "Hand-Stretched Naan, Tandoori Roti & Parathas.",
    subline:
      "Baked fresh to order inside our glowing clay tandoor or hot griddle — from Garlic Naan to Makki Ki Roti.",
    watermark: "FRESH BREADS",
    theme: "saffron-roast",
  },
  Rice: {
    eyebrow: "Rice",
    headline: "Steamed Basmati & Vegetable Pulao.",
    subline:
      "Fluffy long-grain aged basmati rice and fragrant garden vegetable pulao prepared fresh.",
    watermark: "AROMATIC RICE",
    theme: "sand",
  },
  Accompaniments: {
    eyebrow: "Accompaniments",
    headline: "Cool Homemade Dahi & Crisp Cucumber Raita.",
    subline:
      "Velvety yogurt and cooling garden vegetable raita in 16oz and 32oz portions to balance every spice.",
    watermark: "ACCOMPANIMENTS",
    theme: "charcoal-ember",
  },
  Desserts: {
    eyebrow: "Desserts",
    headline: "Warm Gulab Jamun, Gajrela & Royal Kheer.",
    subline:
      "Traditional warm carrot halwa, saffron rice kheer, and syrup-soaked gulab jamun.",
    watermark: "INDIAN DESSERTS",
    theme: "honey-champagne",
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
  Drinks: {
    eyebrow: "Drinks",
    headline: "Chilled Lassis, Masala Tea & Indian Sodas.",
    subline:
      "Sweet & Mango Lassi, Masala Chaas, ginger-cardamom Masala Tea, Limca, Thums Up & chilled refreshments.",
    watermark: "DRINKS & LASSI",
    theme: "mango-spice",
  },
};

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
  const sectionRef = useRef<HTMLElement | null>(null);
  const [watermarkDrift, setWatermarkDrift] = useState(0);
  const [addedId, setAddedId] = useState<string | null>(null);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const el = sectionRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          const progress =
            (window.innerHeight - rect.top) /
            (window.innerHeight + rect.height);
          const clamped = Math.max(0, Math.min(1, progress));
          const dir = sectionIndex % 2 === 0 ? -1 : 1;
          setWatermarkDrift((clamped - 0.5) * 140 * dir);
        }
        raf = 0;
      });
    };

    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, [sectionIndex]);

  if (items.length === 0) return null;

  const theme = THEME_STYLES[meta.theme];
  const isDark = theme.isDark;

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
      ref={sectionRef}
      id={`section-${meta.id}`}
      className={`relative overflow-hidden py-14 sm:py-20 border-b transition-colors duration-700 ${theme.sectionBg} ${theme.divider} scroll-mt-24`}
    >
      {/* Ambient Radial Spotlight */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{ background: theme.spotlight }}
      />

      {/* Scroll-Driven Horizontal Parallax Background Watermark */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-10 flex items-center justify-center overflow-hidden"
      >
        <span
          style={{
            transform: `translate3d(${watermarkDrift}px, 0, 0)`,
            willChange: "transform",
          }}
          className={`font-serif text-[4.5rem] sm:text-[7.5rem] lg:text-[10rem] font-extrabold uppercase tracking-wider whitespace-nowrap transition-transform duration-150 ease-out ${theme.watermarkColor}`}
        >
          {meta.watermark}
        </span>
      </div>

      <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6">
        {/* Clean Editorial Section Header */}
        <ScrollReveal>
          <div
            className={`pb-8 mb-8 border-b ${theme.divider} flex flex-col lg:flex-row lg:items-end justify-between gap-5`}
          >
            <div className="max-w-2xl">
              <div className="flex items-center gap-3 mb-2.5">
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] ${theme.badgeBg}`}
                >
                  {meta.number} · {meta.eyebrow}
                </span>
                <span
                  className={`hidden sm:inline-block h-px w-16 ${
                    isDark ? "bg-white/25" : "bg-[#241918]/20"
                  }`}
                />
              </div>
              <h2
                className={`font-serif text-3xl sm:text-4xl lg:text-5xl font-bold leading-tight tracking-tight ${theme.textPrimary}`}
              >
                {meta.headline}
              </h2>
            </div>

            <div className="flex flex-col lg:items-end gap-2 max-w-md">
              <p
                className={`text-xs sm:text-sm leading-relaxed lg:text-right ${theme.textMuted}`}
              >
                {meta.subline}
              </p>
              <span
                className={`inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-widest ${theme.eyebrowColor}`}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {items.length} {items.length === 1 ? "Dish" : "Dishes"} Ready to Order
              </span>
            </div>
          </div>
        </ScrollReveal>

        {/* Clear, Scannable Animated Menu Card Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map((item, idx) => {
            const isFav = favorites.includes(item.id);
            const isAdded = addedId === item.id;

            return (
              <ScrollReveal
                key={item.id}
                direction="up"
                delayMs={(idx % 4) * 85}
                className="h-full"
              >
                <article
                  className={`group h-full rounded-2xl border shadow-sm hover:shadow-2xl transition-all duration-500 hover:-translate-y-2 overflow-hidden flex flex-col ${theme.cardBg}`}
                >
                  {/* Dish Photo with Hover Zoom & Clean Badges */}
                  <div className="relative h-48 overflow-hidden bg-black/10">
                    <Link href={`/menu/${item.id}`} className="block w-full h-full">
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover group-hover:scale-108 transition-transform duration-700"
                      />
                    </Link>

                    <div className="absolute top-3 left-3 flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-bold bg-white/95 shadow-xs ${
                          item.isVegetarian ? "text-emerald-800" : "text-[#A81820]"
                        }`}
                      >
                        <span
                          className={`w-2 h-2 rounded-full ${
                            item.isVegetarian ? "bg-emerald-600" : "bg-[#A81820]"
                          }`}
                        />
                        {item.isVegetarian ? "Veg" : "Non-Veg"}
                      </span>

                      {item.popular && (
                        <span className="rounded-full px-2.5 py-0.5 text-[10px] font-bold bg-[#241918]/90 text-[#EAD196] shadow-xs">
                          Popular
                        </span>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => toggleFavorite(item.id)}
                      aria-label={`Favorite ${item.name}`}
                      className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-sm transition cursor-pointer"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          isFav ? "fill-[#A81820] text-[#A81820]" : "text-[#6C5B57]"
                        }`}
                      />
                    </button>
                  </div>

                  {/* Card Body: Clear Title, Description, Price & Instant Add */}
                  <div className="p-5 flex-1 flex flex-col justify-between gap-4">
                    <div>
                      <div className="flex items-center justify-between gap-2 mb-1">
                        <span
                          className={`text-[10px] font-bold uppercase tracking-[0.18em] ${theme.eyebrowColor}`}
                        >
                          {item.category}
                        </span>
                        {item.supportsSpiceLevel && (
                          <span className={`text-[10px] ${theme.textMuted}`}>
                            Custom Spice
                          </span>
                        )}
                      </div>

                      <Link href={`/menu/${item.id}`} className="block group/title">
                        <h3
                          className={`font-serif text-lg font-bold leading-snug group-hover/title:underline underline-offset-4 ${theme.textPrimary}`}
                        >
                          {item.name}
                        </h3>
                      </Link>

                      <p
                        className={`mt-1.5 text-xs leading-relaxed line-clamp-2 ${theme.textMuted}`}
                      >
                        {item.description}
                      </p>
                    </div>

                    <div
                      className={`pt-3.5 border-t ${theme.divider} flex items-center justify-between gap-2`}
                    >
                      <div>
                        <span
                          className={`font-serif text-xl font-bold ${theme.textPrimary}`}
                        >
                          ${item.price.toFixed(2)}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <Link
                          href={`/menu/${item.id}`}
                          aria-label={`Customize ${item.name}`}
                          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2.5 py-1.5 rounded-full border transition ${
                            isDark
                              ? "border-white/20 text-white/85 hover:bg-white/10"
                              : "border-[#241918]/15 text-[#241918]/80 hover:bg-black/5"
                          }`}
                        >
                          <span>Details</span>
                          <ArrowRight className="w-3 h-3" />
                        </Link>

                        <button
                          type="button"
                          onClick={() => handleQuickAdd(item)}
                          aria-label={`Add ${item.name} to order`}
                          className={`inline-flex items-center gap-1.5 rounded-full px-4 py-2 text-xs font-bold shadow-sm transition active:scale-95 cursor-pointer ${theme.ctaBg} ${theme.ctaHover}`}
                        >
                          {isAdded ? (
                            <>
                              <Check className="w-3.5 h-3.5" />
                              <span>Added</span>
                            </>
                          ) : (
                            <>
                              <Plus className="w-3.5 h-3.5" />
                              <span>Add</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </article>
              </ScrollReveal>
            );
          })}
        </div>
      </div>
    </section>
  );
}
