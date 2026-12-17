export const DRIVER_COLORS = {
  ivory: "#FAF6F0",
  cream: "#F5EDE2",
  sand: "#EFE4D3",
  border: "#E7DAC8",
  red: "#A81820",
  redDark: "#881219",
  burgundy: "#5E0D16",
  burgundyDark: "#3D070D",
  noir: "#1A0609",
  gold: "#C9A24D",
  champagne: "#EAD196",
  ink: "#241918",
  muted: "#6C5B57",
  white: "#FFFFFF",
  emerald: "#15803D",
  emeraldBg: "#DCFCE7",
  amber: "#B45309",
  amberBg: "#FEF3C7",
  sky: "#0369A1",
  skyBg: "#E0F2FE",
  danger: "#B91C1C",
  dangerBg: "#FEE2E2",
} as const;

export const DELIVERY_STEPS = [
  { key: "DRIVER_ASSIGNED", label: "Assigned" },
  { key: "PICKED_UP", label: "Picked Up" },
  { key: "OUT_FOR_DELIVERY", label: "On Way" },
  { key: "DELIVERED", label: "Delivered" },
] as const;

export function getDriverOrderMeta(status: string) {
  switch (status) {
    case "PAID":
    case "ACCEPTED":
    case "PREPARING":
      return { label: "Kitchen Prepping", bg: "#FFEDD5", text: "#C2410C" };
    case "READY":
      return { label: "Ready for Pickup", bg: "#DCFCE7", text: "#15803D" };
    case "DRIVER_ASSIGNED":
      return { label: "Go to Store", bg: "#EDE9FE", text: "#6D28D9" };
    case "PICKED_UP":
      return { label: "Picked Up", bg: "#E0F2FE", text: "#0369A1" };
    case "OUT_FOR_DELIVERY":
      return { label: "Out for Delivery", bg: "#DBEAFE", text: "#1D4ED8" };
    case "DELIVERED":
    case "COMPLETED":
      return { label: "Delivered", bg: "#DCFCE7", text: "#15803D" };
    default:
      return { label: status, bg: "#EFE4D3", text: "#241918" };
  }
}
