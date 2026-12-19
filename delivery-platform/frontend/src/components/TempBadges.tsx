"use client";

import React from "react";
import { AlertTriangle, Flame, Package, Snowflake } from "lucide-react";
import type { OrderTempType, TempClass } from "@/types/domain";
import { THEME } from "@/theme/tokens";

export function OrderTempBadge({ type }: { type: OrderTempType }) {
  if (type === "COLD_ONLY") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
        style={{
          color: THEME.coldChain.cold,
          backgroundColor: THEME.coldChain.coldBg,
          borderColor: THEME.coldChain.coldBorder,
        }}
      >
        <Snowflake className="h-3 w-3" />
        COLD • Cold Bag
      </span>
    );
  }

  if (type === "MIXED") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
        style={{
          color: THEME.coldChain.mixed,
          backgroundColor: THEME.coldChain.mixedBg,
          borderColor: THEME.coldChain.mixedBorder,
        }}
      >
        <Flame className="h-3 w-3" />
        <Snowflake className="h-3 w-3" />
        MIXED • Separate Bags
      </span>
    );
  }

  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-bold"
      style={{
        color: THEME.coldChain.hot,
        backgroundColor: THEME.coldChain.hotBg,
        borderColor: THEME.coldChain.hotBorder,
      }}
    >
      <Flame className="h-3 w-3" />
      HOT • Hot Bag
    </span>
  );
}

export function ItemTempPill({ tempClass }: { tempClass: TempClass }) {
  if (tempClass === "COLD") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold"
        style={{
          color: THEME.coldChain.cold,
          backgroundColor: THEME.coldChain.coldBg,
        }}
      >
        <Snowflake className="h-2.5 w-2.5" />
        COLD
      </span>
    );
  }
  if (tempClass === "AMBIENT") {
    return (
      <span
        className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold"
        style={{
          color: THEME.coldChain.ambient,
          backgroundColor: THEME.coldChain.ambientBg,
        }}
      >
        <Package className="h-2.5 w-2.5" />
        AMBIENT
      </span>
    );
  }
  return (
    <span
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-bold"
      style={{
        color: THEME.coldChain.hot,
        backgroundColor: THEME.coldChain.hotBg,
      }}
    >
      <Flame className="h-2.5 w-2.5" />
      HOT
    </span>
  );
}

export function ColdChainWarning({
  type,
  meltLimitMinutes,
}: {
  type: OrderTempType;
  meltLimitMinutes: number | null;
}) {
  if (type === "HOT_ONLY" || !meltLimitMinutes) return null;
  return (
    <div
      className="flex items-start gap-2 rounded-xl border px-3 py-2 text-xs font-semibold"
      style={{
        color: THEME.coldChain.cold,
        backgroundColor: THEME.coldChain.coldBg,
        borderColor: THEME.coldChain.coldBorder,
      }}
    >
      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>
        {type === "MIXED"
          ? `Cold items: pack separately from hot food & deliver within ${meltLimitMinutes} min of pickup.`
          : `Cold items: keep inside insulated cold bag & deliver within ${meltLimitMinutes} min of pickup.`}
      </span>
    </div>
  );
}
