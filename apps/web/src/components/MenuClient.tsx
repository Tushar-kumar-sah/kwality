"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  Search,
  Leaf,
  Flame,
  Volume2,
  VolumeX,
  LayoutGrid,
  X,
  Info,
} from "lucide-react";
import {
  ALLERGEN_DISCLAIMER,
  MENU_CATEGORIES,
  type MenuItem,
} from "@kwality/shared";
import {
  CATEGORY_THEME_META,
  MenuEditorialSection,
  THEME_STYLES,
  type MenuSectionMeta,
} from "@/components/MenuEditorialSection";
import { useCart } from "@/context/CartContext";

const EDITORIAL_SECTIONS: MenuSectionMeta[] = MENU_CATEGORIES.filter(
  (c) => c !== "All"
).map((cat, idx) => {
  const meta = CATEGORY_THEME_META[cat];
  return {
    id: cat.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    number: String(idx + 1).padStart(2, "0"),
    categories: [cat] as const,
    ...(meta ?? {
      eyebrow: cat,
      headline: cat,
      subline: "Prepared fresh in our Bakersfield kitchens.",
      watermark: cat.toUpperCase(),
      theme: "ivory" as const,
    }),
  };
});

export function MenuClient({ initialItems }: { initialItems: MenuItem[] }) {
  const searchParams = useSearchParams();
  const initialCat = searchParams.get("category") || "All";
  const { branchId } = useCart();

  const [items, setItems] = useState<MenuItem[]>(initialItems);
  const [category, setCategory] = useState<string>(initialCat);
  const [search, setSearch] = useState("");
  const [dietFilter, setDietFilter] = useState<"ALL" | "VEG" | "NON_VEG">("ALL");
  const [muted, setMuted] = useState(true);
  const [videoReady, setVideoReady] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [allStationsOpen, setAllStationsOpen] = useState(false);
  const pillsRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCategory(searchParams.get("category") || "All");
  }, [searchParams]);

  useEffect(() => {
    if (typeof window !== "undefined") {
      setPrefersReducedMotion(
        window.matchMedia("(prefers-reduced-motion: reduce)").matches
      );
    }
  }, []);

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
    if (prefersReducedMotion) return;
    const t = setTimeout(() => setVideoReady(true), 1200);
    return () => clearTimeout(t);
  }, [prefersReducedMotion]);

  useEffect(() => {
    fetch("/api/menu")
      .then((r) => r.json())
      .then((data) => {
        if (!Array.isArray(data.menuItems) || data.menuItems.length === 0) return;
        setItems((prev) => {
          if (
            prev.length === data.menuItems.length &&
            prev.every(
              (p, i) =>
                p.id === data.menuItems[i]?.id &&
                p.price === data.menuItems[i]?.price &&
                p.image === data.menuItems[i]?.image
            )
          ) {
            return prev;
          }
          return data.menuItems;
        });
      })
      .catch(() => {});
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (!item.availableBranches.includes(branchId)) return false;
      if (category !== "All" && item.category !== category) return false;
      if (dietFilter === "VEG" && !item.isVegetarian) return false;
      if (dietFilter === "NON_VEG" && item.isVegetarian) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [items, branchId, category, dietFilter, search]);

  const visibleSections = useMemo(() => {
    const mappedCategories = new Set(
      EDITORIAL_SECTIONS.flatMap((sec) => sec.categories)
    );
    const uncategorizedItems = filtered.filter(
      (item) => !mappedCategories.has(item.category)
    );

    const singleCategoryMeta =
      category !== "All" ? CATEGORY_THEME_META[category] : undefined;

    if (category !== "All" && singleCategoryMeta) {
      return filtered.length > 0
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
        : [];
    }

    return [
      ...EDITORIAL_SECTIONS.map((meta) => ({
        meta,
        items: filtered.filter((item) => meta.categories.includes(item.category)),
      })),
      ...(uncategorizedItems.length > 0
        ? [
            {
              meta: {
                id: "house-specials",
                number: String(EDITORIAL_SECTIONS.length + 1).padStart(2, "0"),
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
  }, [filtered, category]);

  const handleSelectCategory = (cat: string) => {
    setCategory(cat);
    setAllStationsOpen(false);
    const container = pillsRef.current;
    if (container) {
      const btn = container.querySelector<HTMLElement>(
        `[data-cat="${cat.replace(/"/g, '\\"')}"]`
      );
      btn?.scrollIntoView({
        behavior: prefersReducedMotion ? "auto" : "smooth",
        block: "nearest",
        inline: "center",
      });
    }
  };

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
      <section className="relative overflow-hidden bg-[#240508] text-white min-h-[165px] sm:min-h-[280px] flex items-center">
        <div className="absolute inset-0">
          <img
            src="/images/biryani.jpg"
            alt="Steaming aromatic biryani prepared in the Kwality Indian kitchen"
            fetchPriority="high"
            className="w-full h-full object-cover"
          />
          {videoReady && !prefersReducedMotion && (
            <video
              src="/videos/chef-hero.mp4"
              poster="/images/biryani.jpg"
              autoPlay
              muted={muted}
              loop
              playsInline
              preload="none"
              aria-label="Decorative kitchen clip of Kwality chefs preparing dishes"
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(90deg, rgba(36, 5, 8, 0.90) 0%, rgba(56, 8, 13, 0.72) 34%, rgba(56, 8, 13, 0.28) 52%, rgba(56, 8, 13, 0) 68%)",
            }}
          />
        </div>

        {!prefersReducedMotion && (
          <button
            type="button"
            onClick={() => setMuted(!muted)}
            aria-label={muted ? "Unmute menu background video" : "Mute menu background video"}
            className="absolute bottom-3 right-3 sm:bottom-4 sm:right-5 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 px-3 py-1 sm:px-3.5 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-white backdrop-blur-xs transition cursor-pointer"
          >
            {muted ? (
              <>
                <VolumeX className="w-3.5 h-3.5 text-[#C9A24D]" aria-hidden="true" />
                <span>Unmute</span>
              </>
            ) : (
              <>
                <Volume2 className="w-3.5 h-3.5 text-[#C9A24D]" aria-hidden="true" />
                <span>Sound On</span>
              </>
            )}
          </button>
        )}

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-12">
          <span className="text-[10px] sm:text-[11px] uppercase tracking-[0.24em] font-semibold text-[#EAD196]">
            Curated Chapter by Chapter
          </span>
          <h1 className="mt-1 font-serif text-3xl sm:text-5xl font-bold tracking-tight">
            Our Menu
          </h1>
          <p className="mt-1.5 sm:mt-2.5 pr-24 sm:pr-0 text-xs sm:text-base text-[#F5EDE2]/90 max-w-md leading-relaxed">
            Explore our authentic Indian culinary chapters and signature
            artisanal ice creams, organized section by section.
          </p>
        </div>
      </section>

      {/* Dietary / Allergen Cross-Contact Notice */}
      <div className="bg-[#FDFBF7] border-b border-[#E7DAC8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-start gap-2 text-[11px] sm:text-xs text-[#5C4B47]">
          <Info className="w-4 h-4 text-[#A81820] shrink-0 mt-0.5" aria-hidden="true" />
          <p>{ALLERGEN_DISCLAIMER}</p>
        </div>
      </div>

      {/* Sticky Compact Filter & Single-Row Category Navigation Bar */}
      <div className="sticky top-16 sm:top-18 z-30 bg-[#FAF6F0]/95 backdrop-blur-md border-b border-[#E7DAC8] shadow-xs">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 sm:py-3.5 space-y-2 sm:space-y-2.5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2 sm:gap-3">
            <div className="relative w-full md:w-80">
              <label htmlFor="menu-search" className="sr-only">
                Search menu dishes
              </label>
              <input
                id="menu-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search curries, dosas, chaats, shakes..."
                className="w-full rounded-full bg-white border border-[#E7DAC8] text-[#241918] pl-3.5 pr-9 py-1.5 sm:py-2 text-xs sm:text-sm focus:outline-none focus:border-[#A81820] shadow-xs"
              />
              {search ? (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  aria-label="Clear menu search"
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6C5B57] hover:text-[#241918] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <Search
                  className="w-4 h-4 text-[#6C5B57] absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                  aria-hidden="true"
                />
              )}
            </div>

            <div className="flex items-center justify-between md:justify-end gap-2">
              {category === "All" && visibleSections.length > 1 && (
                <div className="hidden lg:flex flex-wrap items-center gap-1 text-[11px] font-semibold text-[#6C5B57] mr-1">
                  <span className="uppercase tracking-wider text-[10px] text-[#A81820] mr-1">
                    Jump to:
                  </span>
                  {[
                    { id: "chaat-station", label: "Chaat" },
                    { id: "north-indian-station", label: "North Indian" },
                    { id: "non-veg-specialties", label: "Non-Veg" },
                    { id: "biryani-specialties", label: "Biryani" },
                    { id: "drinks", label: "Drinks" },
                    { id: "ice-creams", label: "Ice Creams" },
                  ]
                    .filter((s) => visibleSections.some((v) => v.meta.id === s.id))
                    .map((sec) => (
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

              <div
                role="group"
                aria-label="Filter dishes by diet"
                className="inline-flex rounded-full bg-white border border-[#E7DAC8] p-0.5 text-[11px] sm:text-xs font-semibold shadow-xs"
              >
                <button
                  type="button"
                  aria-pressed={dietFilter === "ALL"}
                  onClick={() => setDietFilter("ALL")}
                  className={`px-2.5 sm:px-3.5 py-1 rounded-full transition-all duration-200 active:scale-95 cursor-pointer ${
                    dietFilter === "ALL"
                      ? "bg-[#241918] text-white"
                      : "text-[#6C5B57] hover:text-[#241918]"
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  aria-pressed={dietFilter === "VEG"}
                  onClick={() => setDietFilter("VEG")}
                  className={`px-2.5 sm:px-3.5 py-1 rounded-full inline-flex items-center gap-1 transition-all duration-200 active:scale-95 cursor-pointer ${
                    dietFilter === "VEG"
                      ? "bg-emerald-700 text-white"
                      : "text-[#6C5B57] hover:text-[#241918]"
                  }`}
                >
                  <Leaf className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" /> Veg
                </button>
                <button
                  type="button"
                  aria-pressed={dietFilter === "NON_VEG"}
                  onClick={() => setDietFilter("NON_VEG")}
                  className={`px-2.5 sm:px-3.5 py-1 rounded-full inline-flex items-center gap-1 transition-all duration-200 active:scale-95 cursor-pointer ${
                    dietFilter === "NON_VEG"
                      ? "bg-[#A81820] text-white"
                      : "text-[#6C5B57] hover:text-[#241918]"
                  }`}
                >
                  <Flame className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" /> Non-Veg
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <span
                  aria-live="polite"
                  className="text-[11px] font-semibold text-[#6C5B57] bg-white border border-[#E7DAC8] rounded-full px-2.5 py-1 whitespace-nowrap"
                >
                  {filtered.length} Dishes
                </span>

                <button
                  type="button"
                  onClick={() => setAllStationsOpen((o) => !o)}
                  aria-expanded={allStationsOpen}
                  aria-label="Browse all menu stations"
                  className={`md:hidden inline-flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-bold transition-all active:scale-95 cursor-pointer ${
                    allStationsOpen
                      ? "bg-[#A81820] border-[#A81820] text-white"
                      : "bg-white border-[#E7DAC8] text-[#241918]"
                  }`}
                >
                  <LayoutGrid className="w-3 h-3" aria-hidden="true" />
                  <span>{allStationsOpen ? "Close" : "Stations"}</span>
                </button>
              </div>
            </div>
          </div>

          <div className="relative">
            <div
              ref={pillsRef}
              role="group"
              aria-label="Menu stations"
              className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar md:flex-wrap md:overflow-visible pr-6 md:pr-0 py-0.5"
            >
              {MENU_CATEGORIES.map((cat) => {
                const catMeta = CATEGORY_THEME_META[cat];
                const pillColor = catMeta
                  ? THEME_STYLES[catMeta.theme].pillHex
                  : "#A81820";
                const isSelected = category === cat;

                return (
                  <button
                    key={cat}
                    type="button"
                    data-cat={cat}
                    aria-pressed={isSelected}
                    onClick={() => handleSelectCategory(cat)}
                    style={
                      isSelected
                        ? { backgroundColor: pillColor, borderColor: pillColor }
                        : undefined
                    }
                    className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition-all duration-300 active:scale-95 cursor-pointer ${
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
            <div
              aria-hidden="true"
              className="pointer-events-none md:hidden absolute right-0 top-0 bottom-0 w-7 bg-gradient-to-l from-[#FAF6F0] to-transparent"
            />
          </div>

          {allStationsOpen && (
            <div className="md:hidden pt-1 pb-1.5 animate-menu-drawer-open">
              <div className="grid grid-cols-2 gap-1.5 bg-white/95 rounded-2xl border border-[#E7DAC8] p-2 shadow-lg max-h-60 overflow-y-auto">
                {MENU_CATEGORIES.map((cat) => {
                  const catMeta = CATEGORY_THEME_META[cat];
                  const pillColor = catMeta
                    ? THEME_STYLES[catMeta.theme].pillHex
                    : "#A81820";
                  const isSelected = category === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => handleSelectCategory(cat)}
                      style={
                        isSelected
                          ? { backgroundColor: pillColor, borderColor: pillColor }
                          : undefined
                      }
                      className={`flex items-center gap-2 px-3 py-2 rounded-xl text-[11px] font-semibold text-left transition-all active:scale-95 cursor-pointer ${
                        isSelected
                          ? "text-white shadow-xs"
                          : "bg-[#FAF6F0]/70 border border-[#E7DAC8]/70 text-[#241918]"
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        style={{
                          backgroundColor: isSelected ? "#FFFFFF" : pillColor,
                        }}
                        className="w-2 h-2 rounded-full shrink-0"
                      />
                      <span className="truncate">{cat}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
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
              key={`${category}-${dietFilter}-${meta.id}`}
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
