// =============================================================================
// Kwality Rider App — Centralized Theme Tokens (Single Source of Truth)
// Warm saffron / maroon / cream palette; swap hex values here to rebrand.
// =============================================================================

export const THEME = {
  brand: {
    maroon: "#5B0E14",       // Primary Kwality header & hero background
    maroonDeep: "#3B070B",   // Deep pressed state / modal backdrop tint
    maroonSoft: "#8A1C24",   // Secondary accent button
    saffron: "#D97706",      // Primary call-to-action / highlights
    saffronLight: "#FDE68A", // Warm subtle pill fill
    gold: "#E09F3E",         // Hairline borders & badges on dark maroon
    cream: "#FAF3E8",        // App background
    creamAlt: "#F3E7D4",     // Secondary card surface
    surface: "#FFFFFF",      // Elevated card surface
    border: "#E6D5BE",       // Card outline
  },
  text: {
    primary: "#231214",
    secondary: "#6A4E4B",
    muted: "#917773",
    inverse: "#FAF3E8",
  },
  semantic: {
    online: "#15803D",
    onlineBg: "#DCFCE7",
    offline: "#6B7280",
    offlineBg: "#F3F4F6",
    warning: "#B45309",
    warningBg: "#FEF3C7",
    danger: "#B91C1C",
    dangerBg: "#FEE2E2",
  },
  coldChain: {
    hot: "#C2410C",
    hotBg: "#FFEDD5",
    hotBorder: "#FDBA74",
    cold: "#0369A1",
    coldBg: "#E0F2FE",
    coldBorder: "#7DD3FC",
    ambient: "#4B5563",
    ambientBg: "#F3F4F6",
    ambientBorder: "#D1D5DB",
    mixed: "#7E22CE",
    mixedBg: "#F3E8FF",
    mixedBorder: "#D8B4FE",
  },
  branch: {
    "california-ave": {
      label: "California Ave",
      color: "#A81820",
      bg: "#FEE2E2",
    },
    "panama-ln": {
      label: "Panama Ln",
      color: "#0369A1",
      bg: "#E0F2FE",
    },
  },
} as const;

export const THEME_CSS_VARS = {
  "--kw-maroon": THEME.brand.maroon,
  "--kw-maroon-deep": THEME.brand.maroonDeep,
  "--kw-maroon-soft": THEME.brand.maroonSoft,
  "--kw-saffron": THEME.brand.saffron,
  "--kw-gold": THEME.brand.gold,
  "--kw-cream": THEME.brand.cream,
  "--kw-cream-alt": THEME.brand.creamAlt,
  "--kw-surface": THEME.brand.surface,
  "--kw-border": THEME.brand.border,
  "--kw-ink": THEME.text.primary,
  "--kw-muted": THEME.text.secondary,
} as const;
