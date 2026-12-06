"use client";

import React, { useEffect, useState } from "react";

const LEFT_MONUMENTS = [
  { src: "/images/sketch-india-gate.png", top: "14%", width: "w-28 xl:w-36 2xl:w-44", factor: 0.05 },
  { src: "/images/sketch-lotus-temple.png", top: "32%", width: "w-28 xl:w-36 2xl:w-44", factor: 0.08 },
  { src: "/images/sketch-taj-mahal.png", top: "50%", width: "w-32 xl:w-40 2xl:w-48", factor: 0.06 },
  { src: "/images/sketch-qutub-minar.png", top: "68%", width: "w-20 xl:w-28 2xl:w-32", factor: 0.07 },
  { src: "/images/sketch-india-gate.png", top: "86%", width: "w-28 xl:w-36 2xl:w-44", factor: 0.04 },
];

const RIGHT_MONUMENTS = [
  { src: "/images/sketch-taj-mahal.png", top: "16%", width: "w-32 xl:w-40 2xl:w-48", factor: 0.06 },
  { src: "/images/sketch-qutub-minar.png", top: "33%", width: "w-20 xl:w-28 2xl:w-32", factor: 0.08 },
  { src: "/images/sketch-india-gate.png", top: "52%", width: "w-28 xl:w-36 2xl:w-44", factor: 0.05 },
  { src: "/images/sketch-lotus-temple.png", top: "70%", width: "w-28 xl:w-36 2xl:w-44", factor: 0.07 },
  { src: "/images/sketch-taj-mahal.png", top: "88%", width: "w-32 xl:w-40 2xl:w-48", factor: 0.04 },
];

export function IndianHeritageBackdrop() {
  const [scrollY, setScrollY] = useState(0);

  useEffect(() => {
    let raf = 0;
    const onScroll = () => {
      if (raf) return;
      raf = requestAnimationFrame(() => {
        setScrollY(window.scrollY || 0);
        raf = 0;
      });
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 hidden xl:block overflow-hidden select-none"
    >
      {LEFT_MONUMENTS.map((m, idx) => (
        <img
          key={`left-${idx}`}
          src={m.src}
          alt=""
          style={{
            top: m.top,
            transform: `translate3d(0, ${-(scrollY * m.factor)}px, 0)`,
          }}
          className={`absolute left-1 2xl:left-3 ${m.width} h-auto opacity-[0.26] mix-blend-multiply will-change-transform`}
        />
      ))}

      {RIGHT_MONUMENTS.map((m, idx) => (
        <img
          key={`right-${idx}`}
          src={m.src}
          alt=""
          style={{
            top: m.top,
            transform: `translate3d(0, ${-(scrollY * m.factor)}px, 0)`,
          }}
          className={`absolute right-1 2xl:right-3 ${m.width} h-auto opacity-[0.26] mix-blend-multiply will-change-transform`}
        />
      ))}
    </div>
  );
}
