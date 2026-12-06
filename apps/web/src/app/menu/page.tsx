"use client";

import React, { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, Leaf, Flame, Volume2, VolumeX } from "lucide-react";
import { MENU_CATEGORIES, INITIAL_DB, type MenuItem } from "@kwality/shared";
import { DishCard } from "@/components/DishCard";
import { ScrollReveal } from "@/components/ScrollReveal";
import { useCart } from "@/context/CartContext";

function MenuContent() {
  const searchParams = useSearchParams();
  const initialCat = searchParams.get("category") || "All";
  const { branchId } = useCart();

  const [items, setItems] = useState<MenuItem[]>(INITIAL_DB.menuItems);
  const [category, setCategory] = useState<string>(initialCat);
  const [search, setSearch] = useState("");
  const [dietFilter, setDietFilter] = useState<"ALL" | "VEG" | "NON_VEG">("ALL");
  const [muted, setMuted] = useState(true);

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
      !item.description.toLowerCase().includes(search.toLowerCase())
    ) {
      return false;
    }
    return true;
  });

  return (
    <div>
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
          <h1 className="font-serif text-4xl sm:text-5xl font-bold tracking-tight">
            Our Menu
          </h1>
          <p className="mt-2.5 text-sm sm:text-base text-[#F5EDE2]/90 max-w-md leading-relaxed">
            Explore our wide selection of authentic Indian dishes and delicious
            ice creams.
          </p>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8">
        {/* Top Row: Search & Diet Filter + Wrapping Category Pills */}
        <div className="space-y-4 mb-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="relative w-full sm:w-80">
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search menu..."
                className="w-full rounded-full bg-white border border-[#E7DAC8] text-[#241918] pl-4 pr-10 py-2.5 text-xs sm:text-sm focus:outline-none focus:border-[#A81820] shadow-xs"
              />
              <Search className="w-4 h-4 text-[#6C5B57] absolute right-3.5 top-1/2 -translate-y-1/2" />
            </div>

            <div className="inline-flex self-start sm:self-auto rounded-full bg-white border border-[#E7DAC8] p-1 text-xs font-semibold shadow-xs">
              <button
                onClick={() => setDietFilter("ALL")}
                className={`px-3.5 py-1.5 rounded-full transition cursor-pointer ${
                  dietFilter === "ALL"
                    ? "bg-[#241918] text-white"
                    : "text-[#6C5B57] hover:text-[#241918]"
                }`}
              >
                All
              </button>
              <button
                onClick={() => setDietFilter("VEG")}
                className={`px-3.5 py-1.5 rounded-full inline-flex items-center gap-1 transition cursor-pointer ${
                  dietFilter === "VEG"
                    ? "bg-emerald-700 text-white"
                    : "text-[#6C5B57] hover:text-[#241918]"
                }`}
              >
                <Leaf className="w-3.5 h-3.5" /> Veg
              </button>
              <button
                onClick={() => setDietFilter("NON_VEG")}
                className={`px-3.5 py-1.5 rounded-full inline-flex items-center gap-1 transition cursor-pointer ${
                  dietFilter === "NON_VEG"
                    ? "bg-[#A81820] text-white"
                    : "text-[#6C5B57] hover:text-[#241918]"
                }`}
              >
                <Flame className="w-3.5 h-3.5" /> Non-Veg
              </button>
            </div>
          </div>

          {/* Single-line Category Pills on xl desktop, wrapping cleanly on mobile/tablet */}
          <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5">
            {MENU_CATEGORIES.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3 py-1.5 rounded-full text-[11px] font-semibold whitespace-nowrap transition cursor-pointer ${
                  category === cat
                    ? "bg-[#A81820] text-white shadow-sm"
                    : "bg-white border border-[#E7DAC8] text-[#241918] hover:border-[#A81820]"
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Grid */}
        {filtered.length === 0 ? (
          <div className="text-center py-16 bg-white rounded-2xl border border-[#E7DAC8]">
            <p className="font-serif text-xl text-[#241918]">No dishes found</p>
            <p className="text-sm text-[#6C5B57] mt-1">
              Try clearing your search or switching categories.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {filtered.map((item, idx) => (
              <ScrollReveal key={item.id} delayMs={(idx % 4) * 70}>
                <DishCard item={item} />
              </ScrollReveal>
            ))}
          </div>
        )}
      </div>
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
