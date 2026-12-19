"use client";

import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Award, DollarSign, Flame, Snowflake } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRiderSession } from "@/hooks/useRiderSession";
import { apiFetch, formatUsd } from "@/lib/api";
import { THEME } from "@/theme/tokens";
import type { EarningsResponse } from "@/types/domain";

/**
 * Screen 8: Earnings — per-order payout, tips (100% to rider), incentives,
 * daily/weekly totals, history. KWALITY10 promo never reduces rider payout.
 */
export default function EarningsPage() {
  const router = useRouter();
  const { token, booted } = useRiderSession();
  const [range, setRange] = useState<"day" | "week">("day");
  const [data, setData] = useState<EarningsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (booted && !token) router.replace("/login");
  }, [booted, token, router]);

  useEffect(() => {
    if (!token) return;
    setLoading(true);
    apiFetch<EarningsResponse>(`/rider/earnings?range=${range}`, { token })
      .then(setData)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [token, range]);

  return (
    <AppShell title="Earnings" subtitle="100% of tips go directly to you">
      <div className="space-y-4">
        <div
          className="grid grid-cols-2 rounded-2xl border p-1"
          style={{
            backgroundColor: THEME.brand.surface,
            borderColor: THEME.brand.border,
          }}
        >
          {(["day", "week"] as const).map((r) => {
            const active = range === r;
            return (
              <button
                key={r}
                type="button"
                onClick={() => setRange(r)}
                className="rounded-xl py-2 text-xs font-extrabold uppercase tracking-wide transition"
                style={{
                  backgroundColor: active ? THEME.brand.maroon : "transparent",
                  color: active ? THEME.text.inverse : THEME.text.secondary,
                }}
              >
                {r === "day" ? "Today" : "Last 7 Days"}
              </button>
            );
          })}
        </div>

        {loading || !data ? (
          <div className="py-10 text-center text-sm font-semibold text-[var(--kw-muted)]">
            Loading earnings…
          </div>
        ) : (
          <>
            <div
              className="rounded-3xl p-5 shadow-md"
              style={{
                backgroundColor: THEME.brand.maroon,
                color: THEME.text.inverse,
              }}
            >
              <div
                className="text-[11px] font-extrabold uppercase tracking-wider"
                style={{ color: THEME.brand.gold }}
              >
                {range === "day" ? "Today Total" : "Weekly Total"}
              </div>
              <div className="mt-1 text-4xl font-black tabular-nums">
                {formatUsd(data.summary.totalPayoutUsd)}
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2 border-t border-white/15 pt-3 text-xs">
                <div>
                  <div className="opacity-70">Deliveries</div>
                  <div className="font-black">{data.summary.ordersCount}</div>
                </div>
                <div>
                  <div className="opacity-70">100% Tips</div>
                  <div className="font-black">{formatUsd(data.summary.tipsUsd)}</div>
                </div>
                <div>
                  <div className="opacity-70">Miles</div>
                  <div className="font-black">{data.summary.totalMiles.toFixed(1)}</div>
                </div>
              </div>
            </div>

            {/* Breakdown Grid */}
            <div
              className="grid grid-cols-2 gap-2.5 rounded-3xl border p-4"
              style={{
                backgroundColor: THEME.brand.surface,
                borderColor: THEME.brand.border,
              }}
            >
              {[
                { label: "Base Fee", val: data.summary.baseFeeUsd },
                { label: "Distance Fee", val: data.summary.distanceFeeUsd },
                { label: "Waiting Fee", val: data.summary.waitingFeeUsd },
                { label: "Surge Bonus", val: data.summary.surgeBonusUsd },
                { label: "Incentives", val: data.summary.incentiveBonusUsd },
                { label: "Retry Bumps", val: data.summary.retryBumpUsd },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-2xl p-3"
                  style={{ backgroundColor: THEME.brand.cream }}
                >
                  <div className="text-[11px] font-bold text-[var(--kw-muted)]">
                    {item.label}
                  </div>
                  <div className="mt-0.5 text-base font-black tabular-nums">
                    {formatUsd(item.val)}
                  </div>
                </div>
              ))}
            </div>

            {/* Active Incentives */}
            {data.activeIncentives.length > 0 ? (
              <div
                className="space-y-2 rounded-3xl border p-4"
                style={{
                  backgroundColor: THEME.brand.surface,
                  borderColor: THEME.brand.border,
                }}
              >
                <div className="flex items-center gap-1.5 text-sm font-black">
                  <Award className="h-4 w-4" style={{ color: THEME.brand.saffron }} />
                  Active Incentives
                </div>
                {data.activeIncentives.map((inc) => (
                  <div
                    key={inc.id}
                    className="rounded-2xl border p-3 text-xs"
                    style={{
                      backgroundColor: THEME.semantic.warningBg,
                      borderColor: "#FCD34D",
                    }}
                  >
                    <div className="flex items-center justify-between font-black">
                      <span>{inc.title}</span>
                      <span>+{formatUsd(Number(inc.amount_usd))}</span>
                    </div>
                    <p className="mt-0.5 opacity-80">{inc.description}</p>
                  </div>
                ))}
              </div>
            ) : null}

            {/* History */}
            <div
              className="space-y-2.5 rounded-3xl border p-4"
              style={{
                backgroundColor: THEME.brand.surface,
                borderColor: THEME.brand.border,
              }}
            >
              <div className="flex items-center gap-1.5 text-sm font-black">
                <DollarSign className="h-4 w-4" style={{ color: THEME.semantic.online }} />
                Order History
              </div>
              {data.history.length === 0 ? (
                <p className="py-4 text-center text-xs text-[var(--kw-muted)]">
                  No settled deliveries in this period yet.
                </p>
              ) : (
                data.history.map((row) => (
                  <div
                    key={row.id}
                    className="rounded-2xl border p-3 text-xs"
                    style={{
                      backgroundColor: THEME.brand.cream,
                      borderColor: THEME.brand.border,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 font-black">
                        {row.orderTempType === "COLD_ONLY" ? (
                          <Snowflake className="h-3.5 w-3.5 text-sky-600" />
                        ) : (
                          <Flame className="h-3.5 w-3.5 text-orange-600" />
                        )}
                        #{row.orderNumber} • {row.branchName}
                      </div>
                      <span
                        className="text-sm font-black tabular-nums"
                        style={{ color: THEME.semantic.online }}
                      >
                        {formatUsd(row.totalPayoutUsd)}
                      </span>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[var(--kw-muted)]">
                      <span>Base {formatUsd(row.baseFeeUsd)}</span>
                      <span>
                        Dist {formatUsd(row.distanceFeeUsd)} ({row.distanceMiles.toFixed(1)} mi)
                      </span>
                      <span>Wait {formatUsd(row.waitingFeeUsd)}</span>
                      <span>Surge {formatUsd(row.surgeBonusUsd)}</span>
                      <span>Inc {formatUsd(row.incentiveBonusUsd)}</span>
                      <span className="font-bold text-[var(--kw-ink)]">
                        Tip {formatUsd(row.tipUsd)}
                      </span>
                    </div>
                    {row.promoCode ? (
                      <div className="mt-1 text-[10px] font-bold text-emerald-700">
                        Customer used {row.promoCode} (-{formatUsd(row.promoDiscountUsd)}) — Rider payout protected ✓
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
