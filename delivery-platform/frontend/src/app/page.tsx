"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useRiderSession } from "@/hooks/useRiderSession";
import { THEME } from "@/theme/tokens";

export default function RootPage() {
  const { token, booted } = useRiderSession();
  const router = useRouter();

  useEffect(() => {
    if (!booted) return;
    router.replace(token ? "/home" : "/login");
  }, [booted, token, router]);

  return (
    <div
      className="flex min-h-screen items-center justify-center"
      style={{ backgroundColor: THEME.brand.maroon, color: THEME.text.inverse }}
    >
      <div className="text-center">
        <div className="text-2xl font-black tracking-tight">Kwality Rider</div>
        <div className="mt-1 text-xs opacity-75">Loading Bakersfield dispatch…</div>
      </div>
    </div>
  );
}
