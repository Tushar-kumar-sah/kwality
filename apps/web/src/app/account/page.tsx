import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { User, Search, Utensils, ShieldCheck } from "lucide-react";
import { KWALITY_SITE_URL } from "@kwality/shared";

export const metadata: Metadata = {
  title: "Guest Account & Order Lookup | Kwality Indian Cuisine & Ice Cream",
  description:
    "Manage your guest experience or securely check the status of your Kwality Bakersfield pickup or delivery order.",
  alternates: { canonical: `${KWALITY_SITE_URL}/account` },
  robots: { index: false, follow: false },
};

export default function AccountPage() {
  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
      <div className="rounded-3xl bg-white border border-[#E7DAC8] p-8 sm:p-10 shadow-sm text-center space-y-6">
        <div className="w-14 h-14 rounded-2xl bg-[#FAF6F0] border border-[#E7DAC8] flex items-center justify-center mx-auto">
          <User className="w-7 h-7 text-[#A81820]" aria-hidden="true" />
        </div>

        <div className="space-y-2 max-w-lg mx-auto">
          <h1 className="font-serif text-3xl sm:text-4xl font-bold text-[#241918]">
            Guest Ordering &amp; Account
          </h1>
          <p className="text-sm text-[#6C5B57] leading-relaxed">
            No account is required to order online. To protect guest privacy,
            order history and tracking details are never shown on this page
            without verification.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-left pt-2">
          <Link
            href="/order#track"
            className="rounded-2xl bg-[#FAF6F0] hover:bg-[#F5EDE2] border border-[#E7DAC8] p-5 transition flex flex-col gap-2"
          >
            <Search className="w-5 h-5 text-[#A81820]" aria-hidden="true" />
            <h2 className="font-serif text-lg font-bold text-[#241918]">
              Track an Order
            </h2>
            <p className="text-xs text-[#6C5B57] leading-relaxed">
              Enter your order number and checkout phone number, or open the
              signed confirmation link from your receipt.
            </p>
          </Link>

          <Link
            href="/menu"
            className="rounded-2xl bg-[#FAF6F0] hover:bg-[#F5EDE2] border border-[#E7DAC8] p-5 transition flex flex-col gap-2"
          >
            <Utensils className="w-5 h-5 text-[#A81820]" aria-hidden="true" />
            <h2 className="font-serif text-lg font-bold text-[#241918]">
              Browse Menu &amp; Cart
            </h2>
            <p className="text-xs text-[#6C5B57] leading-relaxed">
              Your cart items, selected branch, and saved favorites stay stored
              privately inside your own browser.
            </p>
          </Link>
        </div>

        <div className="rounded-2xl border border-[#E7DAC8] bg-[#FDFBF7] px-5 py-4 text-xs text-[#6C5B57] flex items-center justify-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
          <span>
            Saved customer sign-in with verified one-time passcodes is planned
            for a future release. In the meantime, guest checkout works seamlessly
            via Stripe.
          </span>
        </div>
      </div>
    </div>
  );
}
