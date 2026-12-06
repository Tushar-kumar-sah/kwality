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

  return (
    <div className="inline-flex items-center select-none">
      <img
        src="/images/kwality-logo.png"
        alt="Kwality Ice Cream"
        className={`${heightClass} w-auto object-contain ${
          variant === "dark" ? "brightness-110" : ""
        }`}
      />
    </div>
  );
}
