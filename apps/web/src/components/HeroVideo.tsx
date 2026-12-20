"use client";

import React, { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

export function HeroVideo({
  buttonPosition = "bottom-5 right-5",
}: {
  buttonPosition?: string;
}) {
  const [muted, setMuted] = useState(true);
  const [playVideo, setPlayVideo] = useState(false);

  useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!reduce) {
      setPlayVideo(true);
    }
  }, []);

  return (
    <>
      <img
        src="/images/hero-feast.jpg"
        alt="Authentic Indian feast with curries, naan, and biryani from Kwality Bakersfield"
        className="absolute inset-0 w-full h-full object-cover"
      />
      {playVideo && (
        <video
          src="/videos/home-hero.mp4"
          poster="/images/hero-feast.jpg"
          autoPlay
          muted={muted}
          loop
          playsInline
          preload="none"
          aria-label="Decorative showcase video of Kwality Indian Cuisine dishes and hospitality"
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}
      {playVideo && (
        <button
          type="button"
          onClick={() => setMuted(!muted)}
          aria-label={muted ? "Unmute hero video" : "Mute hero video"}
          className={`absolute ${buttonPosition} z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition cursor-pointer`}
        >
          {muted ? (
            <>
              <VolumeX className="w-3.5 h-3.5 text-[#C9A24D]" aria-hidden="true" />
              <span>Unmute</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-[#C9A24D]" aria-hidden="true" />
              <span>Sound On</span>
            </>
          )}
        </button>
      )}
    </>
  );
}
