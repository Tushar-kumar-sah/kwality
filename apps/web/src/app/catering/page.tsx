"use client";

import React, { useState } from "react";
import { CheckCircle2, Users, Calendar, Sparkles, Phone, MapPin, Volume2, VolumeX } from "lucide-react";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function CateringPage() {
  const [form, setForm] = useState({
    customerName: "",
    email: "",
    phone: "",
    eventType: "Wedding",
    eventDate: "",
    guestCount: 75,
    branchId: "california-ave",
    notes: "",
  });
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [muted, setMuted] = useState(true);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/catering", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setSubmitted(true);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      {/* Full-Width Video Hero */}
      <section className="relative w-full overflow-hidden bg-[#240508] text-white min-h-[440px] lg:min-h-[520px] flex items-center">
        <video
          src="/videos/catering-hero.mp4"
          poster="/images/biryani.jpg"
          autoPlay
          muted={muted}
          loop
          playsInline
          preload="none"
          aria-label="Decorative Kwality catering showcase video"
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div
          className="absolute inset-0"
          style={{
            background:
              "linear-gradient(90deg, rgba(36, 5, 8, 0.90) 0%, rgba(56, 8, 13, 0.72) 34%, rgba(56, 8, 13, 0.28) 52%, rgba(56, 8, 13, 0) 68%)",
          }}
        />

        <button
          type="button"
          onClick={() => setMuted(!muted)}
          aria-label={muted ? "Unmute Catering Video" : "Mute Catering Video"}
          className="absolute bottom-5 right-5 z-20 inline-flex items-center gap-1.5 rounded-full bg-black/55 hover:bg-black/75 border border-white/20 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-xs transition cursor-pointer"
        >
          {muted ? (
            <>
              <VolumeX className="w-3.5 h-3.5 text-[#C9A24D]" />
              <span>Unmute</span>
            </>
          ) : (
            <>
              <Volume2 className="w-3.5 h-3.5 text-[#C9A24D]" />
              <span>Sound On</span>
            </>
          )}
        </button>

        <div className="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="max-w-lg">
            <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] text-[#C9A24D] font-semibold">
              <Sparkles className="w-4 h-4" /> Full-Service Event Catering
            </span>
            <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-bold leading-tight">
              Celebrate With Kwality Catering
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#F5EDE2]/90 leading-relaxed">
              From grand Punjabi weddings and corporate luncheons to intimate
              birthday celebrations—enjoy live chaat stations, tandoori
              platters, and our signature Kwality Kulfi &amp; Ice Cream dessert
              bar.
            </p>
          </div>
        </div>
      </section>

      {/* Form + Highlights */}
      <ScrollReveal>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12">
        <div className="grid grid-cols-1 lg:grid-cols-5 gap-8 items-stretch">
        <div className="lg:col-span-2 flex flex-col gap-6">
          <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs flex-1">
            <h2 className="font-serif text-2xl font-bold text-[#241918]">
              Popular Catering Menus
            </h2>
            <ul className="mt-4 space-y-3 text-sm text-[#6C5B57]">
              <li className="pb-3 border-b border-[#F5EDE2]">
                <strong className="text-[#241918] block">
                  Royal Vegetarian Feast
                </strong>
                Samosa Chaat, Paneer Butter Masala, Dal Makhani, Jeera Rice,
                Garlic Naan &amp; Rose Pistachio Ice Cream.
              </li>
              <li className="pb-3 border-b border-[#F5EDE2]">
                <strong className="text-[#241918] block">
                  Grand Tandoori &amp; Biryani Banquet
                </strong>
                Tandoori Chicken, Butter Chicken, Hyderabadi Biryani, Chana
                Masala, Naan &amp; Saffron Malai Kulfi.
              </li>
              <li>
                <strong className="text-[#241918] block">
                  Kwality Ice Cream &amp; Falooda Bar
                </strong>
                On-site scooping station with 6 artisanal flavors, warm Gulab
                Jamun, and Royal Kulfi Falooda.
              </li>
            </ul>
          </div>

          <div className="rounded-2xl bg-[#F5EDE2] border border-[#E7DAC8] p-6 shadow-xs space-y-3">
            <span className="text-[11px] uppercase tracking-[0.18em] font-bold text-[#A81820]">
              Direct Catering Desk
            </span>
            <h3 className="text-lg font-bold text-[#241918]">
              Speak With Our Event Coordinator
            </h3>
            <p className="text-xs text-[#6C5B57] leading-relaxed">
              Full chafing-dish setup, serving staff, and custom spice levels
              available across Bakersfield &amp; Kern County.
            </p>
            <div className="pt-2 space-y-2 text-xs text-[#241918]">
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#A81820]" />
                <span>
                  California Ave: <strong>+1 661-447-4088</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <Phone className="w-3.5 h-3.5 text-[#A81820]" />
                <span>
                  Panama Lane: <strong>+1 661-501-1317</strong>
                </span>
              </div>
              <div className="flex items-center gap-2">
                <MapPin className="w-3.5 h-3.5 text-[#A81820]" />
                <span>Serving 25 to 500+ guests</span>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 rounded-2xl bg-white border border-[#E7DAC8] p-6 sm:p-8 shadow-sm">
          {submitted ? (
            <div className="text-center py-12">
              <CheckCircle2 className="w-14 h-14 text-emerald-600 mx-auto mb-3" />
              <h3 className="font-serif text-2xl font-bold text-[#241918]">
                Catering Enquiry Received!
              </h3>
              <p className="mt-2 text-sm text-[#6C5B57] max-w-md mx-auto">
                Thank you, {form.customerName}. Our Bakersfield catering
                coordinator has received your request and will contact you
                within 24 hours.
              </p>
              <button
                onClick={() => setSubmitted(false)}
                className="mt-6 rounded-full bg-[#A81820] text-white px-6 py-2.5 text-sm font-semibold cursor-pointer"
              >
                Submit Another Enquiry
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <h2 className="font-serif text-2xl font-bold text-[#241918]">
                Request a Custom Quote
              </h2>
              <p className="text-xs text-[#6C5B57]">
                Enquiries are sent directly to our Kwality Catering Management
                dashboard.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cat-name" className="block text-xs font-semibold text-[#241918] mb-1">
                    Full Name *
                  </label>
                  <input
                    id="cat-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={form.customerName}
                    onChange={(e) =>
                      setForm({ ...form, customerName: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                    placeholder="Priya Sharma"
                  />
                </div>
                <div>
                  <label htmlFor="cat-phone" className="block text-xs font-semibold text-[#241918] mb-1">
                    Phone Number *
                  </label>
                  <input
                    id="cat-phone"
                    type="tel"
                    required
                    autoComplete="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                    placeholder="(661) 555-0199"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="cat-email" className="block text-xs font-semibold text-[#241918] mb-1">
                    Email Address *
                  </label>
                  <input
                    id="cat-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label htmlFor="cat-branch" className="block text-xs font-semibold text-[#241918] mb-1">
                    Preferred Branch
                  </label>
                  <select
                    id="cat-branch"
                    value={form.branchId}
                    onChange={(e) =>
                      setForm({ ...form, branchId: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                  >
                    <option value="california-ave">California Avenue</option>
                    <option value="panama-ln">Panama Lane</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label htmlFor="cat-event-type" className="block text-xs font-semibold text-[#241918] mb-1">
                    Event Type
                  </label>
                  <select
                    id="cat-event-type"
                    value={form.eventType}
                    onChange={(e) =>
                      setForm({ ...form, eventType: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                  >
                    <option>Wedding</option>
                    <option>Corporate Event</option>
                    <option>Birthday</option>
                    <option>Family Gathering</option>
                    <option>Other</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="cat-event-date" className="block text-xs font-semibold text-[#241918] mb-1">
                    <Calendar className="w-3.5 h-3.5 inline mr-1" aria-hidden="true" />
                    Event Date *
                  </label>
                  <input
                    id="cat-event-date"
                    type="date"
                    required
                    value={form.eventDate}
                    onChange={(e) =>
                      setForm({ ...form, eventDate: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                  />
                </div>
                <div>
                  <label htmlFor="cat-guests" className="block text-xs font-semibold text-[#241918] mb-1">
                    <Users className="w-3.5 h-3.5 inline mr-1" aria-hidden="true" />
                    Guest Count *
                  </label>
                  <input
                    id="cat-guests"
                    type="number"
                    min={10}
                    required
                    value={form.guestCount}
                    onChange={(e) =>
                      setForm({ ...form, guestCount: Number(e.target.value) })
                    }
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="cat-notes" className="block text-xs font-semibold text-[#241918] mb-1">
                  Menu Preferences &amp; Notes
                </label>
                <textarea
                  id="cat-notes"
                  rows={3}
                  value={form.notes}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Tell us about dietary needs, live stations, or favorite dishes..."
                  className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full rounded-full bg-[#A81820] hover:bg-[#881219] text-white py-3.5 text-sm font-semibold shadow-md transition cursor-pointer disabled:opacity-60"
              >
                {loading ? "Submitting..." : "Submit Catering Enquiry"}
              </button>
            </form>
          )}
        </div>
        </div>
      </div>
      </ScrollReveal>
    </div>
  );
}
