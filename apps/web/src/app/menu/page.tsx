"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Leaf, Flame, Volume2, VolumeX } from "lucide-react";
import { MENU_CATEGORIES, INITIAL_DB, type MenuItem } from "@kwality/shared";
import {
  CATEGORY_THEME_META,
  MenuEditorialSection,
  THEME_STYLES,
  type MenuSectionMeta,
} from "@/components/MenuEditorialSection";
import { useCart } from "@/context/CartContext";

const EDITORIAL_SECTIONS: MenuSectionMeta[] = [
  {
    id: "starters",
    number: "01",
    eyebrow: "Starters",
    headline: "Samosas, Chaats, Wraps, Parathas & Noodles.",
    subline:
      "17 crowd-pleasing starters crafted fresh — from Choley Bhature & Amritsari Kulcha to Paneer Wrap & Hakka Noodles.",
    watermark: "STARTERS",
    categories: ["Starters"],
    theme: "ivory",
  },
  {
    id: "main-veg",
    number: "02",
    eyebrow: "Main Veg Course",
    headline: "Signature Dal, Paneer Curries & Veg Platters.",
    subline:
      "Velvety Dal Makhani, Saag & Shahi Paneer, Makki Roti & Saag, Veg Biryani & Combos available in 16oz & 32oz.",
    watermark: "MAIN VEG COURSE",
    categories: ["Main Veg Course"],
    theme: "crimson-noir",
  },
  {
    id: "main-non-veg",
    number: "03",
    eyebrow: "Main Non-Veg",
    headline: "Butter Chicken, Goat Curry & Dum Biryani.",
    subline:
      "Char-grilled Chicken Tikka Masala, rich Butter Chicken, Goat Curry Masala, Biryani & Combos in 16oz & 32oz.",
    watermark: "MAIN NON-VEG",
    categories: ["Main Non-Veg"],
    theme: "terracotta-clay",
  },
  {
    id: "south-indian",
    number: "04",
    eyebrow: "South Indian",
    headline: "Golden Crispy Dosas & Temple Spices.",
    subline:
      "Fermented rice & lentil crepes filled with spiced potato masala, served hot with sambar and coconut chutney.",
    watermark: "SOUTH INDIAN",
    categories: ["South Indian"],
    theme: "cardamom-forest",
  },
  {
    id: "breads-rice-sides",
    number: "05",
    eyebrow: "Breads, Rice & Accompaniments",
    headline: "Tandoor Naan, Makki Roti, Basmati Rice & Raita.",
    subline:
      "Fresh Tava & Tandoori Roti, Garlic Naan, Methi Paratha, Steamed Basmati, Pulao Rice, Plain Yogurt & Raita.",
    watermark: "BREADS & SIDES",
    categories: ["Breads", "Rice", "Accompaniments"],
    theme: "saffron-roast",
  },
  {
    id: "desserts-creamery",
    number: "06",
    eyebrow: "Desserts, Ice Creams & Kulfi",
    headline: "Gulab Jamun, Gajrela, Kheer & Artisanal Creamery.",
    subline:
      "Warm classic sweets paired with hand-churned Rose Pistachio ice cream, Malai Kulfi & Royal Kulfi Falooda.",
    watermark: "SWEETS & CREAMERY",
    categories: ["Desserts", "Ice Creams", "Kulfi", "Falooda"],
    theme: "burgundy",
  },
  {
    id: "drinks",
    number: "07",
    eyebrow: "Drinks",
    headline: "Punjabi Lassi, Masala Tea & Chilled Refreshments.",
    subline:
      "Velvety Mango, Sweet & Salted Lassi, cardamom-ginger Masala Tea, Limca, Thums Up & cold sodas.",
    watermark: "DRINKS & CHAI",
    categories: ["Drinks"],
    theme: "mango-spice",
  },
];

