"use client";

import React, { useEffect, useState } from "react";
import { Award } from "lucide-react";

const SLIDES = [
  {
    src: "/images/hero-feast.jpg",
    alt: "Kwality Authentic Indian Cuisine & Ice Cream Since 1990",
  },
  {
    src: "/images/location-interior.jpg",
    alt: "Kwality Warm Dining Room in Bakersfield",
  },
  {
    src: "/images/ice-cream-showcase.jpg",
    alt: "Kwality Handcrafted Kulfi, Falooda & Artisanal Ice Creams",
  },
];

export function AboutHero() {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative w-full overflow-hidden bg-[#240508] text-white min-h-[340px] sm:min-h-[400px] flex items-center">
      <div className="absolute inset-0">
        {SLIDES.map((slide, idx) => {
          const active = idx === activeIdx;
          return (
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.alt}
              className={`absolute inset-0 w-full h-full object-cover transition-all ease-out ${
                active ? "opacity-100 scale-105" : "opacity-0 scale-100"
              }`}
              style={{
                transitionProperty: "opacity, transform",
                transitionDuration: "1800ms, 7000ms",
              }}
            />
          );
        })}

        <div
          className="pointer-events-none absolute inset-0 hidden md:block"
          style={{
            background:
              "linear-gradient(90deg, rgba(36, 5, 8, 0.90) 0%, rgba(56, 8, 13, 0.72) 34%, rgba(56, 8, 13, 0.28) 52%, rgba(56, 8, 13, 0) 68%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-0 md:hidden"
          style={{
            background:
              "linear-gradient(180deg, rgba(36, 5, 8, 0.88) 0%, rgba(56, 8, 13, 0.68) 65%, rgba(56, 8, 13, 0.30) 100%)",
          }}
        />
      </div>

      <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-14">
        <div className="max-w-xl">
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] text-[#C9A24D] font-semibold">
            <Award className="w-3.5 h-3.5" /> Our Heritage
          </span>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-bold tracking-tight leading-tight">
            About Kwality Indian Cuisine &amp; Ice Cream
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#F5EDE2]/90 leading-relaxed max-w-lg">
            Serving Bakersfield with authentic North &amp; South Indian flavors
            alongside traditional Indian ice creams, kulfi, and falooda since
            1990.
          </p>
        </div>
      </div>

      <div className="absolute bottom-5 right-6 z-20 flex items-center gap-2">
        {SLIDES.map((s, idx) => (
          <button
            key={s.src}
            type="button"
            aria-label={s.alt}
            onClick={() => setActiveIdx(idx)}
            className={`h-1.5 rounded-full transition-all cursor-pointer ${
              idx === activeIdx ? "w-7 bg-[#C9A24D]" : "w-2 bg-white/40"
            }`}
          />
        ))}
      </div>
    </section>
  );
}
