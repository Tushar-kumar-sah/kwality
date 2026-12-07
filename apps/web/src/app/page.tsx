import React from "react";
import Link from "next/link";
import {
  Utensils,
  ShoppingBag,
  Truck,
  Sparkles,
  ArrowRight,
  MapPin,
  Phone,
  Clock,
  Star,
  ExternalLink,
} from "lucide-react";
import { INITIAL_DB } from "@kwality/shared";
import { DishCard } from "@/components/DishCard";
import { HeroVideo } from "@/components/HeroVideo";
import { KitchenStoryVideo } from "@/components/KitchenStoryVideo";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function HomePage() {
  const popularDishes = INITIAL_DB.menuItems.filter((m) => m.popular).slice(0, 6);
  const specials = INITIAL_DB.menuItems.filter((m) => m.special);

  return (
    <div>
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden bg-[#240508] text-white min-h-[420px] sm:min-h-[480px] lg:min-h-[560px] flex items-center">
        <div className="absolute inset-0">
          <HeroVideo />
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

      {/* 2. FULL-WIDTH 4-PILLAR SERVICE BAR */}
      <section className="w-full bg-[#FDFBF7] border-b border-[#EDE4D8]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 md:gap-0 md:divide-x md:divide-[#EADFD2]">
            {[
              {
                icon: Utensils,
                title: "Dine-In",
                desc: "Enjoy a comfortable dining experience",
                href: "/dine-in",
              },
              {
                icon: ShoppingBag,
                title: "Takeout",
                desc: "Order ahead & pick up easily",
                href: "/takeout",
              },
              {
                icon: Truck,
                title: "Delivery",
                desc: "Get your favorites delivered to your door",
                href: "/delivery",
              },
              {
                icon: Sparkles,
                title: "Catering",
                desc: "Perfect for parties & special events",
                href: "/catering",
              },
            ].map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="group flex flex-col items-center justify-center text-center px-3 md:px-6 py-2 rounded-xl hover:bg-[#FAF6F0] transition"
              >
                <item.icon className="w-6 h-6 text-[#A81820] mb-2 stroke-[1.6] group-hover:scale-110 transition-transform" />
                <h3 className="font-serif font-bold text-sm text-[#241918] group-hover:text-[#A81820] transition-colors">
                  {item.title}
                </h3>
                <p className="text-[11px] text-[#6C5B57] mt-1 leading-snug max-w-[175px]">
                  {item.desc}
                </p>
              </Link>
            ))}
          </div>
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

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                title: "Indian Cuisine",
                subtitle: "Traditional & authentic dishes",
                img: "/images/curry-naan.jpg",
                href: "/menu?category=North+Indian",
              },
              {
                title: "Ice Creams",
                subtitle: "A wide range of classic flavors",
                img: "/images/ice-cream-showcase.jpg",
                href: "/ice-cream",
              },
              {
                title: "Snacks & Chaats",
                subtitle: "Street-style favorites",
                img: "/images/chaat-samosa.jpg",
                href: "/menu?category=Snacks+%26+Chaats",
              },
              {
                title: "South Indian",
                subtitle: "Dosas, Idli, Vada & more",
                img: "/images/masala-dosa.jpg",
                href: "/menu?category=South+Indian",
              },
            ].map((cat, idx) => (
              <ScrollReveal key={cat.title} delayMs={idx * 90}>
                <Link
                  href={cat.href}
                  className="block group rounded-2xl bg-white border border-[#E7DAC8] overflow-hidden shadow-sm hover:shadow-xl transition-all p-2.5"
                >
                  <div className="h-40 rounded-xl overflow-hidden">
                    <img
                      src={cat.img}
                      alt={cat.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="pt-3 pb-1 px-1.5 flex items-center justify-between gap-2">
                    <div>
                      <h3 className="font-serif text-base font-bold text-[#241918]">
                        {cat.title}
                      </h3>
                      <p className="text-[11px] text-[#6C5B57] mt-0.5">
                        {cat.subtitle}
                      </p>
                    </div>
                    <span className="w-7 h-7 rounded-full bg-[#7A1219] group-hover:bg-[#A81820] text-white flex items-center justify-center shrink-0 group-hover:translate-x-0.5 transition">
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </Link>
              </ScrollReveal>
            ))}
          </div>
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
                  Also Available On
                </span>
                <span className="h-px w-16 bg-[#D8B467]/70" />
              </div>

              <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-5">
                <a
                  href="https://www.ubereats.com"
                  target="_blank"
                  rel="noreferrer"
                  className="rounded-xl bg-[#1A2024] border border-white/25 px-6 sm:px-9 py-3 sm:py-3.5 text-base sm:text-xl font-bold shadow-lg hover:scale-105 transition"
                >
                  Uber <span className="text-[#06C167]">Eats</span>
                </a>
                <a
                  href="https://www.doordash.com"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-xl bg-white text-[#FF3008] px-6 sm:px-8 py-3 sm:py-3.5 text-base sm:text-xl font-extrabold tracking-tight shadow-lg hover:scale-105 transition"
                >
                  <svg
                    viewBox="0 0 24 14"
                    fill="currentColor"
                    className="w-6 h-3.5 shrink-0"
                    aria-hidden="true"
                  >
                    <path d="M21.2 3.3C19.8 1.2 17.4 0 14.8 0H1.5C.7 0 0 .7 0 1.5c0 .8.7 1.5 1.5 1.5h13.1c1.7 0 3.2 1 3.9 2.5.4.9-.3 2-1.3 2H7.8c-.8 0-1.5.7-1.5 1.5s.7 1.5 1.5 1.5h9.6c3.5 0 6-3.7 3.8-7.2z" />
                  </svg>
                  <span>DOORDASH</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 4. POPULAR & SIGNATURE DISHES */}
      <section className="bg-[#F5EDE2]/25 border-y border-[#E7DAC8] py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <ScrollReveal>
            <div className="flex flex-wrap items-end justify-between gap-4 mb-10">
              <div>
                <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
                  Guest Favorites
                </span>
                <h2 className="mt-1 font-serif text-3xl sm:text-4xl font-bold text-[#241918]">
                  Popular &amp; Signature Dishes
                </h2>
              </div>
              <Link
                href="/menu"
                className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#A81820] hover:underline"
              >
                <span>Explore Full Menu</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </ScrollReveal>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {popularDishes.map((dish, idx) => (
              <ScrollReveal key={dish.id} delayMs={(idx % 3) * 90}>
                <DishCard item={dish} />
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* 5. TODAY'S SPECIALS & PROMOTIONS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <ScrollReveal>
          <div className="rounded-3xl bg-gradient-to-br from-[#5E0D16] to-[#3D070D] text-white p-8 sm:p-12 shadow-xl relative overflow-hidden">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8">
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

      {/* 8. CUSTOMER REVIEWS */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16">
        <ScrollReveal>
          <div className="text-center mb-10">
            <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
              Loved By Bakersfield
            </span>
            <h2 className="mt-2 font-serif text-3xl font-bold text-[#241918]">
              Guest Reviews
            </h2>
          </div>
        </ScrollReveal>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[
            {
              name: "Simran K.",
              branch: "California Avenue",
              quote:
                "Best Paneer Butter Masala and garlic naan in Bakersfield, and finishing dinner with Rose Pistachio ice cream is unbeatable.",
            },
            {
              name: "David R.",
              branch: "Panama Lane",
              quote:
                "Crispy Masala Dosa and Royal Kulfi Falooda are phenomenal. Online pickup ordering is super fast and always accurate.",
            },
            {
              name: "Neha M.",
              branch: "Catering Client",
              quote:
                "Kwality catered our 200-guest engagement party—live chaat station and mango ice cream had everyone asking for seconds!",
            },
          ].map((rev, idx) => (
            <ScrollReveal key={rev.name} delayMs={idx * 100}>
              <div className="h-full rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs">
                <div className="flex items-center gap-1 text-[#C9A24D] mb-3">
                  {[...Array(5)].map((_, sIdx) => (
                    <Star key={sIdx} className="w-4 h-4 fill-[#C9A24D]" />
                  ))}
                </div>
                <p className="text-sm text-[#241918] leading-relaxed italic">
                  &ldquo;{rev.quote}&rdquo;
                </p>
                <div className="mt-4 pt-3 border-t border-[#F5EDE2] text-xs">
                  <strong className="text-[#241918]">{rev.name}</strong>
                  <span className="text-[#6C5B57]"> • {rev.branch}</span>
                </div>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </section>
    </div>
  );
}
