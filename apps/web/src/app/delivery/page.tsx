import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Truck, MapPin, Clock, ArrowRight, Search } from "lucide-react";
import { INITIAL_DB, KWALITY_SITE_URL, SERVICE_TIMING } from "@kwality/shared";
import { HeroVideo } from "@/components/HeroVideo";
import { ScrollReveal } from "@/components/ScrollReveal";

export const metadata: Metadata = {
  title: "Local Delivery (30–40 Min) | Kwality Indian Cuisine Bakersfield",
  description:
    "Direct local delivery of Indian curries, biryanis, dosas, and chilled kulfi & ice cream within 8 miles of our California Ave and Panama Ln branches.",
  alternates: { canonical: `${KWALITY_SITE_URL}/delivery` },
};

export default function DeliveryPage() {
  return (
    <div>
      {/* Full-Width Delivery Video Hero */}
      <section className="relative overflow-hidden bg-[#240508] text-white min-h-[360px] sm:min-h-[420px] flex items-center">
        <div className="absolute inset-0">
          <HeroVideo />
          <div
            className="pointer-events-none absolute inset-0 hidden md:block"
            style={{
              background:
                "linear-gradient(90deg, rgba(36, 5, 8, 0.90) 0%, rgba(56, 8, 13, 0.72) 34%, rgba(56, 8, 13, 0.28) 52%, rgba(56, 8, 13, 0) 68%)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-0 md:hidden"
            style={{
              background:
                "linear-gradient(180deg, rgba(36, 5, 8, 0.88) 0%, rgba(56, 8, 13, 0.68) 65%, rgba(56, 8, 13, 0.30) 100%)",
            }}
          />
        </div>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="max-w-lg">
            <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] text-[#C9A24D] font-semibold">
              <Truck className="w-3.5 h-3.5" /> Bakersfield Local Delivery
            </span>
            <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-bold tracking-tight">
              Hot Curries &amp; Cold Ice Cream To Your Door
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#F5EDE2]/90 leading-relaxed">
              Insulated packaging keeps tandoori &amp; curries piping hot while
              kulfi and ice creams stay chilled from our kitchen straight to your
              home.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/order?type=DELIVERY"
                className="inline-flex items-center gap-2 rounded-full bg-[#B5121B] hover:bg-[#960E16] text-white px-6 py-3 text-sm font-semibold shadow-lg transition"
              >
                <span>Order Delivery Now</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/order#track"
                className="inline-flex items-center gap-1.5 rounded-full border border-[#EAD196]/65 bg-black/25 hover:bg-white/10 text-white px-6 py-3 text-sm font-semibold transition"
              >
                <Search className="w-4 h-4" />
                <span>Track Existing Order</span>
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
        {/* Delivery Zones */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {INITIAL_DB.branches.map((branch, idx) => (
            <ScrollReveal key={branch.id} delayMs={idx * 100}>
              <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs space-y-4">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <h2 className="font-serif text-xl font-bold text-[#241918]">
                      {branch.name}
                    </h2>
                    <p className="text-xs text-[#6C5B57] flex items-center gap-1 mt-1">
                      <MapPin className="w-3.5 h-3.5 text-[#A81820]" />
                      {branch.address}, {branch.cityStateZip}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#FAF6F0] border border-[#E7DAC8] px-3 py-1 text-xs font-bold text-[#A81820]">
                    ${branch.deliveryFee.toFixed(2)} fee
                  </span>
                </div>

                <div className="text-xs text-[#6C5B57] space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Truck className="w-3.5 h-3.5 text-[#A81820]" />
                    <span>
                      Delivers within{" "}
                      <strong>{branch.deliveryRadiusMiles} miles</strong> in
                      Bakersfield
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-3.5 h-3.5 text-[#A81820]" />
                    <span>Estimated arrival: {SERVICE_TIMING.DELIVERY.rangeLabel}</span>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F5EDE2] flex flex-wrap items-center justify-between gap-3">
                  <Link
                    href={`/order?branch=${branch.id}&type=DELIVERY`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#A81820] hover:bg-[#881219] text-white px-5 py-2 text-xs font-semibold transition"
                  >
                    <span>Order Direct</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </Link>
                  <Link
                    href={`/order?branch=${branch.id}&type=PICKUP`}
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DAC8] text-[#241918] hover:border-[#A81820] px-4 py-2 text-xs font-semibold transition"
                  >
                    <span>Pickup ({SERVICE_TIMING.PICKUP.rangeLabel}, $0 fee)</span>
                  </Link>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>
    </div>
  );
}
