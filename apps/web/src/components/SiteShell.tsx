"use client";

import React from "react";
import { usePathname } from "next/navigation";
import { CartProvider } from "@/context/CartContext";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { CartDrawer } from "@/components/CartDrawer";
import { IndianHeritageBackdrop } from "@/components/IndianHeritageBackdrop";
import { KwalityChatbot } from "@/components/KwalityChatbot";

export function SiteShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const isAdmin = pathname.startsWith("/admin");

  if (isAdmin) {
    return <>{children}</>;
  }

  return (
    <CartProvider>
      <div className="relative min-h-screen flex flex-col">
        <IndianHeritageBackdrop />
        <Navbar />
        <main className="flex-1 relative z-10">{children}</main>
        <div className="relative z-10">
          <Footer />
        </div>
        <CartDrawer />
        <KwalityChatbot />
      </div>
    </CartProvider>
  );
}
