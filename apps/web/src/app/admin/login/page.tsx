"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Eye,
  EyeOff,
  Lock,
  ShieldCheck,
} from "lucide-react";
import { KwalityLogo } from "@/components/KwalityLogo";

function safeAdminRedirect(nextParam: string | null): string {
  if (
    nextParam &&
    nextParam.startsWith("/admin") &&
    !nextParam.startsWith("//") &&
    !nextParam.startsWith("/admin/login")
  ) {
    return nextParam;
  }
  return "/admin";
}

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const nextPath = safeAdminRedirect(searchParams.get("next"));

  const [checking, setChecking] = useState(true);
  const [configured, setConfigured] = useState(true);
  const [requiresId, setRequiresId] = useState(false);

  const [adminId, setAdminId] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/auth/session", { cache: "no-store" })
      .then((r) => r.json())
      .then((data) => {
        if (data.authenticated) {
          router.replace(nextPath);
          return;
        }
        setConfigured(Boolean(data.configured));
        setRequiresId(Boolean(data.requiresId ?? data.requiresEmail));
      })
      .catch(() => {})
      .finally(() => setChecking(false));
  }, [nextPath, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!configured || submitting) return;
    setError(null);
    setSubmitting(true);
    try {
      const res = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(requiresId ? { adminId } : {}),
          password,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error || "Sign in failed. Please check your password.");
        return;
      }
      router.replace(nextPath);
      router.refresh();
    } catch {
      setError("Network error while verifying admin credentials.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#240508] text-[#FAF6F0] flex flex-col items-center justify-center px-4 py-12 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(circle at 50% 20%, rgba(168,24,32,0.34) 0%, rgba(36,5,8,0.96) 68%)",
        }}
      />

      <div className="relative z-10 w-full max-w-md space-y-6">
        <div className="flex flex-col items-center text-center gap-3">
          <KwalityLogo variant="dark" size="md" />
          <div className="inline-flex items-center gap-1.5 rounded-full border border-[#EAD196]/35 bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-[0.2em] text-[#EAD196]">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>Protected Management Portal</span>
          </div>
        </div>

        <div className="rounded-3xl bg-[#FDFBF7] text-[#241918] border border-[#E7DAC8] shadow-2xl p-6 sm:p-8 space-y-5">
          <div className="text-center space-y-1">
            <h1 className="font-serif text-2xl sm:text-3xl font-bold text-[#241918]">
              Admin Sign In
            </h1>
            <p className="text-xs text-[#6C5B57]">
              Authorized Kwality Bakersfield management access only.
            </p>
          </div>

          {checking ? (
            <div className="py-8 text-center text-xs font-semibold text-[#6C5B57]">
              Verifying security status...
            </div>
          ) : !configured ? (
            <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 space-y-2">
              <div className="font-bold flex items-center gap-1.5 text-amber-900">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>Admin Password Not Configured</span>
              </div>
              <p className="leading-relaxed">
                This portal stays locked by default until{" "}
                <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">
                  ADMIN_PASSWORD
                </code>{" "}
                (and recommended{" "}
                <code className="font-mono bg-amber-100 px-1 py-0.5 rounded">
                  ADMIN_SESSION_SECRET
                </code>
                ) are configured in your server / Vercel environment variables.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {requiresId && (
                <div>
                  <label
                    htmlFor="admin-id"
                    className="block text-xs font-bold uppercase tracking-wider text-[#241918] mb-1.5"
                  >
                    Admin ID
                  </label>
                  <input
                    id="admin-id"
                    type="text"
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={adminId}
                    onChange={(e) => setAdminId(e.target.value)}
                    placeholder="Enter admin ID"
                    className="w-full rounded-xl border border-[#E7DAC8] bg-white px-4 py-2.5 text-sm text-[#241918] focus:outline-none focus:border-[#A81820]"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-bold uppercase tracking-wider text-[#241918] mb-1.5"
                >
                  Admin Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#6C5B57] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="admin-password"
                    type={showPassword ? "text" : "password"}
                    required
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Enter admin password"
                    className="w-full rounded-xl border border-[#E7DAC8] bg-white pl-10 pr-10 py-2.5 text-sm text-[#241918] focus:outline-none focus:border-[#A81820]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Hide password" : "Show password"}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[#6C5B57] hover:text-[#241918] cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-semibold text-[#A81820]"
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || !password}
                className="w-full rounded-full bg-[#A81820] hover:bg-[#881219] active:scale-[0.98] disabled:opacity-50 text-white py-3 text-sm font-bold shadow-md transition-all cursor-pointer"
              >
                {submitting ? "Verifying..." : "Unlock Admin Dashboard"}
              </button>
            </form>
          )}
        </div>

        <div className="text-center">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#EAD196]/90 hover:text-white transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Kwality Website</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#240508] text-[#FAF6F0] flex items-center justify-center text-sm">
          Loading Admin Portal...
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
