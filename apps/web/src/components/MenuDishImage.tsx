"use client";

import React, { useEffect, useRef, useState } from "react";
import { UtensilsCrossed } from "lucide-react";

const MAX_RETRIES = 3;
const RETRY_DELAYS_MS = [250, 700, 1400];

interface MenuDishImageProps {
  src: string;
  alt: string;
  eager?: boolean;
  isDark?: boolean;
  className?: string;
}

/**
 * Resilient food image loader:
 * - Shows a soft shimmer skeleton while loading (never a harsh broken black box)
 * - Automatically retries up to 3 times with backoff on transient ERR_CONNECTION_RESET
 * - Falls back cleanly to a Kwality dish badge if all retries fail
 */
export function MenuDishImage({
  src,
  alt,
  eager = false,
  isDark = false,
  className = "",
}: MenuDishImageProps) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    setAttempt(0);
    setLoaded(false);
    setFailed(false);
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [src]);

  // Handle cached images that finished loading before React hydration;
  // only retry in effect for eager images so offscreen lazy images never burn retries.
  useEffect(() => {
    const el = imgRef.current;
    if (!el || !el.complete) return;
    if (el.naturalWidth > 0) {
      setLoaded(true);
      setFailed(false);
    } else if (eager) {
      if (attempt < MAX_RETRIES) {
        const delay = RETRY_DELAYS_MS[attempt] ?? 1500;
        timerRef.current = setTimeout(() => {
          setAttempt((prev) => prev + 1);
        }, delay);
      } else {
        setFailed(true);
      }
    }
  }, [attempt, eager, src]);

  const resolvedSrc =
    attempt === 0
      ? src
      : `${src}${src.includes("?") ? "&" : "?"}retry=${attempt}`;

  const handleLoad = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    setLoaded(true);
    setFailed(false);
  };

  const handleError = () => {
    if (timerRef.current) clearTimeout(timerRef.current);
    if (attempt < MAX_RETRIES) {
      const delay = RETRY_DELAYS_MS[attempt] ?? 1500;
      timerRef.current = setTimeout(() => {
        setAttempt((prev) => prev + 1);
      }, delay);
    } else {
      setFailed(true);
    }
  };

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`w-full h-full flex flex-col items-center justify-center gap-2 px-4 text-center ${
          isDark
            ? "bg-white/5 text-[#EAD196]/85"
            : "bg-[#F5EDE2] text-[#A81820]/80"
        }`}
      >
        <UtensilsCrossed className="w-7 h-7 opacity-75" />
        <span className="text-[11px] font-semibold line-clamp-2">{alt}</span>
      </div>
    );
  }

  return (
    <>
      {!loaded && (
        <div
          aria-hidden="true"
          className={`absolute inset-0 animate-pulse ${
            isDark ? "bg-white/10" : "bg-[#EFE4D3]/80"
          }`}
        />
      )}
      <img
        ref={imgRef}
        src={resolvedSrc}
        alt={alt}
        loading={eager || attempt > 0 ? "eager" : "lazy"}
        fetchPriority={eager ? "high" : "auto"}
        decoding="async"
        onLoad={handleLoad}
        onError={handleError}
        className={`${className} transition-opacity duration-200 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
    </>
  );
}
