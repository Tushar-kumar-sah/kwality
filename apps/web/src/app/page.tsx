import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import {
  ArrowRight,
  MapPin,
  Phone,
  Clock,
  ExternalLink,
} from "lucide-react";
import { INITIAL_DB, KWALITY_SITE_URL } from "@kwality/shared";
import { HeroVideo } from "@/components/HeroVideo";
import { KitchenStoryVideo } from "@/components/KitchenStoryVideo";
import { ScrollReveal } from "@/components/ScrollReveal";
import { DeliveryRoadTransition } from "@/components/DeliveryRoadTransition";
import { KineticPlateShowcase } from "@/components/KineticPlateShowcase";
import { KineticReviewsSection } from "@/components/KineticReviewsSection";
import { SpecialtiesStage } from "@/components/SpecialtiesStage";

export const metadata: Metadata = {
  title: "Kwality Indian Cuisine & Ice Cream | Bakersfield, CA",
  description:
    "Authentic Indian cuisine, tandoori, biryani, dosas, chaats, kulfi, and artisanal ice creams in Bakersfield, CA. Order online from California Ave or Panama Ln.",
  alternates: { canonical: KWALITY_SITE_URL },
  openGraph: {
    title: "Kwality Indian Cuisine & Ice Cream | Bakersfield, CA",
    description:
      "Order authentic Indian food and artisanal ice cream online for pickup (20–25 min) or local delivery (30–40 min) in Bakersfield, CA.",
    url: KWALITY_SITE_URL,
    images: [{ url: "/images/og-thumbnail.jpg", width: 1200, height: 630 }],
  },
};

