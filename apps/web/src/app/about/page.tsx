import React from "react";
import Link from "next/link";
import { Award, Heart, Sparkles } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
          Our Heritage
        </span>
        <h1 className="mt-2 font-serif text-4xl font-bold text-[#241918]">
          About Kwality Indian Cuisine &amp; Ice Cream
        </h1>
        <p className="mt-4 text-sm sm:text-base text-[#6C5B57] leading-relaxed">
          Serving Bakersfield with authentic North &amp; South Indian flavors
          alongside traditional Indian ice creams, kulfi, and falooda since
          1990.
        </p>
      </div>

      <div className="rounded-3xl overflow-hidden border border-[#E7DAC8] shadow-md h-80">
        <img
          src="/images/hero-feast.jpg"
          alt="Kwality Heritage"
          className="w-full h-full object-cover"
        />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {[
          {
            icon: Award,
            title: "Authentic Recipes",
            desc: "Whole spices toasted fresh daily, clay-oven tandoori, and slow-simmered gravies.",
          },
          {
            icon: Sparkles,
            title: "Artisanal Creamery",
            desc: "Real Alphonso mangoes, Kashmiri saffron, pistachios, and traditional malai kulfi.",
          },
          {
            icon: Heart,
            title: "Bakersfield Community",
            desc: "Two welcoming dining rooms on California Avenue and Panama Lane.",
          },
        ].map((v) => (
          <div
            key={v.title}
            className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs"
          >
            <v.icon className="w-7 h-7 text-[#A81820] mb-3" />
            <h3 className="font-serif text-xl font-bold text-[#241918]">
              {v.title}
            </h3>
            <p className="mt-2 text-sm text-[#6C5B57]">{v.desc}</p>
          </div>
        ))}
      </div>

      <div className="text-center">
        <Link
          href="/menu"
          className="inline-block rounded-full bg-[#A81820] text-white px-7 py-3 text-sm font-semibold hover:bg-[#881219] transition"
        >
          Explore Our Menu
        </Link>
      </div>
    </div>
  );
}
