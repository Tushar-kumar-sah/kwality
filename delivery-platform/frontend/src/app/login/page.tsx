"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { KeyRound, Phone, ShieldCheck } from "lucide-react";
import { useRiderSession } from "@/hooks/useRiderSession";
import { apiFetch } from "@/lib/api";
import { THEME } from "@/theme/tokens";

/**
 * Screen 1: Rider Login — Phone (+1) + OTP (dev mock OTP "123456").
 * No rider sign-up / KYC / bank details (pre-created by admin/seed).
 */
export default function LoginPage() {
  const router = useRouter();
  const { setSessionToken } = useRiderSession();

  const [phone, setPhone] = useState("+1 661-555-0101");
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<"phone" | "otp">("phone");
  const [devHint, setDevHint] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSendOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{
        ok: boolean;
        phone: string;
        devOtpHint?: string;
      }>("/auth/otp/send", {
        method: "POST",
        token: null,
        body: JSON.stringify({ phone }),
      });
      setPhone(res.phone);
      setDevHint(res.devOtpHint ?? null);
      if (res.devOtpHint) setOtp(res.devOtpHint);
      setStep("otp");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send OTP");
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const res = await apiFetch<{ ok: boolean; token: string }>(
        "/auth/otp/verify",
        {
          method: "POST",
          token: null,
          body: JSON.stringify({ phone, otp }),
        }
      );
      await setSessionToken(res.token);
      router.replace("/home");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Invalid OTP");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="mx-auto flex min-h-screen w-full max-w-md flex-col justify-between px-6 py-10"
      style={{ backgroundColor: THEME.brand.maroon, color: THEME.text.inverse }}
    >
      <div className="pt-safe text-center">
        <div
          className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border-2 text-4xl font-black shadow-lg"
          style={{
            backgroundColor: THEME.brand.maroonDeep,
            borderColor: THEME.brand.gold,
            color: THEME.brand.cream,
          }}
        >
          K
        </div>
        <h1 className="mt-4 text-3xl font-black tracking-tight">Kwality Rider</h1>
        <p className="mt-1 text-sm opacity-80">
          Indian Cuisine &amp; Ice Cream • Bakersfield, CA
        </p>
        <p
          className="mt-2 inline-block rounded-full px-3 py-1 text-[11px] font-bold"
          style={{
            backgroundColor: "rgba(224,159,62,0.18)",
            color: THEME.brand.gold,
          }}
        >
          California Ave &amp; Panama Ln Branches
        </p>
      </div>

      <div
        className="rounded-3xl p-6 shadow-2xl"
        style={{ backgroundColor: THEME.brand.surface, color: THEME.text.primary }}
      >
        <h2 className="text-xl font-black">
          {step === "phone" ? "Partner Sign In" : "Enter Verification Code"}
        </h2>
        <p className="mt-1 text-xs" style={{ color: THEME.text.secondary }}>
          {step === "phone"
            ? "Use your pre-registered Bakersfield rider phone number."
            : `We sent a 6-digit OTP to ${phone}.`}
        </p>

        {error ? (
          <div
            className="mt-4 rounded-xl px-3 py-2 text-xs font-bold"
            style={{
              backgroundColor: THEME.semantic.dangerBg,
              color: THEME.semantic.danger,
            }}
          >
            {error}
          </div>
        ) : null}

        {step === "phone" ? (
          <form onSubmit={handleSendOtp} className="mt-5 space-y-4">
            <label className="block">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--kw-muted)]">
                Phone Number (+1)
              </span>
              <div
                className="mt-1.5 flex items-center gap-2 rounded-2xl border px-3.5 py-3"
                style={{ borderColor: THEME.brand.border }}
              >
                <Phone className="h-4 w-4 text-[var(--kw-muted)]" />
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+1 661-555-0101"
                  className="w-full bg-transparent text-sm font-bold outline-none"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-md transition active:scale-[0.98] disabled:opacity-50"
              style={{ backgroundColor: THEME.brand.saffron }}
            >
              {busy ? "Sending OTP…" : "Send OTP"}
            </button>

            <div
              className="rounded-xl p-3 text-[11px]"
              style={{
                backgroundColor: THEME.brand.cream,
                color: THEME.text.secondary,
              }}
            >
              <strong>Seeded riders (dev OTP: 123456):</strong>
              <br />
              Cal Ave: +16615550101 (Arjun) • Panama Ln: +16615550106 (Gurpreet)
            </div>
          </form>
        ) : (
          <form onSubmit={handleVerifyOtp} className="mt-5 space-y-4">
            {devHint ? (
              <div
                className="rounded-xl px-3 py-2 text-xs font-bold"
                style={{
                  backgroundColor: THEME.semantic.warningBg,
                  color: THEME.semantic.warning,
                }}
              >
                Dev Mock OTP: {devHint}
              </div>
            ) : null}

            <label className="block">
              <span className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--kw-muted)]">
                6-Digit OTP
              </span>
              <div
                className="mt-1.5 flex items-center gap-2 rounded-2xl border px-3.5 py-3"
                style={{ borderColor: THEME.brand.border }}
              >
                <KeyRound className="h-4 w-4 text-[var(--kw-muted)]" />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  required
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, ""))}
                  placeholder="123456"
                  className="w-full bg-transparent text-lg font-black tracking-[0.35em] outline-none"
                />
              </div>
            </label>

            <button
              type="submit"
              disabled={busy || otp.length !== 6}
              className="w-full rounded-2xl py-3.5 text-sm font-extrabold text-white shadow-md transition active:scale-[0.98] disabled:opacity-50"
              style={{ backgroundColor: THEME.brand.saffron }}
            >
              {busy ? "Verifying…" : "Verify & Enter Rider App"}
            </button>

            <button
              type="button"
              onClick={() => setStep("phone")}
              className="w-full py-1 text-xs font-bold text-[var(--kw-muted)]"
            >
              ← Change phone number
            </button>
          </form>
        )}
      </div>

      <div className="pb-safe text-center text-xs opacity-80">
        <Link
          href="/admin"
          className="inline-flex items-center gap-1.5 font-bold underline-offset-4 hover:underline"
          style={{ color: THEME.brand.gold }}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          Owner / Dispatch Debug Console
        </Link>
      </div>
    </div>
  );
}
