"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, Sparkles, X, ZoomIn } from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";

interface GalleryItem {
  id: number;
  src: string;
  title: string;
  tag: string;
}

const GALLERY_ITEMS: GalleryItem[] = [
  {
    id: 1,
    src: "/images/about-gallery/kwality-showcase-10.jpg",
    title: "A Celebration of Indian Flavors",
    tag: "Storefront & Heritage",
  },
  {
    id: 2,
    src: "/images/about-gallery/kwality-showcase-1.jpg",
    title: "Weekend Live Indian Music",
    tag: "Fri · Sat · Sun Evenings",
  },
  {
    id: 3,
    src: "/images/about-gallery/kwality-showcase-2.jpg",
    title: "Authentic North Indian Classics",
    tag: "Curries & Rose Creamery",
  },
  {
    id: 4,
    src: "/images/about-gallery/kwality-showcase-4.jpg",
    title: "Live Music & Signature Thali",
    tag: "Family Dining Experience",
  },
  {
    id: 5,
    src: "/images/about-gallery/kwality-showcase-8.jpg",
    title: "Bold Indo-Chinese Specials",
    tag: "Wok-Tossed Favorites",
  },
  {
    id: 6,
    src: "/images/about-gallery/kwality-showcase-9.jpg",
    title: "Aromatic Chicken Dum Biryani",
    tag: "Saffron Basmati",
  },
  {
    id: 7,
    src: "/images/about-gallery/kwality-showcase-6.jpg",
    title: "Royal Shahi Paneer",
    tag: "Chef Signature",
  },
  {
    id: 8,
    src: "/images/about-gallery/kwality-showcase-3.jpg",
    title: "Bakersfield Event Catering",
    tag: "Weddings & Celebrations",
  },
  {
    id: 9,
    src: "/images/about-gallery/kwality-showcase-11.jpg",
    title: "Weekend Tunes & Heritage Plates",
    tag: "Bakersfield Nights",
  },
  {
    id: 10,
    src: "/images/about-gallery/kwality-showcase-5.jpg",
    title: "Veg Grill Sandwich",
    tag: "Crispy Café Favorites",
  },
  {
    id: 11,
    src: "/images/about-gallery/kwality-showcase-7.jpg",
    title: "Shahi Paneer with Garlic Naan",
    tag: "Rich Creamy Gravy",
  },
];

