export const OWNER_COLORS = {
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

export const ORDER_STATUS_META: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  PAID: { label: "Paid • New", bg: "#FEF3C7", text: "#B45309" },
  ACCEPTED: { label: "Accepted", bg: "#E0F2FE", text: "#0369A1" },
  PREPARING: { label: "Preparing", bg: "#FFEDD5", text: "#C2410C" },
  READY: { label: "Ready", bg: "#DCFCE7", text: "#15803D" },
  DRIVER_ASSIGNED: { label: "Driver Assigned", bg: "#EDE9FE", text: "#6D28D9" },
  OUT_FOR_DELIVERY: { label: "Out for Delivery", bg: "#DBEAFE", text: "#1D4ED8" },
  DELIVERED: { label: "Delivered", bg: "#DCFCE7", text: "#15803D" },
  COMPLETED: { label: "Completed", bg: "#DCFCE7", text: "#166534" },
  CANCELLED: { label: "Cancelled", bg: "#FEE2E2", text: "#B91C1C" },
  REFUNDED: { label: "Refunded", bg: "#F3E8FF", text: "#7E22CE" },
};

export function getStatusMeta(status: string) {
  return (
    ORDER_STATUS_META[status] ?? {
      label: status,
      bg: OWNER_COLORS.sand,
      text: OWNER_COLORS.ink,
    }
  );
}

export interface BranchBadgeMeta {
  id: "california-ave" | "panama-ln";
  label: string;
  shortLabel: string;
  address: string;
  bg: string;
  text: string;
  border: string;
  accent: string;
}

export const BRANCH_BADGE_META: Record<
  "california-ave" | "panama-ln",
  BranchBadgeMeta
> = {
  "california-ave": {
    id: "california-ave",
    label: "California Ave",
    shortLabel: "California",
    address: "5625 California Ave",
    bg: "#FEE2E2",
    text: "#A81820",
    border: "#FECACA",
    accent: "#A81820",
  },
  "panama-ln": {
    id: "panama-ln",
    label: "Panama Lane",
    shortLabel: "Panama",
    address: "3541 Panama Ln",
    bg: "#E0F2FE",
    text: "#0369A1",
    border: "#BAE6FD",
    accent: "#0369A1",
  },
};

export function getBranchBadgeMeta(branchId: string): BranchBadgeMeta {
  return branchId === "california-ave"
    ? BRANCH_BADGE_META["california-ave"]
    : BRANCH_BADGE_META["panama-ln"];
}
