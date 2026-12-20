import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { Award, Heart, Sparkles } from "lucide-react";
import { KWALITY_SITE_URL } from "@kwality/shared";
import { AboutHero } from "@/components/AboutHero";
import { AboutGalleryShowcase } from "@/components/AboutGalleryShowcase";
import { ScrollReveal } from "@/components/ScrollReveal";

export const metadata: Metadata = {
  title: "About Us | Kwality Indian Cuisine & Ice Cream — Bakersfield, CA",
  description:
    "Discover the story, heritage recipes, and artisanal creamery behind Kwality Indian Cuisine & Ice Cream across our two Bakersfield locations.",
  alternates: { canonical: `${KWALITY_SITE_URL}/about` },
};

export default function AboutPage() {
  return (
    <div>
      <AboutHero />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-10">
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
          ].map((v, idx) => (
            <ScrollReveal key={v.title} delayMs={idx * 100}>
              <div className="h-full rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs">
                <v.icon className="w-7 h-7 text-[#A81820] mb-3" />
                <h3 className="text-xl font-bold text-[#241918]">{v.title}</h3>
                <p className="mt-2 text-sm text-[#6C5B57]">{v.desc}</p>
              </div>
            </ScrollReveal>
          ))}
        </div>
      </div>

      <AboutGalleryShowcase />

      <div className="max-w-5xl mx-auto px-4 sm:px-6 pb-14 text-center flex flex-wrap items-center justify-center gap-4">
        <Link
          href="/menu"
          className="inline-block rounded-full bg-[#A81820] text-white px-7 py-3 text-sm font-semibold hover:bg-[#881219] transition shadow-md"
        >
          Explore Our Menu
        </Link>
        <Link
          href="/locations"
          className="inline-block rounded-full border border-[#A81820] text-[#A81820] px-7 py-3 text-sm font-semibold hover:bg-[#A81820] hover:text-white transition"
        >
          Visit Our Locations
        </Link>
      </div>
    </div>
  );
}