export default function HomePage() {
  const specials = INITIAL_DB.menuItems.filter((m) => m.special);
  const restaurantJsonLd = {
    "@context": "https://schema.org",
    "@type": "Restaurant",
    name: "Kwality Indian Cuisine & Ice Cream",
    url: KWALITY_SITE_URL,
    servesCuisine: ["Indian", "North Indian", "South Indian", "Desserts"],
    image: `${KWALITY_SITE_URL}/images/og-thumbnail.jpg`,
    priceRange: "$$",
    department: INITIAL_DB.branches.map((b) => ({
      "@type": "Restaurant",
      name: b.name,
      telephone: b.phone,
      address: {
        "@type": "PostalAddress",
        streetAddress: b.address,
        addressLocality: "Bakersfield",
        addressRegion: "CA",
      },
      openingHours: b.hours,
      hasMenu: `${KWALITY_SITE_URL}/menu`,
    })),
  };

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(restaurantJsonLd) }}
      />
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-[#240508] text-white min-h-[420px] sm:min-h-[480px] lg:min-h-[560px] flex items-center">
        <div className="absolute inset-0">
          <HeroVideo buttonPosition="top-5 right-5" />
          {/* Reddish-burgundy left fade, completely clear on right */}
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
                "linear-gradient(180deg, rgba(36, 5, 8, 0.88) 0%, rgba(56, 8, 13, 0.68) 60%, rgba(56, 8, 13, 0.30) 100%)",
            }}
          />
        </div>

        <div className="relative w-full max-w-7xl mx-auto px-4 sm:px-6 py-16 lg:py-24">
          <div className="max-w-lg">
            <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.5rem] font-bold leading-[1.06] tracking-tight">
              <span className="block text-white">Authentic</span>
              <span className="block text-white">Indian Cuisine</span>
              <span className="block text-[#EAD196]">&amp; Premium</span>
              <span className="block text-[#EAD196]">Ice Creams</span>
            </h1>

            <p className="mt-5 text-sm sm:text-base text-[#F5EDE2]/90 leading-relaxed max-w-xs">
              A perfect blend of rich Indian flavors and delightful desserts
              since 1990.
            </p>

            <div className="mt-7 flex flex-wrap items-center gap-3.5">
              <Link
                href="/order"
                className="inline-flex items-center gap-2 rounded-full bg-[#B5121B] hover:bg-[#960E16] text-white px-7 py-3 text-sm font-semibold shadow-lg transition"
              >
                <span>Order Online</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/menu"
                className="inline-flex items-center justify-center rounded-full border border-[#EAD196]/65 bg-black/25 hover:bg-white/10 text-white px-7 py-3 text-sm font-semibold backdrop-blur-xs transition"
              >
                View Menu
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* 2. ILLUSTRATED DELIVERY ROAD & CLICKABLE PILLAR BAR */}
      <DeliveryRoadTransition />

      {/* 2.5 ONLINE DELIVERY & LOCATIONS HIGHLIGHT (Above Our Specialties) */}
      <section className="relative overflow-hidden py-10 sm:py-14 border-b border-[#E7DAC8]/70 bg-gradient-to-b from-[#FAF6F0] to-[#F5EDE2]/55">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
          {/* Left Side: Transparent Kwality Delivery Rider & Locations Illustration */}
          <ScrollReveal
            direction="left"
            className="lg:col-span-6 flex items-center justify-center"
          >
            <Link
              href="/order"
              aria-label="Order online from Kwality Bakersfield"
              className="block w-full max-w-xl group"
            >
              <img
                src="/images/kwality-delivery-feature.png"
                alt="Kwality Indian Cuisine & Ice Cream — Bakersfield Delivery & Order Online"
                className="w-full h-auto object-contain drop-shadow-[0_18px_36px_rgba(36,25,24,0.14)] group-hover:scale-[1.02] transition-transform duration-500"
              />
            </Link>
          </ScrollReveal>

          {/* Right Side: Detailed Copy & Online Ordering Details */}
          <ScrollReveal
            direction="right"
            delayMs={90}
            className="lg:col-span-6 space-y-5 text-center lg:text-left"
          >
            <span className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.22em] font-semibold text-[#A81820]">
              Fast Local Delivery &amp; Easy Pickup
            </span>
            <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#241918] leading-tight">
              Fresh From Our Bakersfield Kitchens Straight to Your Door
            </h2>
            <p className="text-sm sm:text-base text-[#5C4B47] leading-relaxed">
              Craving sizzling tandoori classics, slow-simmered North Indian
              curries, crispy dosas, or hand-churned artisanal ice cream? Order
              online directly from Kwality and customize spice levels, fresh
              naan pairings, and family-size portions in seconds.
            </p>
            <p className="text-xs sm:text-sm text-[#6C5B57] leading-relaxed">
              Prepared fresh to order across both of our Bakersfield locations
              and packed with care—so savory dishes stay piping hot while kulfi
              and royal falooda arrive chilled and ready to enjoy.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1 text-left">
              <div className="rounded-xl bg-white/85 border border-[#E7DAC8] p-3.5 shadow-xs flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#A81820] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-[#241918]">
                    California Ave Branch
                  </p>
                  <p className="text-[11px] text-[#6C5B57]">
                    5625 California Ave Ste. 200 · (661) 447-4088
                  </p>
                </div>
              </div>
              <div className="rounded-xl bg-white/85 border border-[#E7DAC8] p-3.5 shadow-xs flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#A81820] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs font-bold text-[#241918]">
                    Panama Lane Branch
                  </p>
                  <p className="text-[11px] text-[#6C5B57]">
                    3541 Panama Ln #100 · (661) 501-1317
                  </p>
                </div>
              </div>
            </div>

            <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-3">
              <Link
                href="/order"
                className="inline-flex items-center gap-2 rounded-full bg-[#A81820] hover:bg-[#881219] text-white px-7 py-3 text-sm font-semibold shadow-md transition"
              >
                <span>Order Online Now</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/menu"
                className="inline-flex items-center justify-center rounded-full border border-[#A81820] text-[#A81820] hover:bg-[#A81820] hover:text-white px-6 py-3 text-sm font-semibold transition"
              >
                Browse Full Menu
              </Link>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* 3. OUR SPECIALTIES + CURVED DELIVERY BANNER */}
      <section className="relative overflow-hidden bg-transparent">
        {/* Subtle decorative architectural silhouette background */}
        <svg
          viewBox="0 0 1440 260"
          fill="none"
          aria-hidden="true"
          className="pointer-events-none absolute bottom-16 inset-x-0 w-full h-56 opacity-[0.06] text-[#8B6B4A]"
          preserveAspectRatio="none"
        >
          <path
            d="M0 260V170H45V125C45 100 68 84 85 84C102 84 125 100 125 125V170H165V110L185 88L205 110V170H260V260H0ZM1180 260V165H1225V115C1225 85 1260 65 1285 65C1310 65 1345 85 1345 115V165H1380V125L1405 98L1430 125V165H1440V260H1180Z"
            fill="currentColor"
          />
        </svg>

        <div className="relative max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-14">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto mb-9">
              <h2 className="font-serif text-3xl sm:text-4xl font-bold text-[#6B0F1A]">
                Our Specialties
              </h2>
              {/* Ornamental champagne-gold diamond divider */}
              <div className="mt-2.5 flex items-center justify-center gap-3">
                <span className="h-[1.5px] w-16 bg-gradient-to-r from-transparent to-[#C9A24D]" />
                <span className="w-2.5 h-2.5 rotate-45 bg-[#6B0F1A] ring-2 ring-[#C9A24D]/50" />
                <span className="h-[1.5px] w-16 bg-gradient-to-l from-transparent to-[#C9A24D]" />
              </div>
            </div>
          </ScrollReveal>

          <ScrollReveal delayMs={80}>
            <SpecialtiesStage />
          </ScrollReveal>
        </div>

        {/* Sweeping curved gold-rimmed Burgundy Delivery Partners Banner */}
        <div className="relative pt-6">
          <svg
            viewBox="0 0 1440 54"
            fill="none"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="w-full h-10 sm:h-12 block -mb-px"
          >
            <path
              d="M0 10C360 44 1080 44 1440 10V54H0V10Z"
              fill="#7E1019"
            />
            <path
              d="M0 10C360 44 1080 44 1440 10"
              stroke="#D8B467"
              strokeWidth="4"
            />
          </svg>

          <div className="relative bg-gradient-to-b from-[#7E1019] via-[#8F121D] to-[#5E0A12] text-white pb-10 pt-2 px-4 overflow-hidden">
            {/* Subtle architectural palace watermark */}
            <svg
              viewBox="0 0 1440 120"
              fill="none"
              aria-hidden="true"
              className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-24 opacity-10 text-black"
              preserveAspectRatio="none"
            >
              <path
                d="M0 120V60H40V35L60 15L80 35V60H120V45C120 25 145 10 165 10C185 10 210 25 210 45V60H270V120H0ZM1170 120V60H1230V45C1230 25 1255 10 1275 10C1295 10 1320 25 1320 45V60H1360V35L1380 15L1400 35V60H1440V120H1170Z"
                fill="currentColor"
              />
            </svg>

            <div className="relative max-w-4xl mx-auto text-center">
              <div className="flex items-center justify-center gap-4 mb-5">
                <span className="h-px w-16 bg-[#D8B467]/70" />
                <span className="font-serif text-lg sm:text-xl font-semibold text-[#FAF6F0]">
                  Order Direct &amp; Save
                </span>
                <span className="h-px w-16 bg-[#D8B467]/70" />
              </div>

              <p className="text-xs sm:text-sm text-[#F5EDE2]/85 mb-5 max-w-xl mx-auto">
                Skip third-party markups — order directly from our Bakersfield kitchens for faster pickup (20–25 min) or local delivery (30–40 min).
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4">
                <Link
                  href="/order?type=PICKUP"
                  className="inline-flex items-center gap-2 rounded-xl bg-[#C9A24D] hover:bg-[#d8b35e] text-[#3D070D] px-6 sm:px-8 py-3 text-sm sm:text-base font-bold shadow-lg transition"
                >
                  <span>Order Pickup ($0 Fee)</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
                <Link
                  href="/order?type=DELIVERY"
                  className="inline-flex items-center gap-2 rounded-xl bg-white hover:bg-[#FAF6F0] text-[#5E0D16] px-6 sm:px-8 py-3 text-sm sm:text-base font-bold shadow-lg transition"
                >
                  <span>Order Local Delivery ($3.99)</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. KINETIC SCROLLING PLATE SHOWCASE */}
      <KineticPlateShowcase />

      {/* 5. TODAY'S SPECIALS & PROMOTIONS WITH KINETIC MARQUEE */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <ScrollReveal>
          <div className="rounded-3xl bg-gradient-to-br from-[#5E0D16] to-[#3D070D] text-white p-8 sm:p-12 shadow-xl relative overflow-hidden">
            {/* Kinetic Scrolling Watermark Typography */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-x-0 top-1/2 -translate-y-1/2 whitespace-nowrap overflow-hidden opacity-[0.07]"
            >
              <div className="inline-flex gap-10 font-serif text-6xl sm:text-8xl font-extrabold tracking-widest uppercase animate-kwality-marquee">
                <span>KWALITY • TANDOORI • KULFI • BIRYANI • DOSA •</span>
                <span>KWALITY • TANDOORI • KULFI • BIRYANI • DOSA •</span>
              </div>
            </div>

            <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-8">
              <div className="max-w-xl">
                <span className="inline-block rounded-full bg-[#C9A24D] text-[#3D070D] px-3 py-1 text-xs font-bold uppercase tracking-wider">
                  Today&apos;s Promo • Code: KWALITY10
                </span>
                <h2 className="mt-4 font-serif text-3xl sm:text-4xl font-bold">
                  10% Off Online Orders Over $25
                </h2>
                <p className="mt-3 text-[#F5EDE2]/85 text-sm sm:text-base leading-relaxed">
                  Pair our chef&apos;s signature Butter Chicken or Hyderabadi Dum
                  Biryani with a Royal Kulfi Falooda. Available for pickup and
                  delivery at both Bakersfield locations.
                </p>
                <div className="mt-6 flex flex-wrap gap-3">
                  {specials.slice(0, 3).map((s) => (
                    <Link
                      key={s.id}
                      href={`/menu/${s.id}`}
                      className="rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-4 py-2 text-xs font-medium transition"
                    >
                      {s.name} — ${s.price.toFixed(2)}
                    </Link>
                  ))}
                </div>
              </div>

              <div className="shrink-0">
                <Link
                  href="/order"
                  className="inline-flex items-center gap-2 rounded-full bg-[#C9A24D] hover:bg-[#d8b35e] text-[#3D070D] px-8 py-4 text-sm font-bold shadow-lg transition"
                >
                  <span>Claim Offer &amp; Order Now</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* 6. CHEF & KITCHEN STORY + CATERING PROMO */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pb-16 grid grid-cols-1 lg:grid-cols-2 gap-8">
        <ScrollReveal direction="left">
          <div className="h-full rounded-2xl bg-white border border-[#E7DAC8] p-6 sm:p-8 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
                Behind The Flames
              </span>
              <h3 className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[#241918]">
                From Our Tandoor &amp; Creamery
              </h3>
              <p className="mt-3 text-sm text-[#6C5B57] leading-relaxed">
                Watch our chefs hand-roast whole spices, pull blistered naan
                from the clay tandoor, and churn small-batch Rose Pistachio &amp;
                Alphonso Mango ice creams daily.
              </p>
            </div>
            <KitchenStoryVideo />
          </div>
        </ScrollReveal>

        <ScrollReveal direction="right" delayMs={100}>
          <div className="h-full rounded-2xl bg-[#F5EDE2] border border-[#E7DAC8] p-6 sm:p-8 shadow-sm flex flex-col justify-between">
            <div>
              <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
                Events &amp; Celebrations
              </span>
              <h3 className="mt-2 font-serif text-2xl sm:text-3xl font-bold text-[#241918]">
                Catering for Weddings, Corporate &amp; Family Events
              </h3>
              <p className="mt-3 text-sm text-[#6C5B57] leading-relaxed">
                Custom Indian banquet menus, live chaat counters, and artisanal
                kulfi &amp; ice cream bars tailored for 25 to 500+ guests across
                Kern County.
              </p>
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3 text-xs font-semibold text-[#241918]">
              {["Weddings & Receptions", "Corporate Luncheons", "Birthday Parties", "Family Gatherings"].map(
                (ev) => (
                  <div
                    key={ev}
                    className="rounded-xl bg-white/90 border border-[#E7DAC8] px-3.5 py-2.5"
                  >
                    {ev}
                  </div>
                )
              )}
            </div>
            <div className="mt-6">
              <Link
                href="/catering"
                className="inline-flex items-center gap-2 rounded-full bg-[#A81820] hover:bg-[#881219] text-white px-6 py-3 text-sm font-semibold transition"
              >
                <span>Request Catering Quote</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </ScrollReveal>
      </section>

      {/* 7. BOTH BAKERSFIELD LOCATIONS */}
      <section className="bg-[#F5EDE2]/25 border-y border-[#E7DAC8] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <ScrollReveal>
            <div className="text-center max-w-2xl mx-auto mb-10">
              <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
                Visit Us in Bakersfield, CA
              </span>
              <h2 className="mt-2 font-serif text-3xl sm:text-4xl font-bold text-[#241918]">
                Our Two Locations
              </h2>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
            {INITIAL_DB.branches.map((branch, idx) => (
              <ScrollReveal key={branch.id} delayMs={idx * 120}>
                <div className="h-full rounded-2xl bg-white border border-[#E7DAC8] shadow-sm overflow-hidden flex flex-col">
                  <div className="h-48 overflow-hidden relative">
                    <img
                      src={branch.image}
                      alt={branch.name}
                      className="w-full h-full object-cover"
                    />
                    <span className="absolute bottom-3 left-3 rounded-full bg-[#3D070D]/90 text-white px-3.5 py-1 text-xs font-semibold">
                      {branch.shortName}
                    </span>
                  </div>
                  <div className="p-6 flex-1 flex flex-col justify-between space-y-4">
                    <div className="space-y-2 text-sm text-[#241918]">
                      <h3 className="font-serif text-xl font-bold">
                        {branch.name}
                      </h3>
                      <p className="flex items-start gap-2 text-[#6C5B57]">
                        <MapPin className="w-4 h-4 text-[#A81820] shrink-0 mt-0.5" />
                        <span>
                          {branch.address}, {branch.cityStateZip}
                        </span>
                      </p>
                      <p className="flex items-center gap-2 text-[#6C5B57]">
                        <Phone className="w-4 h-4 text-[#A81820] shrink-0" />
                        <a href={`tel:${branch.phone}`} className="hover:text-[#A81820]">
                          {branch.phone}
                        </a>
                      </p>
                      <p className="flex items-center gap-2 text-[#6C5B57]">
                        <Clock className="w-4 h-4 text-[#A81820] shrink-0" />
                        <span>{branch.hours}</span>
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#F5EDE2] flex flex-wrap gap-3">
                      <Link
                        href={`/order?branch=${branch.id}`}
                        className="rounded-full bg-[#A81820] hover:bg-[#881219] text-white px-5 py-2 text-xs font-semibold transition"
                      >
                        Order From Here
                      </Link>
                      <a
                        href={branch.mapsUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-full border border-[#E7DAC8] hover:border-[#A81820] text-[#241918] px-4 py-2 text-xs font-semibold transition"
                      >
                        <span>Get Directions</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>
                  </div>
                </div>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 8. KINETIC ROTATING DISH & INTERACTIVE GUEST REVIEWS */}
      <KineticReviewsSection />
    </div>
  );
}
