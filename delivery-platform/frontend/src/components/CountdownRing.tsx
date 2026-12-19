"use client";

import React, { useEffect, useState } from "react";
import { Snowflake, Timer } from "lucide-react";
import { THEME } from "@/theme/tokens";

export function OfferCountdownRing({
  expiresAt,
  totalSeconds = 30,
}: {
  expiresAt: string;
  totalSeconds?: number;
}) {
  const [remaining, setRemaining] = useState(() =>
    Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000))
  );

  useEffect(() => {
    const id = setInterval(() => {
      setRemaining(
        Math.max(0, Math.ceil((new Date(expiresAt).getTime() - Date.now()) / 1000))
      );
    }, 250);
    return () => clearInterval(id);
  }, [expiresAt]);

  const radius = 26;
  const circumference = 2 * Math.PI * radius;
  const fraction = Math.max(0, Math.min(1, remaining / Math.max(1, totalSeconds)));
  const offset = circumference * (1 - fraction);
  const strokeColor =
    remaining <= 8 ? THEME.semantic.danger : THEME.brand.saffron;

  return (
    <div className="relative flex h-16 w-16 items-center justify-center">
      <svg className="h-16 w-16 -rotate-90" viewBox="0 0 64 64">
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={THEME.brand.border}
          strokeWidth="5"
        />
        <circle
          cx="32"
          cy="32"
          r={radius}
          fill="none"
          stroke={strokeColor}
          strokeWidth="5"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: "stroke-dashoffset 0.25s linear" }}
        />
      </svg>
      <span
        className="absolute text-base font-black tabular-nums"
        style={{ color: remaining <= 8 ? THEME.semantic.danger : THEME.text.primary }}
      >
        {remaining}s
      </span>
    </div>
  );
}

export function MeltCountdownBanner({
  pickedUpAt,
  meltLimitMinutes,
}: {
  pickedUpAt: string | null;
  meltLimitMinutes: number | null;
}) {
  const [secondsLeft, setSecondsLeft] = useState<number>(0);

  useEffect(() => {
    if (!pickedUpAt || !meltLimitMinutes) return;
    const deadlineMs =
      new Date(pickedUpAt).getTime() + meltLimitMinutes * 60_000;
    const tick = () => {
      setSecondsLeft(Math.round((deadlineMs - Date.now()) / 1000));
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [pickedUpAt, meltLimitMinutes]);

  if (!pickedUpAt || !meltLimitMinutes) return null;

  const isOver = secondsLeft <= 0;
  const abs = Math.abs(secondsLeft);
  const mm = String(Math.floor(abs / 60)).padStart(2, "0");
  const ss = String(abs % 60).padStart(2, "0");
  const urgent = secondsLeft <= 300; // <= 5 min left

  return (
    <div
      className="flex items-center justify-between rounded-2xl border px-3.5 py-2.5"
      style={{
        backgroundColor: isOver
          ? THEME.semantic.dangerBg
          : urgent
          ? THEME.semantic.warningBg
          : THEME.coldChain.coldBg,
        borderColor: isOver
          ? THEME.semantic.danger
          : urgent
          ? THEME.semantic.warning
          : THEME.coldChain.coldBorder,
      }}
    >
      <div className="flex items-center gap-2">
        <Snowflake
          className="h-4 w-4 shrink-0"
          style={{
            color: isOver
              ? THEME.semantic.danger
              : urgent
              ? THEME.semantic.warning
              : THEME.coldChain.cold,
          }}
        />
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wide">
            {isOver ? "Melt Limit Exceeded" : "Cold-Chain Melt Countdown"}
          </div>
          <div className="text-[11px] opacity-80">
            Deliver ice cream / falooda within {meltLimitMinutes} min of pickup
          </div>
        </div>
      </div>
      <div
        className="text-lg font-black tabular-nums"
        style={{
          color: isOver
            ? THEME.semantic.danger
            : urgent
            ? THEME.semantic.warning
            : THEME.coldChain.cold,
        }}
      >
        {isOver ? `-${mm}:${ss}` : `${mm}:${ss}`}
      </div>
    </div>
  );
}

export function WaitingTimer({ sinceIso }: { sinceIso: string | null }) {
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!sinceIso) return;
    const start = new Date(sinceIso).getTime();
    const tick = () => setElapsedSec(Math.max(0, Math.floor((Date.now() - start) / 1000)));
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [sinceIso]);

  const mm = String(Math.floor(elapsedSec / 60)).padStart(2, "0");
  const ss = String(elapsedSec % 60).padStart(2, "0");
  const paidWaitActive = elapsedSec > 300; // > 5 min grace period earns wait fee

  return (
    <div
      className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-semibold"
      style={{
        backgroundColor: paidWaitActive
          ? THEME.semantic.onlineBg
          : THEME.brand.creamAlt,
        borderColor: paidWaitActive
          ? THEME.semantic.online
          : THEME.brand.border,
        color: paidWaitActive ? THEME.semantic.online : THEME.text.primary,
      }}
    >
      <span className="inline-flex items-center gap-1.5">
        <Timer className="h-4 w-4" />
        Waiting at branch {paidWaitActive ? "(paid wait active)" : "(5m free grace)"}
      </span>
      <span className="font-mono text-sm font-black tabular-nums">
        {mm}:{ss}
      </span>
    </div>
  );
}
