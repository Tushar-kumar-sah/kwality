"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Plus, ArrowRight } from "lucide-react";
import { INITIAL_DB, type MenuItem } from "@kwality/shared";
import { useCart } from "@/context/CartContext";

const TABS = [
  { id: "all", label: "Signature Mix" },
  { id: "indian", label: "Indian Cuisine" },
  { id: "ice-cream", label: "Ice Creams & Kulfi" },
] as const;

export function KineticPlateShowcase() {
  const { addToCart } = useCart();
  const [tab, setTab] = useState<(typeof TABS)[number]["id"]>("all");
  const [scrollAngle, setScrollAngle] = useState(0);
  const sectionRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        const el = sectionRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          // Progress as section crosses viewport -> smooth plate rotation (-30deg to +30deg)
          const progress = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
          const clamped = Math.max(0, Math.min(1, progress));
          setScrollAngle((clamped - 0.5) * 52);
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
  }, []);

  const dishes: MenuItem[] =
    tab === "all"
      ? [
          INITIAL_DB.menuItems.find((m) => m.id === "paneer-butter-masala")!,
          INITIAL_DB.menuItems.find((m) => m.id === "masala-dosa")!,
          INITIAL_DB.menuItems.find((m) => m.id === "rose-pistachio-ice-cream")!,
        ].filter(Boolean)
      : INITIAL_DB.menuItems.filter((m) => m.section === tab).slice(0, 3);

  return (
    <section
      ref={sectionRef}
      className="relative overflow-hidden bg-[#F5EDE2]/35 border-y border-[#E7DAC8] py-16 sm:py-20"
    >
      {/* Floating culinary garnish motifs matching video style */}
      <div
        aria-hidden="true"
        style={{ transform: `translate3d(0, ${scrollAngle * -0.8}px, 0)` }}
        className="pointer-events-none hidden md:block absolute top-10 left-8 opacity-75"
      >
        <svg viewBox="0 0 64 64" className="w-14 h-14 text-[#5D7B3B]" fill="currentColor">
          <path d="M32 8C20 18 16 34 26 48C34 38 40 24 32 8Z" />
          <path d="M46 22C34 26 26 38 30 50C42 46 50 36 46 22Z" opacity="0.8" />
        </svg>
      </div>
      <div
        aria-hidden="true"
        style={{ transform: `translate3d(0, ${scrollAngle * 0.8}px, 0)` }}
        className="pointer-events-none hidden md:block absolute bottom-10 right-8 opacity-70"
      >
        <svg viewBox="0 0 64 64" className="w-14 h-14 text-[#8B4B2B]" fill="currentColor">
          {/* Star anise */}
          {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
            <ellipse
              key={deg}
              cx="32"
              cy="18"
              rx="4"
              ry="12"
              transform={`rotate(${deg} 32 32)`}
            />
          ))}
          <circle cx="32" cy="32" r="5" fill="#C9A24D" />
        </svg>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 relative z-10">
        {/* Centered Header + Interactive Tabs (just like "What's on our Plate") */}
        <div className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs uppercase tracking-[0.22em] font-semibold text-[#A81820]">
            Guest Favorites
          </span>
          <h2 className="mt-1.5 font-serif text-3xl sm:text-5xl font-bold text-[#241918]">
            What&apos;s on Our Plate
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#6C5B57]">
            Crafted fresh daily — select a category and spin through our signatures
          </p>

          <div className="mt-5 inline-flex flex-wrap justify-center gap-2 rounded-full bg-white border border-[#E7DAC8] p-1.5 shadow-xs">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-4 py-1.5 rounded-full text-xs font-semibold transition cursor-pointer ${
                  tab === t.id
                    ? "bg-[#A81820] text-white shadow-xs"
                    : "text-[#6C5B57] hover:text-[#241918]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Rotating Circular Plates */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-10 lg:gap-12 items-start">
          {dishes.map((dish, idx) => {
            const rot = scrollAngle * (idx % 2 === 0 ? 1 : -1) + idx * 8;
            return (
              <div
                key={dish.id}
                className="group flex flex-col items-center text-center"
              >
                {/* Circular Rotating Ceramic Rim + Dish */}
                <Link
                  href={`/menu/${dish.id}`}
                  className="relative w-56 h-56 sm:w-64 sm:h-64 rounded-full bg-white p-3 shadow-xl border border-[#E7DAC8] transition-transform duration-500 group-hover:scale-105"
                >
                  <div
                    style={{ transform: `rotate(${rot}deg)` }}
                    className="w-full h-full rounded-full overflow-hidden shadow-inner transition-transform duration-300 ease-out"
                  >
                    <img
                      src={dish.image}
                      alt={dish.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                    />
                  </div>

                  {/* Price Badge */}
                  <span className="absolute -bottom-2 left-1/2 -translate-x-1/2 rounded-full bg-[#3D070D] text-[#EAD196] px-4 py-1 text-xs font-bold shadow-md border border-[#C9A24D]/40">
                    ${dish.price.toFixed(2)}
                  </span>
                </Link>

                <Link href={`/menu/${dish.id}`} className="mt-6 hover:text-[#A81820]">
                  <h3 className="font-bold text-lg text-[#241918]">{dish.name}</h3>
                </Link>
                <p className="mt-1.5 text-xs text-[#6C5B57] max-w-xs line-clamp-2 leading-relaxed">
                  {dish.description}
                </p>

                <button
                  type="button"
                  onClick={() =>
                    addToCart({
                      menuItem: dish,
                      quantity: 1,
                      unitPrice: dish.price,
                      variation: dish.variations?.[0]?.name,
                      addons: [],
                      spiceLevel: dish.supportsSpiceLevel ? "Medium" : undefined,
                    })
                  }
                  className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-[#A81820] hover:bg-[#881219] text-white px-4 py-1.5 text-xs font-semibold shadow-sm transition cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add to Cart</span>
                </button>
              </div>
            );
          })}
        </div>

        <div className="mt-12 text-center">
          <Link
            href="/menu"
            className="inline-flex items-center gap-2 rounded-full border border-[#A81820] text-[#A81820] hover:bg-[#A81820] hover:text-white px-7 py-2.5 text-xs font-bold transition"
          >
            <span>Explore Full Menu</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
        </div>
      </div>
    </section>
  );
}
