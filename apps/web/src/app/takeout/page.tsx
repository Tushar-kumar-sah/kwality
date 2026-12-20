import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { ShoppingBag, Clock, MapPin, Phone, ArrowRight, CheckCircle2 } from "lucide-react";
import { INITIAL_DB, KWALITY_SITE_URL, SERVICE_TIMING } from "@kwality/shared";
import { DishCard } from "@/components/DishCard";
import { ScrollReveal } from "@/components/ScrollReveal";

export const metadata: Metadata = {
  title: "Takeout & Pickup (20–25 Min) | Kwality Bakersfield",
  description:
    "Order Indian food and artisanal ice cream ahead for fast pickup in 20–25 minutes with $0 fees at our California Ave or Panama Ln branches in Bakersfield.",
  alternates: { canonical: `${KWALITY_SITE_URL}/takeout` },
};

export default function TakeoutPage() {
  const popularPickup = INITIAL_DB.menuItems.filter((m) => m.popular).slice(0, 4);

  return (
    <div>
      {/* Full-Width Takeout Hero */}
      <section className="relative overflow-hidden bg-[#240508] text-white min-h-[340px] sm:min-h-[400px] flex items-center">
        <div className="absolute inset-0">
          <img
            src="/images/hero-feast.jpg"
            alt="Kwality Fresh Takeout & Pickup"
            className="w-full h-full object-cover object-right"
          />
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
              <ShoppingBag className="w-3.5 h-3.5" /> Skip The Wait
            </span>
            <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-bold tracking-tight">
              Order Ahead &amp; Pick Up Easy
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#F5EDE2]/90 leading-relaxed">
              Freshly prepared Indian curries, biryanis, chaats, and packed
              pints of Kwality ice cream ready at the counter when you arrive.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/order?type=PICKUP"
                className="inline-flex items-center gap-2 rounded-full bg-[#B5121B] hover:bg-[#960E16] text-white px-6 py-3 text-sm font-semibold shadow-lg transition"
              >
                <span>Start Pickup Order</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/menu"
                className="inline-flex items-center justify-center rounded-full border border-[#EAD196]/65 bg-black/25 hover:bg-white/10 text-white px-6 py-3 text-sm font-semibold transition"
              >
                Browse Menu
              </Link>
            </div>
          </div>
        </div>
      </section>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-14">
        {/* 3 Pickup Steps */}
        <ScrollReveal>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                step: "01",
                title: "Choose Your Branch",
                desc: "Select California Avenue or Panama Lane and customize spice levels.",
              },
              {
                step: "02",
                title: "Pick Your Time",
                desc: "Order ASAP (ready in 20–25 mins) or schedule a convenient evening pickup.",
              },
              {
                step: "03",
                title: "Zero Delivery Fees",
                desc: "Pay securely online with Stripe and walk straight to our pickup counter.",
              },
            ].map((s) => (
              <div
                key={s.step}
                className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs"
              >
                <span className="text-xs font-bold text-[#A81820]">
                  STEP {s.step}
                </span>
                <h3 className="mt-1 text-lg font-bold text-[#241918]">
                  {s.title}
                </h3>
                <p className="mt-1.5 text-xs text-[#6C5B57] leading-relaxed">
                  {s.desc}
                </p>
              </div>
            ))}
          </div>
        </ScrollReveal>

        {/* Branch Pickup Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {INITIAL_DB.branches.map((branch, idx) => (
            <ScrollReveal key={branch.id} delayMs={idx * 100}>
              <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs flex flex-col justify-between space-y-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h2 className="font-serif text-xl font-bold text-[#241918]">
                      {branch.name}
                    </h2>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" /> 20–25 min prep
                    </span>
                  </div>
                  <p className="flex items-center gap-2 text-xs text-[#6C5B57]">
                    <MapPin className="w-3.5 h-3.5 text-[#A81820]" />
                    {branch.address}, {branch.cityStateZip}
                  </p>
                  <p className="flex items-center gap-2 text-xs text-[#6C5B57]">
                    <Phone className="w-3.5 h-3.5 text-[#A81820]" />
                    {branch.phone}
                  </p>
                  <p className="flex items-center gap-2 text-xs text-[#6C5B57]">
                    <Clock className="w-3.5 h-3.5 text-[#A81820]" />
                    {branch.hours}
                  </p>
                </div>
                <Link
                  href={`/order?branch=${branch.id}&type=PICKUP`}
                  className="inline-flex items-center justify-center gap-2 rounded-full bg-[#A81820] hover:bg-[#881219] text-white py-2.5 text-xs font-semibold transition"
                >
                  <span>Order Pickup From {branch.shortName}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </Link>
              </div>
            </ScrollReveal>
          ))}
        </div>

        {/* Popular Takeout Favorites */}
        <div>
          <h2 className="font-serif text-2xl sm:text-3xl font-bold text-[#241918] mb-6">
            Popular Takeout Favorites
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {popularPickup.map((dish, idx) => (
              <ScrollReveal key={dish.id} delayMs={idx * 80}>
                <DishCard item={dish} />
              </ScrollReveal>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
