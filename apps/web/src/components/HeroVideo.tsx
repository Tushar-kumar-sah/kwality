"use client";

import React, { useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

export function HeroVideo({
  buttonPosition = "bottom-5 right-5",
}: {
  buttonPosition?: string;
}) {
  const [muted, setMuted] = useState(true);

  return (
    <>
      <video
        src="/videos/home-hero.mp4"
        poster="/images/hero-feast.jpg"
        autoPlay
        muted={muted}
        loop
        playsInline
        className="absolute inset-0 w-full h-full object-cover"
      />
      <button
        type="button"
        onClick={() => setMuted(!muted)}
        aria-label={muted ? "Unmute Hero Video" : "Mute Hero Video"}
        className={`absolute ${buttonPosition} z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition cursor-pointer`}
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
    </>
  );
}
