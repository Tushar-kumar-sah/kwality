"use client";

import React, { useState } from "react";
import { Phone, Mail, MapPin, CheckCircle2 } from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function ContactPage() {
  const [sent, setSent] = useState(false);

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-12">
      <ScrollReveal>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-stretch">
        <div className="rounded-3xl bg-white/95 border border-[#E7DAC8] p-6 sm:p-8 shadow-sm space-y-6 flex flex-col justify-center">
          <div>
            <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
              We&apos;d Love To Hear From You
            </span>
            <h1 className="mt-2 font-serif text-4xl font-bold text-[#241918]">
              Contact Us
            </h1>
            <p className="mt-3 text-sm text-[#6C5B57] leading-relaxed">
              Reach out for reservations, catering enquiries, feedback, or order
              assistance at either of our Bakersfield locations.
            </p>
          </div>

          <div className="space-y-4 text-sm">
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#A81820] shrink-0 mt-0.5" />
              <div>
                <strong className="block text-[#241918]">California Avenue</strong>
                <span className="text-[#6C5B57]">
                  5625 California Ave, Suite 200, Bakersfield, CA 93309
                </span>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-5 h-5 text-[#A81820] shrink-0 mt-0.5" />
              <div>
                <strong className="block text-[#241918]">Panama Lane</strong>
                <span className="text-[#6C5B57]">
                  3541 Panama Ln #100, Bakersfield, CA 93313
                </span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <Phone className="w-5 h-5 text-[#A81820]" />
              <span className="text-[#241918] font-medium">
                +1 661-447-4088 (Cal Ave) • +1 661-501-1317 (Panama Ln)
              </span>
            </div>
            <div className="flex items-center gap-3">
              <Mail className="w-5 h-5 text-[#A81820]" />
              <span className="text-[#241918] font-medium">
                info@kwalityindiancuisines.com
              </span>
            </div>
          </div>
        </div>

        <div className="rounded-3xl bg-white border border-[#E7DAC8] p-6 sm:p-8 shadow-sm">
          {sent ? (
            <div className="text-center py-10">
              <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
              <h3 className="font-serif text-2xl font-bold text-[#241918]">
                Message Sent!
              </h3>
              <p className="text-sm text-[#6C5B57] mt-1">
                Our team will reply shortly.
              </p>
            </div>
          ) : (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setSent(true);
              }}
              className="space-y-4"
            >
              <input
                required
                placeholder="Your Name"
                className="w-full rounded-xl border border-[#E7DAC8] px-4 py-3 text-sm focus:outline-none focus:border-[#A81820]"
              />
              <input
                type="email"
                required
                placeholder="Your Email"
                className="w-full rounded-xl border border-[#E7DAC8] px-4 py-3 text-sm focus:outline-none focus:border-[#A81820]"
              />
              <input
                placeholder="Phone Number"
                className="w-full rounded-xl border border-[#E7DAC8] px-4 py-3 text-sm focus:outline-none focus:border-[#A81820]"
              />
              <textarea
                required
                rows={4}
                placeholder="Your Message"
                className="w-full rounded-xl border border-[#E7DAC8] px-4 py-3 text-sm focus:outline-none focus:border-[#A81820]"
              />
              <button
                type="submit"
                className="w-full rounded-full bg-[#A81820] hover:bg-[#881219] text-white py-3.5 text-sm font-semibold transition cursor-pointer"
              >
                Send Message
              </button>
            </form>
          )}
        </div>
      </div>
      </ScrollReveal>
    </div>
  );
}