export function AboutGalleryShowcase() {
  const stripSectionRef = useRef<HTMLDivElement | null>(null);
  const gridSectionRef = useRef<HTMLDivElement | null>(null);

  const [stripShift, setStripShift] = useState(0);
  const [colShift, setColShift] = useState(0);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (
      typeof window !== "undefined" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    let raf = 0;
    const handleScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        if (stripSectionRef.current) {
          const rect = stripSectionRef.current.getBoundingClientRect();
          const p =
            (window.innerHeight - rect.top) /
            (window.innerHeight + rect.height);
          const clamped = Math.max(0, Math.min(1, p));
          setStripShift((clamped - 0.5) * -320);
        }

        if (gridSectionRef.current) {
          const rect = gridSectionRef.current.getBoundingClientRect();
          const p =
            (window.innerHeight - rect.top) /
            (window.innerHeight + rect.height);
          const clamped = Math.max(0, Math.min(1, p));
          setColShift((clamped - 0.5) * 44);
        }

        raf = 0;
      });
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  useEffect(() => {
    if (lightboxIdx === null) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightboxIdx(null);
      if (e.key === "ArrowRight") {
        setLightboxIdx((curr) =>
          curr === null ? null : (curr + 1) % GALLERY_ITEMS.length
        );
      }
      if (e.key === "ArrowLeft") {
        setLightboxIdx((curr) =>
          curr === null
            ? null
            : (curr - 1 + GALLERY_ITEMS.length) % GALLERY_ITEMS.length
        );
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [lightboxIdx]);

  // Split 11 items cleanly into 3 staggered parallax columns (4 + 4 + 3)
  const columns: { items: { item: GalleryItem; index: number }[]; multiplier: number }[] =
    [
      {
        items: GALLERY_ITEMS.map((item, index) => ({ item, index })).filter(
          ({ index }) => index % 3 === 0
        ),
        multiplier: -0.9,
      },
      {
        items: GALLERY_ITEMS.map((item, index) => ({ item, index })).filter(
          ({ index }) => index % 3 === 1
        ),
        multiplier: 1.0,
      },
      {
        items: GALLERY_ITEMS.map((item, index) => ({ item, index })).filter(
          ({ index }) => index % 3 === 2
        ),
        multiplier: -0.55,
      },
    ];

  return (
    <div className="space-y-0">
      {/* 1. Scroll-Linked Horizontal Parallax Filmstrip */}
      <section
        ref={stripSectionRef}
        className="relative overflow-hidden bg-gradient-to-b from-[#2A050A] via-[#470912] to-[#240408] text-white py-14 sm:py-16 border-y border-[#C9A24D]/30"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <ScrollReveal>
            <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.22em] text-[#EAD196] font-semibold">
              <Sparkles className="w-3.5 h-3.5" /> Moments &amp; Highlights
            </span>
            <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl font-bold text-white">
              Life at Kwality Bakersfield
            </h2>
          </ScrollReveal>
          <p className="text-xs sm:text-sm text-[#F5EDE2]/80 max-w-md">
            Scroll down to glide through our weekend live music nights,
            catering events, and signature Indian plates.
          </p>
        </div>

        <div className="overflow-hidden py-2">
          <div
            style={{
              transform: `translate3d(${stripShift}px, 0, 0)`,
              willChange: "transform",
            }}
            className="flex items-center gap-4 sm:gap-5 px-6 transition-transform duration-100 ease-out w-max"
          >
            {GALLERY_ITEMS.map((item, idx) => (
              <button
                key={`strip-${item.id}`}
                type="button"
                onClick={() => setLightboxIdx(idx)}
                className="group relative w-48 sm:w-56 aspect-[4/5] shrink-0 rounded-2xl overflow-hidden border border-white/15 bg-black/30 shadow-xl hover:border-[#EAD196] transition-all duration-300 hover:-translate-y-2 cursor-pointer text-left"
              >
                <img
                  src={item.src}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/15 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex flex-col justify-end p-3.5">
                  <span className="text-[10px] uppercase tracking-widest text-[#EAD196] font-semibold">
                    {item.tag}
                  </span>
                  <span className="text-xs font-bold text-white mt-0.5 line-clamp-1">
                    {item.title}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Staggered 3-Column Scroll-Parallax Gallery (All 11 Highlights) */}
      <section
        ref={gridSectionRef}
        className="max-w-7xl mx-auto px-4 sm:px-6 py-16 sm:py-20"
      >
        <ScrollReveal className="text-center max-w-2xl mx-auto mb-12">
          <span className="text-xs uppercase tracking-[0.22em] font-semibold text-[#A81820]">
            Culinary &amp; Event Gallery
          </span>
          <h2 className="mt-1.5 font-serif text-3xl sm:text-4xl font-bold text-[#241918]">
            Flavors, Celebrations &amp; Weekend Vibes
          </h2>
          <p className="mt-2 text-xs sm:text-sm text-[#6C5B57]">
            Click any poster below to inspect full screen.
          </p>
        </ScrollReveal>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6 sm:gap-7 py-4">
          {columns.map((col, colIdx) => (
            <div
              key={`col-${colIdx}`}
              style={
                {
                  "--parallax-y": `${colShift * col.multiplier}px`,
                } as React.CSSProperties
              }
              className={`space-y-6 sm:space-y-7 lg:[transform:translate3d(0,var(--parallax-y),0)] transition-transform duration-150 ease-out will-change-transform ${
                colIdx === 1 ? "lg:mt-8" : ""
              }`}
            >
              {col.items.map(({ item, index }) => (
                <ScrollReveal
                  key={item.id}
                  direction={
                    colIdx === 0 ? "left" : colIdx === 2 ? "right" : "up"
                  }
                  delayMs={(index % 3) * 90}
                >
                  <button
                    type="button"
                    onClick={() => setLightboxIdx(index)}
                    className="group relative w-full block aspect-[4/5] rounded-2xl overflow-hidden bg-white border border-[#E7DAC8] shadow-sm hover:shadow-2xl hover:border-[#A81820]/50 transition-all duration-500 hover:-translate-y-1.5 cursor-pointer text-left"
                  >
                    <img
                      src={item.src}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#24060A]/85 via-[#24060A]/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-end justify-between p-4">
                      <div>
                        <span className="text-[10px] uppercase tracking-widest text-[#EAD196] font-semibold block">
                          {item.tag}
                        </span>
                        <span className="font-serif text-base font-bold text-white">
                          {item.title}
                        </span>
                      </div>
                      <span className="w-9 h-9 rounded-full bg-white/90 text-[#241918] flex items-center justify-center shrink-0 shadow-md">
                        <ZoomIn className="w-4 h-4" />
                      </span>
                    </div>
                  </button>
                </ScrollReveal>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* Lightbox Modal rendered via Portal above Navbar & SiteShell */}
      {mounted &&
        lightboxIdx !== null &&
        createPortal(
          <div
            onClick={() => setLightboxIdx(null)}
            role="dialog"
            aria-modal="true"
            aria-label={GALLERY_ITEMS[lightboxIdx].title}
            className="fixed inset-0 z-[100] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-6"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="relative max-w-2xl w-full max-h-[92vh] flex flex-col items-center gap-3"
            >
              {/* Top Bar with Tag & Always-Visible Close Button */}
              <div className="w-full flex items-center justify-between text-white shrink-0">
                <span className="text-[11px] uppercase tracking-[0.2em] text-[#EAD196] font-semibold">
                  {GALLERY_ITEMS[lightboxIdx].tag} · {lightboxIdx + 1} /{" "}
                  {GALLERY_ITEMS.length}
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxIdx(null)}
                  aria-label="Close gallery preview"
                  className="w-9 h-9 rounded-full bg-white/15 hover:bg-white/30 text-white flex items-center justify-center transition cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Poster Image Box (Constrained so whole poster + header/footer fit cleanly) */}
              <div className="relative w-full min-h-0 flex-1 flex items-center justify-center rounded-2xl overflow-hidden border border-white/20 shadow-2xl bg-[#1A0609]">
                <img
                  src={GALLERY_ITEMS[lightboxIdx].src}
                  alt={GALLERY_ITEMS[lightboxIdx].title}
                  className="max-w-full max-h-[70vh] w-auto h-auto object-contain"
                />
              </div>

              {/* Bottom Prev / Title / Next Controls */}
              <div className="w-full flex items-center justify-between text-white shrink-0 pt-1">
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx(
                      (lightboxIdx - 1 + GALLERY_ITEMS.length) %
                        GALLERY_ITEMS.length
                    )
                  }
                  aria-label="Previous image"
                  className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center transition cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>

                <p className="font-serif text-base sm:text-lg font-bold text-center px-3 truncate">
                  {GALLERY_ITEMS[lightboxIdx].title}
                </p>

                <button
                  type="button"
                  onClick={() =>
                    setLightboxIdx((lightboxIdx + 1) % GALLERY_ITEMS.length)
                  }
                  aria-label="Next image"
                  className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 flex items-center justify-center transition cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
