import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Sparkles, ArrowRight } from "lucide-react";
import { INITIAL_DB, KWALITY_SITE_URL } from "@kwality/shared";
import { DishCard } from "@/components/DishCard";
import { ScrollReveal } from "@/components/ScrollReveal";

export const metadata: Metadata = {
  title: "Indian Ice Cream, Kulfi & Falooda | Kwality Bakersfield",
  description:
    "Explore handcrafted Rose Pistachio, Alphonso Mango, Malai Kulfi, Badshah Falooda, scoops, 16oz pints, and 32oz quarts at Kwality Bakersfield.",
  alternates: { canonical: `${KWALITY_SITE_URL}/ice-cream` },
};

export default function IceCreamPage() {
  const dessertItems = INITIAL_DB.menuItems.filter(
    (m) => m.section === "ice-cream"
  );

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
      {/* Hero */}
      <div className="rounded-3xl bg-gradient-to-r from-[#5E0D16] to-[#3D070D] text-white overflow-hidden grid grid-cols-1 lg:grid-cols-2 shadow-xl">
        <div className="p-8 sm:p-12 flex flex-col justify-center">
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] text-[#C9A24D] font-semibold">
            <Sparkles className="w-4 h-4" /> Artisanal Creamery
          </span>
          <h1 className="mt-3 font-serif text-3xl sm:text-5xl font-bold leading-tight">
            Kwality Ice Creams, Kulfi &amp; Royal Falooda
          </h1>
          <p className="mt-4 text-sm sm:text-base text-[#F5EDE2]/85 leading-relaxed">
            Small-batch Indian ice creams crafted with real Alphonso mangoes,
            damask rosewater, roasted California pistachios, saffron, and
            slow-reduced milk kulfi.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link
              href="/order"
              className="inline-flex items-center gap-2 rounded-full bg-[#C9A24D] text-[#3D070D] px-6 py-3 text-sm font-bold hover:bg-[#d8b35e] transition"
            >
              <span>Order Desserts Now</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
        <div className="h-72 lg:h-auto">
          <img
            src="/images/ice-cream-showcase.jpg"
            alt="Kwality Rose Pistachio and Alphonso Mango Ice Cream"
            className="w-full h-full object-cover"
          />
        </div>
      </div>

      {/* Categories strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { title: "Signature Scoops", desc: "Rose Pistachio, Alphonso Mango, Tutti Frutti" },
          { title: "Traditional Kulfi", desc: "Saffron Malai Stick & Clay Matka Kulfi" },
          { title: "Royal Falooda", desc: "Chilled rose milk, basil seeds & kulfi" },
          { title: "Warm Sundaes", desc: "Gulab Jamun & Gajar Halwa à la mode" },
        ].map((c, idx) => (
          <ScrollReveal key={c.title} delayMs={idx * 80}>
            <div className="h-full rounded-2xl bg-white border border-[#E7DAC8] p-5 shadow-xs">
              <h3 className="font-serif text-lg font-bold text-[#A81820]">
                {c.title}
              </h3>
              <p className="mt-1 text-xs text-[#6C5B57]">{c.desc}</p>
            </div>
          </ScrollReveal>
        ))}
      </div>

      {/* Product Grid */}
      <div>
        <ScrollReveal>
          <h2 className="font-serif text-3xl font-bold text-[#241918] mb-6">
            Ice Creams &amp; Dessert Specials
          </h2>
        </ScrollReveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {dessertItems.map((item, idx) => (
            <ScrollReveal key={item.id} delayMs={(idx % 3) * 80}>
              <DishCard item={item} />
            </ScrollReveal>
          ))}
        </div>
      </div>
    </div>
  );
}
