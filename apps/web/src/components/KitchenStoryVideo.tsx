"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

export function KitchenStoryVideo() {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.play().catch(() => {});
        } else {
          el.pause();
        }
      },
      { threshold: 0.35 }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="mt-6 relative rounded-xl overflow-hidden h-56 bg-[#241918]">
      <video
        ref={videoRef}
        src="/videos/catering-hero.mp4"
        poster="/images/biryani.jpg"
        muted={muted}
        loop
        playsInline
        preload="none"
        aria-label="Decorative catering and kitchen video from Kwality Bakersfield"
        className="w-full h-full object-cover"
      />
      <button
        type="button"
        onClick={() => setMuted(!muted)}
        aria-label={muted ? "Unmute Kitchen Video" : "Mute Kitchen Video"}
        className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-black/60 hover:bg-black/80 border border-white/20 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-xs transition cursor-pointer"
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
    </div>
  );
}