function MenuContent() {
  const searchParams = useSearchParams();
  const initialCat = searchParams.get("category") || "All";
  const { branchId } = useCart();

  const [items, setItems] = useState<MenuItem[]>(INITIAL_DB.menuItems);
  const [category, setCategory] = useState<string>(initialCat);
  const [search, setSearch] = useState("");
  const [dietFilter, setDietFilter] = useState<"ALL" | "VEG" | "NON_VEG">("ALL");
  const [muted, setMuted] = useState(true);
  const [scrollProgress, setScrollProgress] = useState(0);

  useEffect(() => {
    setCategory(searchParams.get("category") || "All");
  }, [searchParams]);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const doc = document.documentElement;
        const maxScroll = doc.scrollHeight - window.innerHeight;
        setScrollProgress(maxScroll > 0 ? Math.min(1, window.scrollY / maxScroll) : 0);
        raf = 0;
      });
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    fetch("/api/menu")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.menuItems)) setItems(data.menuItems);
      })
      .catch(() => {});
  }, []);

  const filtered = items.filter((item) => {
    if (!item.availableBranches.includes(branchId)) return false;
    if (category !== "All" && item.category !== category) return false;
    if (dietFilter === "VEG" && !item.isVegetarian) return false;
    if (dietFilter === "NON_VEG" && item.isVegetarian) return false;
    if (
      search.trim() &&
      !item.name.toLowerCase().includes(search.toLowerCase()) &&
      !item.description.toLowerCase().includes(search.toLowerCase()) &&
      !item.category.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  const mappedCategories = new Set(
    EDITORIAL_SECTIONS.flatMap((sec) => sec.categories)
  );
  const uncategorizedItems = filtered.filter(
    (item) => !mappedCategories.has(item.category)
  );

  // When a specific category is clicked, give it its own unique color theme,
  // dedicated headline, and dedicated watermark; when "All" is selected, show the 5 curated chapters.
  const singleCategoryMeta =
    category !== "All" ? CATEGORY_THEME_META[category] : undefined;

  const visibleSections =
    category !== "All" && singleCategoryMeta
      ? filtered.length > 0
        ? [
            {
              meta: {
                id: category.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
                number: "01",
                categories: [category] as readonly string[],
                ...singleCategoryMeta,
              },
              items: filtered,
            },
          ]
        : []
      : [
          ...EDITORIAL_SECTIONS.map((meta) => ({
            meta,
            items: filtered.filter((item) =>
              meta.categories.includes(item.category)
            ),
          })),
          ...(uncategorizedItems.length > 0
            ? [
                {
                  meta: {
                    id: "house-specials",
                    number: "06",
                    eyebrow: "Chef Specialties",
                    headline: "Seasonal & House Favorites.",
                    subline:
                      "Exclusive creations prepared fresh in our Bakersfield kitchens.",
                    watermark: "CHEF SPECIALS",
                    categories: [] as readonly string[],
                    theme: "charcoal-ember" as const,
                  },
                  items: uncategorizedItems,
                },
              ]
            : []),
        ].filter((sec) => sec.items.length > 0);

  return (
    <div>
      {/* Smooth Menu Reading Progress Bar */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed top-0 inset-x-0 z-50 h-[3px]"
      >
        <div
          style={{
            transform: `scaleX(${scrollProgress})`,
            transformOrigin: "left center",
          }}
          className="h-full w-full bg-gradient-to-r from-[#A81820] via-[#C9A24D] to-[#A81820] transition-transform duration-100 ease-out"
        />
      </div>

      {/* Full-bleed Our Menu Video Banner */}
      <section className="relative overflow-hidden bg-[#240508] text-white min-h-[260px] sm:min-h-[320px] flex items-center">
        <div className="absolute inset-0">
          <video
            src="/videos/chef-hero.mp4"
            poster="/images/biryani.jpg"
            autoPlay
            muted={muted}
            loop
            playsInline
            className="w-full h-full object-cover"
          />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(36, 5, 8, 0.90) 0%, rgba(56, 8, 13, 0.72) 34%, rgba(56, 8, 13, 0.28) 52%, rgba(56, 8, 13, 0) 68%)",
            }}
          />
        </div>

        <button
          type="button"
          onClick={() => setMuted(!muted)}
          aria-label={muted ? "Unmute Menu Video" : "Mute Menu Video"}
          className="absolute bottom-4 right-5 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition cursor-pointer"
        >
          {muted ? (
            <>
              <VolumeX className="w-3.5 h-3.5 text-[#C9A24D]" />
              <span>Unmute</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-[#C9A24D]" />
              <span>Sound On</span>
            </>
          )}
        </button>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-12">
          <span className="text-[11px] uppercase tracking-[0.26em] font-semibold text-[#EAD196]">
            Curated Chapter by Chapter
          </span>
          <h1 className="mt-1.5 font-serif text-4xl sm:text-5xl font-bold tracking-tight">
            Our Menu
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#F5EDE2]/90 max-w-md leading-relaxed">
            Explore our authentic Indian culinary chapters and signature
            artisanal ice creams, organized section by section.
          </p>
        </div>
      </section>

      {/* Top Filter & Section Navigation Bar */}
      <div className="bg-[#FAF6F0] border-b border-[#E7DAC8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menu..."
                className="w-full rounded-full bg-white border border-[#E7DAC8] text-[#241918] pl-4 pr-10 py-2 text-xs sm:text-sm focus:outline-none focus:border-[#A81820] shadow-xs"
              />
              <Search className="w-4 h-4 text-[#6C5B57] absolute right-3.5 top-1/2 -translate-y-1/2" />
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* Quick Section Jump Links with Clear Titles */}
              {category === "All" && (
                <div className="hidden lg:flex items-center gap-1 text-[11px] font-semibold text-[#6C5B57]">
                  <span className="uppercase tracking-wider text-[10px] text-[#A81820] mr-1">
                    Jump to:
                  </span>
                  {[
                    { id: "starters", label: "Starters" },
                    { id: "main-veg", label: "Main Veg" },
                    { id: "main-non-veg", label: "Non-Veg" },
                    { id: "breads-rice-sides", label: "Breads & Sides" },
                    { id: "desserts-creamery", label: "Desserts" },
                    { id: "drinks", label: "Drinks" },
                  ].map((sec) => (
                    <a
                      key={sec.id}
                      href={`#section-${sec.id}`}
                      className="px-2.5 py-1 rounded-full hover:bg-[#EFE5D7] hover:text-[#241918] transition"
                    >
                      {sec.label}
                    </a>
                  ))}
                </div>
              )}

              <span className="text-[11px] font-semibold text-[#6C5B57] bg-white border border-[#E7DAC8] rounded-full px-3 py-1">
                {filtered.length} {filtered.length === 1 ? "Dish" : "Dishes"}
              </span>

              <div className="inline-flex self-start sm:self-auto rounded-full bg-white border border-[#E7DAC8] p-1 text-xs font-semibold shadow-xs">
                <button
                  onClick={() => setDietFilter("ALL")}
                  className={`px-3.5 py-1 rounded-full transition cursor-pointer ${
                    dietFilter === "ALL"
                      ? "bg-[#241918] text-white"
                      : "text-[#6C5B57] hover:text-[#241918]"
                  }`}
                >
                  All
                </button>
                <button
                  onClick={() => setDietFilter("VEG")}
                  className={`px-3.5 py-1 rounded-full inline-flex items-center gap-1 transition cursor-pointer ${
                    dietFilter === "VEG"
                      ? "bg-emerald-700 text-white"
                      : "text-[#6C5B57] hover:text-[#241918]"
                  }`}
                >
                  <Leaf className="w-3.5 h-3.5" /> Veg
                </button>
                <button
                  onClick={() => setDietFilter("NON_VEG")}
                  className={`px-3.5 py-1 rounded-full inline-flex items-center gap-1 transition cursor-pointer ${
                    dietFilter === "NON_VEG"
                      ? "bg-[#A81820] text-white"
                      : "text-[#6C5B57] hover:text-[#241918]"
                  }`}
                >
                  <Flame className="w-3.5 h-3.5" /> Non-Veg
                </button>
              </div>
            </div>
          </div>

          {/* Category Filter Pills — each category lights up in its own signature theme color */}
          <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5">
            {MENU_CATEGORIES.map((cat) => {
              const catMeta = CATEGORY_THEME_META[cat];
              const pillColor = catMeta
                ? THEME_STYLES[catMeta.theme].pillHex
                : "#A81820";
              const isSelected = category === cat;

              return (
                <button
                  key={cat}
                  onClick={() => setCategory(cat)}
                  style={
                    isSelected
                      ? { backgroundColor: pillColor, borderColor: pillColor }
                      : undefined
                  }
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all duration-300 cursor-pointer ${
                    isSelected
                      ? "text-white shadow-sm scale-[1.03]"
                      : "bg-white border border-[#E7DAC8] text-[#241918] hover:border-[#241918]/40"
                  }`}
                >
                  {cat !== "All" && (
                    <span
                      aria-hidden="true"
                      style={{
                        backgroundColor: isSelected ? "#FFFFFF" : pillColor,
                      }}
                      className="w-1.5 h-1.5 rounded-full shrink-0 transition-colors"
                    />
                  )}
                  <span>{cat}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Section-Wise Editorial Menu Showcases */}
      {visibleSections.length === 0 ? (
        <div className="max-w-3xl mx-auto px-4 py-20 text-center">
          <div className="bg-white rounded-3xl border border-[#E7DAC8] p-10 shadow-sm">
            <p className="font-serif text-2xl text-[#241918]">
              No dishes found
            </p>
            <p className="text-sm text-[#6C5B57] mt-1.5">
              Try clearing your search or switching categories.
            </p>
            <button
              type="button"
              onClick={() => {
                setCategory("All");
                setDietFilter("ALL");
                setSearch("");
              }}
              className="mt-5 inline-flex items-center rounded-full bg-[#A81820] text-white px-5 py-2 text-xs font-bold hover:bg-[#881219] transition cursor-pointer"
            >
              Reset All Filters
            </button>
          </div>
        </div>
      ) : (
        <div>
          {visibleSections.map(({ meta, items: secItems }, idx) => (
            <MenuEditorialSection
              key={meta.id}
              meta={meta}
              items={secItems}
              sectionIndex={idx}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function MenuPage() {
  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-[#6C5B57]">
          Loading Kwality Menu...
        </div>
      }
    >
      <MenuContent />
    </Suspense>
  );
}
