import React from "react";

export function KwalityLogo({
  variant = "light",
  size = "md",
}: {
  variant?: "light" | "dark";
  size?: "sm" | "md" | "lg";
}) {
  const heightClass =
    size === "sm" ? "h-10 sm:h-11" : size === "lg" ? "h-14" : "h-12";

  if (variant === "dark") {
    return (
      <div className="inline-flex items-center rounded-xl bg-white/95 px-3.5 py-2 shadow-sm select-none">
        <img
          src="/images/kwality-logo.png"
          alt="Kwality Ice Cream"
          className={`${heightClass} w-auto object-contain`}
        />
      </div>
    );
  }

  return (
    <div className="inline-flex items-center select-none">
      <img
        src="/images/kwality-logo.png"
        alt="Kwality Ice Cream"
        className={`${heightClass} w-auto object-contain`}
      />
    </div>
  );
}
