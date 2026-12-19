"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { Camera, CheckCircle2, KeyRound } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { useRiderSession } from "@/hooks/useRiderSession";
import { apiFetch, formatUsd } from "@/lib/api";
import { THEME } from "@/theme/tokens";
import type { Order, PayoutBreakdown } from "@/types/domain";

/**
 * Screen 7: Delivery confirmation — customer 4-digit OTP OR proof photo.
 * On success, displays complete payout breakdown (base + distance + wait + surge + 100% tip).
 */
export default function DeliverPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { token, booted, currentLocation, refreshAll } = useRiderSession();
  const [order, setOrder] = useState<Order | null>(null);
  const [otp, setOtp] = useState("");
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [payout, setPayout] = useState<PayoutBreakdown | null>(null);
  const [flagged, setFlagged] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (booted && !token) router.replace("/login");
  }, [booted, token, router]);

  useEffect(() => {
    if (!token || !id) return;
    apiFetch<{ order: Order }>(`/orders/${id}`, { token })
      .then((res) => setOrder(res.order))
      .catch((err) => setError(err instanceof Error ? err.message : "Load failed"));
  }, [token, id]);

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleDeliver = async () => {
    if (!order) return;
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        payout: PayoutBreakdown;
        flaggedWithoutGeofence: boolean;
      }>(`/orders/${order.id}/deliver`, {
        method: "POST",
        token,
        body: JSON.stringify({
          otp: otp.length === 4 ? otp : undefined,
          photoDataUrl: photoDataUrl ?? undefined,
          lat: currentLocation?.lat,
          lng: currentLocation?.lng,
        }),
      });
      setPayout(res.payout);
      setFlagged(res.flaggedWithoutGeofence);
      await refreshAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delivery confirmation failed");
    } finally {
      setBusy(false);
    }
  };

  if (payout) {
    return (
      <AppShell title="Delivered!" subtitle="Earnings settled instantly" showBottomNav={false}>
        <div className="space-y-4 text-center">
          <div
            className="mx-auto flex h-20 w-20 items-center justify-center rounded-full"
            style={{ backgroundColor: THEME.semantic.onlineBg }}
          >
            <CheckCircle2 className="h-11 w-11" style={{ color: THEME.semantic.online }} />
          </div>
          <div>
            <h2 className="text-2xl font-black">Order Delivered</h2>
            <p className="text-xs text-[var(--kw-muted)]">
              #{order?.orderNumber} • Payout credited to your ledger
            </p>
          </div>

          {flagged ? (
            <div className="rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
              Audit notice: delivery completed outside restaurant/customer geofence flag recorded.
            </div>
          ) : null}

          <div
            className="space-y-2 rounded-3xl border p-5 text-left text-sm"
            style={{
              backgroundColor: THEME.brand.surface,
              borderColor: THEME.brand.border,
            }}
          >
            <div className="flex justify-between">
              <span className="text-[var(--kw-muted)]">Base Fee</span>
              <span className="font-bold">{formatUsd(payout.baseFeeUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--kw-muted)]">
                Distance Fee ({payout.distanceMiles.toFixed(1)} mi)
              </span>
              <span className="font-bold">{formatUsd(payout.distanceFeeUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--kw-muted)]">
                Waiting Fee ({payout.waitMinutes.toFixed(1)} min)
              </span>
              <span className="font-bold">{formatUsd(payout.waitingFeeUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--kw-muted)]">
                Surge Bonus ({payout.surgeMultiplier}x)
              </span>
              <span className="font-bold">{formatUsd(payout.surgeBonusUsd)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-[var(--kw-muted)]">Incentives</span>
              <span className="font-bold">{formatUsd(payout.incentiveBonusUsd)}</span>
            </div>
            {payout.retryBumpUsd > 0 ? (
              <div className="flex justify-between">
                <span className="text-[var(--kw-muted)]">Offer Retry Bump</span>
                <span className="font-bold">{formatUsd(payout.retryBumpUsd)}</span>
              </div>
            ) : null}
            <div className="flex justify-between">
              <span className="font-bold">Customer Tip (100% yours)</span>
              <span className="font-black text-emerald-700">
                {formatUsd(payout.tipUsd)}
              </span>
            </div>
            <div className="flex justify-between border-t border-[var(--kw-border)] pt-2.5 text-lg font-black">
              <span>Total Earned</span>
              <span style={{ color: THEME.semantic.online }}>
                {formatUsd(payout.totalPayoutUsd)}
              </span>
            </div>
          </div>

          <Link
            href="/home"
            className="block w-full rounded-2xl py-3.5 text-sm font-extrabold text-white"
            style={{ backgroundColor: THEME.brand.maroon }}
          >
            Back to Home
          </Link>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell
      title={order ? `Handover #${order.orderNumber}` : "Confirm Delivery"}
      subtitle="Verify with customer OTP or proof photo"
      showBottomNav={false}
    >
      <div className="space-y-4">
        <div
          className="space-y-3 rounded-3xl border p-4"
          style={{
            backgroundColor: THEME.brand.surface,
            borderColor: THEME.brand.border,
          }}
        >
          <div className="flex items-center gap-2 text-sm font-black">
            <KeyRound className="h-4 w-4" style={{ color: THEME.brand.maroon }} />
            Option 1: Customer 4-Digit OTP
          </div>
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={otp}
            onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
            placeholder="Ask customer for 4-digit code"
            className="w-full rounded-2xl border px-4 py-3 text-center text-2xl font-black tracking-[0.45em] outline-none"
            style={{ borderColor: THEME.brand.border }}
          />
        </div>

        <div
          className="space-y-3 rounded-3xl border p-4"
          style={{
            backgroundColor: THEME.brand.surface,
            borderColor: THEME.brand.border,
          }}
        >
          <div className="flex items-center gap-2 text-sm font-black">
            <Camera className="h-4 w-4" style={{ color: THEME.brand.saffron }} />
            Option 2: Proof-of-Delivery Photo
          </div>
          <label
            className="flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed p-5 text-center text-xs font-bold"
            style={{
              borderColor: THEME.brand.border,
              backgroundColor: THEME.brand.cream,
              color: THEME.text.secondary,
            }}
          >
            {photoDataUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={photoDataUrl}
                alt="Proof of delivery"
                className="max-h-44 rounded-xl object-cover"
              />
            ) : (
              <>
                <Camera className="mb-1.5 h-7 w-7 opacity-60" />
                Tap to capture or upload drop-off photo
              </>
            )}
            <input
              type="file"
              accept="image/*"
              capture="environment"
              onChange={handlePhotoChange}
              className="hidden"
            />
          </label>
        </div>

        {error ? (
          <div className="rounded-xl bg-red-100 px-3 py-2 text-xs font-bold text-red-700">
            {error}
          </div>
        ) : null}

        <button
          type="button"
          disabled={busy || (otp.length !== 4 && !photoDataUrl)}
          onClick={() => void handleDeliver()}
          className="w-full rounded-2xl py-4 text-sm font-extrabold text-white shadow-lg transition active:scale-[0.98] disabled:opacity-40"
          style={{ backgroundColor: THEME.semantic.online }}
        >
          {busy ? "Settling payout…" : "Complete Delivery & Settle Earnings"}
        </button>
      </div>
    </AppShell>
  );
}
