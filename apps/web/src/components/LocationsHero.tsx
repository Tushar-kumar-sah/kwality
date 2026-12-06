"use client";

import React, { useEffect, useState } from "react";
import { MapPin } from "lucide-react";

const SLIDES = [
  {
    src: "/images/location-interior.jpg",
    alt: "Kwality Bakersfield Dining Room Interior",
    label: "California Avenue • Dining Room",
  },
  {
    src: "/images/location-exterior.jpg",
    alt: "Kwality Bakersfield Twilight Storefront & Patio",
    label: "Panama Lane • Evening Patio",
  },
  {
    src: "/images/hero-feast.jpg",
    alt: "Kwality Signature Indian Cuisine & Ice Creams",
    label: "Serving Bakersfield Since 1990",
  },
];

export function LocationsHero() {
  const [activeIdx, setActiveIdx] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % SLIDES.length);
    }, 5500);
    return () => clearInterval(timer);
  }, []);

  return (
    <section className="relative w-full overflow-hidden bg-[#240508] text-white min-h-[340px] sm:min-h-[400px] flex items-center">
      {/* Continuous Ken Burns cinematic motion + crossfade */}
      <div className="absolute inset-0">
        {SLIDES.map((slide, idx) => {
          const active = idx === activeIdx;
          return (
            <img
              key={slide.src}
              src={slide.src}
              alt={slide.alt}
              className={`absolute inset-0 w-full h-full object-cover transition-all duration-[1800ms] ease-out ${
                active ? "opacity-100 scale-105" : "opacity-0 scale-100"
              }`}
              style={{
                transitionProperty: "opacity, transform",
                transitionDuration: "1800ms, 7000ms",
              }}
            />
          );
        })}

        {/* Reddish-burgundy left fade, bright & clear on the right */}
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
        <div className="max-w-lg">
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] text-[#C9A24D] font-semibold">
            <MapPin className="w-3.5 h-3.5" /> Bakersfield, California
          </span>
          <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-bold tracking-tight">
            Our Locations
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#F5EDE2]/90 leading-relaxed">
            Two convenient Bakersfield restaurants serving authentic Indian
            cuisine and handcrafted Kwality ice creams for dine-in, pickup, and
            local delivery.
          </p>
        </div>
      </div>

      {/* Subtle slide indicator */}
      <div className="absolute bottom-5 right-6 z-20 flex items-center gap-2">
        {SLIDES.map((s, idx) => (
          <button
            key={s.src}
            type="button"
            aria-label={s.label}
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
