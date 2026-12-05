import React from "react";

export function KwalityLogo({
  variant = "light",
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
        style={{
          color: titleColor,
          fontSize: "1.65rem",
          textShadow:
            variant === "light"
              ? "0 1px 0 rgba(255,255,255,0.8)"
              : "0 1px 2px rgba(0,0,0,0.3)",
        }}
      >
        Kwality
      </span>
      <span
        className="mt-0.5 inline-flex items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-bold tracking-wider uppercase shadow-sm"
        style={{ backgroundColor: pillBg, color: pillText }}
      >
        <span className="text-[10px]" aria-hidden="true">
          🍦
        </span>
        Ice Cream
      </span>
    </div>
  );
}
