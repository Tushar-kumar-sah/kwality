import React from "react";

export function KwalityLogo({
  variant = "dark",
  size = "md",
}: {
  variant?: "light" | "dark";
  size?: "sm" | "md" | "lg";
}) {
  const scale = size === "sm" ? "scale-90" : size === "lg" ? "scale-110" : "";
  const titleColor = variant === "dark" ? "#FFFFFF" : "#A81820";
  const pillBg = variant === "dark" ? "#C9A24D" : "#A81820";
  const pillText = variant === "dark" ? "#3D070D" : "#FFFFFF";

  return (
    <div className={`inline-flex flex-col items-center select-none ${scale}`}>
      <span
        className="font-serif italic font-extrabold tracking-tight leading-none"
        style={{ color: titleColor, fontSize: "1.55rem" }}
      >
        Kwality
      </span>
      <span
        className="mt-0.5 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[10px] font-bold tracking-wider uppercase shadow-sm"
        style={{ backgroundColor: pillBg, color: pillText }}
      >
        <span className="text-[9px]" aria-hidden="true">
          🍦
        </span>
        Ice Cream
      </span>
    </div>
  );
}
