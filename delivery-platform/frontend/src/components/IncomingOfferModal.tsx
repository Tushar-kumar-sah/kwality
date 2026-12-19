"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { MapPin, Navigation, Store } from "lucide-react";
import { useRiderSession } from "@/hooks/useRiderSession";
import { formatMiles, formatUsd } from "@/lib/api";
import { THEME } from "@/theme/tokens";
import { OfferCountdownRing } from "./CountdownRing";
import { ColdChainWarning, OrderTempBadge } from "./TempBadges";

/**
 * Screen 3: Incoming Offer Modal (Socket.io push, 30s Redis TTL countdown)
 */
export function IncomingOfferModal() {
  const { pendingOffer, acceptOffer, rejectOffer } = useRiderSession();
  const [busy, setBusy] = useState(false);
  const router = useRouter();

  if (!pendingOffer) return null;

  const onAccept = async () => {
    setBusy(true);
    const ord = await acceptOffer(pendingOffer.offerId);
    setBusy(false);
    if (ord) {
      router.push(`/orders/${ord.id}/navigate-branch`);
    }
  };

  const onReject = async () => {
    setBusy(true);
    await rejectOffer(pendingOffer.offerId);
    setBusy(false);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-4 sm:items-center"
      style={{ backgroundColor: "rgba(35, 18, 20, 0.72)" }}
    >
      <div
        className="w-full max-w-md overflow-hidden rounded-3xl shadow-2xl"
        style={{ backgroundColor: THEME.brand.surface }}
      >
        <div
          className="flex items-center justify-between px-5 py-4"
          style={{
            backgroundColor: THEME.brand.maroon,
            color: THEME.text.inverse,
          }}
        >
          <div>
            <div
              className="text-[11px] font-bold uppercase tracking-widest"
              style={{ color: THEME.brand.gold }}
            >
              New Delivery Offer
            </div>
            <div className="text-xl font-black">
              #{pendingOffer.orderNumber}
            </div>
          </div>
          <div className="rounded-2xl bg-white p-1">
            <OfferCountdownRing
              expiresAt={pendingOffer.expiresAt}
              totalSeconds={pendingOffer.ttlSeconds ?? 30}
            />
          </div>
        </div>

        <div className="space-y-3.5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <OrderTempBadge type={pendingOffer.orderTempType} />
            <div className="text-right">
              <div
                className="text-2xl font-black tabular-nums"
                style={{ color: THEME.semantic.online }}
              >
                {formatUsd(pendingOffer.estimatedPayoutUsd)}
              </div>
              <div className="text-[11px] font-semibold text-[var(--kw-muted)]">
                Incl. {formatUsd(pendingOffer.tipUsd)} tip (100% yours)
                {pendingOffer.retryBumpUsd > 0
                  ? ` + ${formatUsd(pendingOffer.retryBumpUsd)} bump`
                  : ""}
              </div>
            </div>
          </div>

          <ColdChainWarning
            type={pendingOffer.orderTempType}
            meltLimitMinutes={pendingOffer.coldMeltLimitMinutes}
          />

          <div
            className="space-y-2.5 rounded-2xl border p-3.5"
            style={{
              backgroundColor: THEME.brand.cream,
              borderColor: THEME.brand.border,
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold">
                <Store className="h-4 w-4" style={{ color: THEME.brand.maroon }} />
                <span>{pendingOffer.branchName}</span>
              </div>
              <span className="text-xs font-bold text-[var(--kw-muted)]">
                {formatMiles(pendingOffer.pickupMiles)} pickup
              </span>
            </div>

            <div className="flex items-start justify-between gap-2 border-t border-[var(--kw-border)] pt-2">
              <div className="flex items-start gap-2 text-xs font-semibold">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0"
                  style={{ color: THEME.brand.saffron }}
                />
                <span>{pendingOffer.dropAddress}</span>
              </div>
              <span className="shrink-0 text-xs font-bold text-[var(--kw-muted)]">
                {formatMiles(pendingOffer.dropMiles)} drop
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={onReject}
              className="rounded-2xl border py-3.5 text-sm font-extrabold transition active:scale-95 disabled:opacity-50"
              style={{
                borderColor: THEME.brand.border,
                backgroundColor: THEME.brand.creamAlt,
                color: THEME.text.primary,
              }}
            >
              Reject
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={onAccept}
              className="inline-flex items-center justify-center gap-1.5 rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-lg transition active:scale-95 disabled:opacity-50"
              style={{ backgroundColor: THEME.brand.saffron }}
            >
              <Navigation className="h-4 w-4" />
              Accept Order
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
