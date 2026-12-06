"use client";

import React, { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ShoppingCart,
  Search,
  User,
  Menu,
  X,
} from "lucide-react";
import { KwalityLogo } from "./KwalityLogo";
import { useCart } from "@/context/CartContext";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/menu", label: "Menu" },
  { href: "/locations", label: "Locations" },
  { href: "/catering", label: "Catering" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

export function Navbar() {
  const pathname = usePathname();
  const { itemCount, setDrawerOpen } = useCart();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <header className="sticky top-0 z-40 border-b border-[#E7DAC8] bg-[#FDFBF7]/95 backdrop-blur-md">

      {/* Main Nav matching reference mockup */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 sm:h-18 flex items-center justify-between gap-2 sm:gap-4">
        <Link href="/" className="shrink-0">
          <KwalityLogo variant="light" size="sm" />
        </Link>

        <nav className="hidden lg:flex items-center gap-6 text-sm font-medium">
          {NAV_LINKS.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`transition-colors whitespace-nowrap ${
                  active
                    ? "text-[#A81820] font-semibold border-b-2 border-[#A81820] pb-1"
                    : "text-[#241918] hover:text-[#A81820]"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Link
            href="/menu"
            aria-label="Search Menu"
            className="hidden sm:inline-flex p-2 rounded-full text-[#241918] hover:bg-[#F5EDE2] hover:text-[#A81820] transition"
          >
            <Search className="w-4 h-4" />
          </Link>

          <Link
            href="/account"
            aria-label="Customer Account"
            className="hidden sm:inline-flex p-2 rounded-full text-[#241918] hover:bg-[#F5EDE2] hover:text-[#A81820] transition"
          >
            <User className="w-4 h-4" />
          </Link>

          <button
            onClick={() => setDrawerOpen(true)}
            className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full bg-gradient-to-b from-[#C51C24] to-[#941118] hover:from-[#D1222A] hover:to-[#A81820] text-white px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold shadow-sm transition cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            <span>Order</span>
            <span className="hidden sm:inline">Online</span>
            {itemCount > 0 && (
              <span className="ml-0.5 inline-flex items-center justify-center rounded-full bg-[#D8B467] text-[#3D070D] text-[11px] font-bold w-5 h-5">
                {itemCount}
              </span>
            )}
          </button>

          <button
            onClick={() => setMobileOpen(!mobileOpen)}
            aria-label="Toggle Menu"
            className="lg:hidden p-2 rounded-lg text-[#241918] hover:bg-[#F5EDE2]"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Dropdown */}
      {mobileOpen && (
        <div className="lg:hidden border-t border-[#E7DAC8] bg-[#FDFBF7] px-4 py-4 space-y-2">
          {NAV_LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block py-2 px-3 rounded-lg text-sm font-medium text-[#241918] hover:bg-[#F5EDE2] hover:text-[#A81820]"
            >
              {link.label}
            </Link>
          ))}
          <Link
            href="/account"
            onClick={() => setMobileOpen(false)}
            className="block py-2 px-3 rounded-lg text-sm font-medium text-[#241918] hover:bg-[#F5EDE2]"
          >
            Login / Account
          </Link>
        </div>
      )}
    </header>
  );
}
