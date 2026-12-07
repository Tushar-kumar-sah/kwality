"use client";

import React, { useEffect, useRef, useState } from "react";
import { Star, Quote } from "lucide-react";

const REVIEWS = [
  {
    name: "Simran K.",
    branch: "California Avenue",
    dishImg: "/images/curry-naan.jpg",
    dishName: "Paneer Butter Masala",
    quote:
      "Best Paneer Butter Masala and garlic naan in Bakersfield, and finishing dinner with Rose Pistachio ice cream is unbeatable. Every spice feels freshly ground.",
  },
  {
    name: "David R.",
    branch: "Panama Lane",
    dishImg: "/images/masala-dosa.jpg",
    dishName: "Crispy Masala Dosa",
    quote:
      "Crispy Masala Dosa and Royal Kulfi Falooda are phenomenal. Online pickup ordering is super fast, warm, and always accurate when we arrive.",
  },
  {
    name: "Neha M.",
    branch: "Catering Client",
    dishImg: "/images/ice-cream-showcase.jpg",
    dishName: "Royal Kulfi Falooda",
    quote:
      "Kwality catered our 200-guest engagement party—their live chaat station and Alphonso Mango & Rose ice cream had everyone asking for seconds!",
  },
];

export function KineticReviewsSection() {
  const [active, setActive] = useState(0);
  const [scrollRot, setScrollRot] = useState(0);
  const ref = useRef<HTMLElement | null>(null);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        if (ref.current) {
          const rect = ref.current.getBoundingClientRect();
          const p = (window.innerHeight - rect.top) / (window.innerHeight + rect.height);
          setScrollRot((Math.max(0, Math.min(1, p)) - 0.5) * 44);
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

  const current = REVIEWS[active];
  const totalRotation = scrollRot + active * 45;

  return (
    <section ref={ref} className="max-w-6xl mx-auto px-4 sm:px-6 py-16 sm:py-20">
      <div className="rounded-3xl bg-white/95 border border-[#E7DAC8] p-8 sm:p-12 shadow-sm grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        {/* Left: Rotating Circular Dish Plate */}
        <div className="lg:col-span-5 flex flex-col items-center">
          <div className="relative w-60 h-60 sm:w-72 sm:h-72 rounded-full bg-[#FAF6F0] p-3.5 shadow-xl border border-[#E7DAC8]">
            <div
              style={{ transform: `rotate(${totalRotation}deg)` }}
              className="w-full h-full rounded-full overflow-hidden shadow-inner transition-transform duration-700 ease-out"
            >
              <img
                src={current.dishImg}
                alt={current.dishName}
                className="w-full h-full object-cover"
              />
            </div>
            <span className="absolute -bottom-3 left-1/2 -translate-x-1/2 rounded-full bg-[#A81820] text-white px-4 py-1 text-[11px] font-bold shadow-md whitespace-nowrap">
              {current.dishName}
            </span>
          </div>
        </div>

        {/* Right: Guest Quote + Circular Guest Switcher */}
        <div className="lg:col-span-7 space-y-5">
          <div>
            <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
              Loved By Bakersfield
            </span>
            <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl font-bold text-[#241918]">
              Let&apos;s See What Guests Say
            </h2>
          </div>

          <div className="flex items-center gap-1 text-[#C9A24D]">
            {[...Array(5)].map((_, idx) => (
              <Star key={idx} className="w-4 h-4 fill-[#C9A24D]" />
            ))}
          </div>

          <div className="relative pl-6 border-l-2 border-[#C9A24D]">
            <Quote className="w-5 h-5 text-[#C9A24D] mb-2" />
            <p className="text-base sm:text-lg text-[#241918] leading-relaxed italic">
              &ldquo;{current.quote}&rdquo;
            </p>
            <div className="mt-3 text-xs">
              <strong className="text-[#241918]">{current.name}</strong>
              <span className="text-[#6C5B57]"> • {current.branch}</span>
            </div>
          </div>

          {/* Interactive Guest Switcher */}
          <div className="pt-2 flex flex-wrap items-center gap-3">
            {REVIEWS.map((rev, idx) => (
              <button
                key={rev.name}
                type="button"
                onClick={() => setActive(idx)}
                className={`inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                  idx === active
                    ? "bg-[#5E0D16] border-[#5E0D16] text-white shadow-sm scale-105"
                    : "bg-[#FAF6F0] border-[#E7DAC8] text-[#241918] hover:border-[#A81820]"
                }`}
              >
                <img
                  src={rev.dishImg}
                  alt={rev.name}
                  className="w-5 h-5 rounded-full object-cover"
                />
                <span>{rev.name}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
