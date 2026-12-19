"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, LogOut, ShieldCheck, Wallet, Wifi, WifiOff, X } from "lucide-react";
import { useRiderSession } from "@/hooks/useRiderSession";
import { THEME } from "@/theme/tokens";
import { IncomingOfferModal } from "./IncomingOfferModal";

export function AppShell({
  title,
  subtitle,
  children,
  showBottomNav = true,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  showBottomNav?: boolean;
}) {
  const pathname = usePathname();
  const { socketConnected, lastError, clearError, signOut } = useRiderSession();

  const navItems = [
    { href: "/home", label: "Home", icon: Home },
    { href: "/earnings", label: "Earnings", icon: Wallet },
    { href: "/admin", label: "Dispatch", icon: ShieldCheck },
  ];

  return (
    <div
      className="mx-auto flex min-h-screen w-full max-w-md flex-col shadow-xl"
      style={{ backgroundColor: THEME.brand.cream }}
    >
      <header
        className="pt-safe sticky top-0 z-30 flex items-center justify-between px-4 pb-3.5"
        style={{
          backgroundColor: THEME.brand.maroon,
          color: THEME.text.inverse,
        }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <h1 className="truncate text-lg font-black tracking-tight">{title}</h1>
            <span
              className="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold"
              style={{
                backgroundColor: socketConnected
                  ? "rgba(21,128,61,0.35)"
                  : "rgba(255,255,255,0.14)",
                color: socketConnected ? "#BBF7D0" : THEME.brand.gold,
              }}
            >
              {socketConnected ? (
                <Wifi className="h-2.5 w-2.5" />
              ) : (
                <WifiOff className="h-2.5 w-2.5" />
              )}
              {socketConnected ? "LIVE" : "SYNC"}
            </span>
          </div>
          {subtitle ? (
            <p className="truncate text-[11px] opacity-80">{subtitle}</p>
          ) : null}
        </div>

        <button
          type="button"
          onClick={signOut}
          aria-label="Sign out"
          className="rounded-xl p-2 transition hover:bg-white/10"
        >
          <LogOut className="h-4 w-4" style={{ color: THEME.brand.gold }} />
        </button>
      </header>

      {lastError ? (
        <div
          className="mx-3 mt-3 flex items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold"
          style={{
            backgroundColor: THEME.semantic.dangerBg,
            borderColor: "#FCA5A5",
            color: THEME.semantic.danger,
          }}
        >
          <span>{lastError}</span>
          <button type="button" onClick={clearError} aria-label="Dismiss error">
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <main className="flex-1 px-4 py-4 pb-24">{children}</main>

      {showBottomNav ? (
        <nav
          className="pb-safe fixed bottom-0 left-1/2 z-30 flex w-full max-w-md -translate-x-1/2 items-center justify-around border-t px-2 pt-2"
          style={{
            backgroundColor: THEME.brand.surface,
            borderColor: THEME.brand.border,
          }}
        >
          {navItems.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className="flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[11px] font-bold transition"
                style={{
                  color: active ? THEME.brand.maroon : THEME.text.muted,
                }}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            );
          })}
        </nav>
      ) : null}

      <IncomingOfferModal />
    </div>
  );
}
