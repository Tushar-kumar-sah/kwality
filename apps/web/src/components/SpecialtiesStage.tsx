"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight } from "lucide-react";

const SPECIALTIES = [
  {
    id: "indian-cuisine",
    title: "Indian Cuisine",
    watermark: "CURRIES",
    subtitle:
      "Traditional & authentic North Indian curries, sizzling tandoori, and garlic naan.",
    priceTag: "From $13.99",
    img: "/images/curry-naan.jpg",
    href: "/menu?category=North+Indian+Station",
    bgColor: "#7E141D",
    accent: "#EAD196",
  },
  {
    id: "ice-creams",
    title: "Ice Creams",
    watermark: "CREAMERY",
    subtitle:
      "Small-batch Rose Pistachio, Alphonso Mango, Saffron Malai Kulfi & Royal Falooda.",
    priceTag: "From $4.75",
    img: "/images/ice-cream-showcase.jpg",
    href: "/ice-cream",
    bgColor: "#A6264E",
    accent: "#FCE3D2",
  },
  {
    id: "snacks-chaats",
    title: "Snacks & Chaats",
    watermark: "CHAATS",
    subtitle:
      "Crispy Delhi samosa chaat, spiced chickpeas, yogurt, tamarind & mint chutneys.",
    priceTag: "From $4.99",
    img: "/images/chaat-samosa.jpg",
    href: "/menu?category=Chaat+Station",
    bgColor: "#B54E14",
    accent: "#FFE4B5",
  },
  {
    id: "south-indian",
    title: "South Indian",
    watermark: "DOSAS",
    subtitle:
      "Golden crispy masala dosas, piping hot sambar, idli, vada & fresh coconut chutney.",
    priceTag: "From $10.99",
    img: "/images/masala-dosa.jpg",
    href: "/menu?category=South+Indian+Station",
    bgColor: "#1B523B",
    accent: "#EAD196",
  },
];

type SpecialtyItem = (typeof SPECIALTIES)[number];

interface StageState {
  active: number;
  prev: number | null;
  dir: 1 | -1;
  stepId: number;
}

const EASING = "cubic-bezier(0.22, 1, 0.36, 1)";
const TRANSITION_MS = 650;
const AUTOPLAY_MS = 3500;

function SpecialtyPlate({
  item,
  interactive = false,
}: {
  item: SpecialtyItem;
  interactive?: boolean;
}) {
  const plateContent = (
    <div className="relative flex flex-col items-center">
      {/* Main Floating Plate */}
      <div className="relative w-48 h-48 sm:w-56 sm:h-56 lg:w-60 lg:h-60 rounded-full p-2 bg-white/15 backdrop-blur-xs border border-white/30 shadow-[0_24px_40px_rgba(0,0,0,0.42)] overflow-hidden group">
        <img
          src={item.img}
          alt={item.title}
          className="w-full h-full rounded-full object-cover group-hover:scale-105 transition-transform duration-500"
        />
      </div>

      {/* Glossy Mirrored Reflection Directly Beneath Plate */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none relative w-44 sm:w-52 h-14 -mt-1 overflow-hidden opacity-45"
        style={{
          maskImage:
            "linear-gradient(to bottom, rgba(0,0,0,0.75) 0%, transparent 82%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, rgba(0,0,0,0.75) 0%, transparent 82%)",
        }}
      >
        <img
          src={item.img}
          alt=""
          className="w-44 h-44 sm:w-52 sm:h-52 mx-auto rounded-full object-cover -scale-y-100 blur-[1.5px] brightness-90"
        />
      </div>
    </div>
  );

  if (!interactive) return plateContent;

  return (
    <Link href={item.href} className="block focus:outline-none">
      {plateContent}
    </Link>
  );
}

function SpecialtyInfoContent({
  item,
  interactive = false,
}: {
  item: SpecialtyItem;
  interactive?: boolean;
}) {
  return (
    <div className="space-y-3 text-center lg:text-left">
      <h3 className="font-serif text-3xl sm:text-4xl font-bold text-white leading-tight">
        {item.title}
      </h3>
      <p className="text-xs sm:text-sm text-white/85 leading-relaxed max-w-sm mx-auto lg:mx-0">
        {item.subtitle}
      </p>
      <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-4">
        <span
          style={{ color: item.accent }}
          className="text-lg font-extrabold tracking-tight"
        >
          {item.priceTag}
        </span>
        {interactive ? (
          <Link
            href={item.href}
            className="inline-flex items-center gap-2 rounded-full bg-white text-[#241918] hover:bg-[#FAF6F0] px-5 py-2.5 text-xs font-bold shadow-lg transition hover:scale-105"
          >
            <span>Explore {item.title}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#A81820]" />
          </Link>
        ) : (
          <span className="inline-flex items-center gap-2 rounded-full bg-white text-[#241918] px-5 py-2.5 text-xs font-bold shadow-lg">
            <span>Explore {item.title}</span>
            <ArrowRight className="w-3.5 h-3.5 text-[#A81820]" />
          </span>
        )}
      </div>
    </div>
  );
}

export function SpecialtiesStage() {
  const [stage, setStage] = useState<StageState>({
    active: 0,
    prev: null,
    dir: 1,
    stepId: 0,
  });
  const cleanupTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const transitionTo = useCallback((nextIdx: number, dir: 1 | -1) => {
    setStage((curr) => {
      if (nextIdx === curr.active) return curr;
      return {
        active: nextIdx,
        prev: curr.active,
        dir,
        stepId: curr.stepId + 1,
      };
    });

    if (cleanupTimerRef.current) {
      clearTimeout(cleanupTimerRef.current);
    }
    cleanupTimerRef.current = setTimeout(() => {
      setStage((curr) => ({ ...curr, prev: null }));
    }, TRANSITION_MS + 40);
  }, []);

  useEffect(() => {
    return () => {
      if (cleanupTimerRef.current) clearTimeout(cleanupTimerRef.current);
    };
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      const nextIdx = (stage.active + 1) % SPECIALTIES.length;
      transitionTo(nextIdx, 1);
    }, AUTOPLAY_MS);
    return () => clearTimeout(id);
  }, [stage.active, stage.stepId, transitionTo]);

  const handlePrev = () => {
    const nextIdx = (stage.active - 1 + SPECIALTIES.length) % SPECIALTIES.length;
    transitionTo(nextIdx, -1);
  };

  const handleNext = () => {
    const nextIdx = (stage.active + 1) % SPECIALTIES.length;
    transitionTo(nextIdx, 1);
  };

  const handleSelect = (idx: number) => {
    if (idx === stage.active) return;
    const dir: 1 | -1 = idx > stage.active ? 1 : -1;
    transitionTo(idx, dir);
  };

  const current = SPECIALTIES[stage.active];
  const previous = stage.prev !== null ? SPECIALTIES[stage.prev] : null;
  const hasAnimated = stage.stepId > 0;

  return (
    <div
      style={{
        backgroundColor: current.bgColor,
        transition: `background-color 700ms ${EASING}`,
      }}
      className="relative rounded-3xl overflow-hidden text-white shadow-2xl border border-white/15 min-h-[440px] sm:min-h-[480px] flex flex-col justify-between p-6 sm:p-10"
    >
      {/* Ambient Studio Lighting Gradient Overlay (preserves depth while bgColor smoothly morphs) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 42%, rgba(255,255,255,0.16) 0%, rgba(0,0,0,0.06) 52%, rgba(0,0,0,0.36) 100%)",
        }}
      />

      {/* Diagonal Ribbed Light Beam Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          background:
            "repeating-linear-gradient(125deg, rgba(255,255,255,0.0) 0px, rgba(255,255,255,0.0) 14px, rgba(255,255,255,0.18) 14px, rgba(255,255,255,0.18) 22px)",
          maskImage:
            "linear-gradient(115deg, transparent 22%, black 48%, black 66%, transparent 86%)",
          WebkitMaskImage:
            "linear-gradient(115deg, transparent 22%, black 48%, black 66%, transparent 86%)",
        }}
      />

      {/* Giant Watermark Typography Behind Center Dish (with Horizontal Parallax Slide) */}
      <div
        aria-hidden="true"
        className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 flex items-center justify-center overflow-hidden h-36 sm:h-48"
      >
        {previous && (
          <span
            key={`out-wm-${stage.stepId}`}
            style={{
              animation: `${
                stage.dir === 1
                  ? "kwalityWatermarkOutNext"
                  : "kwalityWatermarkOutPrev"
              } ${TRANSITION_MS}ms ${EASING} both`,
            }}
            className="absolute font-serif text-[4.5rem] sm:text-[7.5rem] lg:text-[9.5rem] font-extrabold uppercase tracking-wider text-white/15 whitespace-nowrap"
          >
            {previous.watermark}
          </span>
        )}
        <span
          key={`in-wm-${stage.stepId}`}
          style={
            hasAnimated
              ? {
                  animation: `${
                    stage.dir === 1
                      ? "kwalityWatermarkInNext"
                      : "kwalityWatermarkInPrev"
                  } ${TRANSITION_MS}ms ${EASING} both`,
                }
              : undefined
          }
          className="font-serif text-[4.5rem] sm:text-[7.5rem] lg:text-[9.5rem] font-extrabold uppercase tracking-wider text-white/15 whitespace-nowrap"
        >
          {current.watermark}
        </span>
      </div>

      {/* Top Row: Index Counter */}
      <div className="relative z-10 flex items-center justify-between text-xs font-semibold tracking-widest text-white/80">
        <span className="tabular-nums">
          [ {stage.active + 1} / {SPECIALTIES.length} ]
        </span>
        <span className="uppercase tracking-[0.2em] text-[11px] text-[#EAD196]">
          Kwality Signature Categories
        </span>
      </div>

      {/* Main Stage: Left Info | Center Kinetic Sliding Plates | Right Switcher */}
      <div className="relative z-10 my-4 grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center">
        {/* Left Info (Vertical Editorial Roll Transition) */}
        <div className="lg:col-span-4 order-2 lg:order-1 relative min-h-[195px] flex items-center overflow-hidden">
          {previous && (
            <div
              key={`out-text-${stage.stepId}`}
              style={{
                animation: `${
                  stage.dir === 1 ? "kwalityTextOutNext" : "kwalityTextOutPrev"
                } 550ms ${EASING} both`,
              }}
              className="absolute inset-0 flex items-center pointer-events-none"
            >
              <div className="w-full">
                <SpecialtyInfoContent item={previous} />
              </div>
            </div>
          )}
          <div
            key={`in-text-${stage.stepId}`}
            style={
              hasAnimated
                ? {
                    animation: `${
                      stage.dir === 1 ? "kwalityTextInNext" : "kwalityTextInPrev"
                    } 600ms ${EASING} both`,
                  }
                : undefined
            }
            className="relative w-full min-h-[195px] flex items-center"
          >
            <div className="w-full">
              <SpecialtyInfoContent item={current} interactive />
            </div>
          </div>
        </div>

        {/* Center Stage: Simultaneous Outgoing + Incoming Sliding Dish with Reflection */}
        <div className="lg:col-span-4 order-1 lg:order-2 relative h-[250px] sm:h-[290px] flex items-center justify-center">
          {previous && (
            <div
              key={`out-dish-${stage.stepId}`}
              style={{
                animation: `${
                  stage.dir === 1 ? "kwalityDishOutNext" : "kwalityDishOutPrev"
                } ${TRANSITION_MS}ms ${EASING} both`,
              }}
              className="absolute inset-0 flex items-center justify-center pointer-events-none"
            >
              <SpecialtyPlate item={previous} />
            </div>
          )}

          <div
            key={`in-dish-${stage.stepId}`}
            style={
              hasAnimated
                ? {
                    animation: `${
                      stage.dir === 1 ? "kwalityDishInNext" : "kwalityDishInPrev"
                    } ${TRANSITION_MS}ms ${EASING} both`,
                  }
                : undefined
            }
            className="relative z-10"
          >
            <div className="animate-float-slow">
              <SpecialtyPlate item={current} interactive />
            </div>
          </div>
        </div>

        {/* Right: Thumbnail Switcher + Prev/Next */}
        <div className="lg:col-span-4 order-3 flex flex-col items-center lg:items-end justify-end gap-4">
          <div className="grid grid-cols-4 lg:grid-cols-2 gap-2.5">
            {SPECIALTIES.map((sp, idx) => {
              const isSelected = idx === stage.active;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => handleSelect(idx)}
                  aria-label={`Select ${sp.title}`}
                  className={`group flex flex-col items-center p-1.5 rounded-xl border transition-all duration-300 cursor-pointer ${
                    isSelected
                      ? "bg-white/25 border-white shadow-md scale-105"
                      : "bg-black/20 border-white/15 hover:bg-white/15 opacity-75 hover:opacity-100"
                  }`}
                >
                  <img
                    src={sp.img}
                    alt={sp.title}
                    className="w-12 h-12 sm:w-14 sm:h-14 rounded-lg object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                  <span className="mt-1 text-[10px] font-semibold text-white truncate max-w-[68px]">
                    {sp.title}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="Previous Specialty"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 active:scale-90 border border-white/25 flex items-center justify-center transition cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleNext}
              aria-label="Next Specialty"
              className="w-10 h-10 rounded-full bg-white/15 hover:bg-white/30 active:scale-90 border border-white/25 flex items-center justify-center transition cursor-pointer"
            >
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Auto-Slide Progress Track */}
      <div className="relative z-10 mt-2 grid grid-cols-4 gap-2 max-w-xs sm:max-w-sm">
        {SPECIALTIES.map((sp, idx) => {
          const isCurrent = idx === stage.active;
          const isPast = idx < stage.active;
          return (
            <button
              key={sp.id + "-prog"}
              type="button"
              onClick={() => handleSelect(idx)}
              aria-label={`Jump to ${sp.title}`}
              className="h-1 rounded-full bg-white/20 overflow-hidden cursor-pointer"
            >
              {isCurrent ? (
                <div
                  key={`prog-fill-${stage.stepId}`}
                  style={{
                    animation: `kwalitySlideProgress ${AUTOPLAY_MS}ms linear both`,
                    transformOrigin: "left center",
                  }}
                  className="h-full w-full bg-white rounded-full"
                />
              ) : (
                <div
                  className={`h-full rounded-full ${
                    isPast ? "w-full bg-white/60" : "w-0"
                  }`}
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
