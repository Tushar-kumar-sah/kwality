"use client";

import React, { useState } from "react";
import { CheckCircle2, Users, Calendar, Sparkles } from "lucide-react";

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
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-12">
      {/* Header */}
      <div className="rounded-3xl bg-[#3D070D] text-white p-8 sm:p-12 grid grid-cols-1 lg:grid-cols-2 gap-8 items-center">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs uppercase tracking-[0.2em] text-[#C9A24D] font-semibold">
            <Sparkles className="w-4 h-4" /> Full-Service Event Catering
          </span>
          <h1 className="mt-3 font-serif text-3xl sm:text-5xl font-bold leading-tight">
            Celebrate With Kwality Catering
          </h1>
          <p className="mt-4 text-sm sm:text-base text-[#F5EDE2]/85 leading-relaxed">
            From grand Punjabi weddings and corporate luncheons to intimate
            birthday celebrations—enjoy live chaat stations, tandoori platters,
            and our signature Kwality Kulfi &amp; Ice Cream dessert bar.
          </p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          {[
            { title: "Weddings", desc: "Grand buffets & live chaat counters" },
            { title: "Corporate Events", desc: "Individually boxed or executive trays" },
            { title: "Birthdays", desc: "Custom spice levels & ice cream bars" },
            { title: "Family Gatherings", desc: "Half & full party trays ready for pickup" },
          ].map((pkg) => (
            <div
              key={pkg.title}
              className="rounded-2xl bg-white/10 border border-white/15 p-4"
            >
              <h3 className="font-serif text-lg font-bold text-[#C9A24D]">
                {pkg.title}
              </h3>
              <p className="mt-1 text-xs text-[#F5EDE2]/80">{pkg.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Form + Highlights */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-8">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs">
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
                  <label className="block text-xs font-semibold text-[#241918] mb-1">
                    Full Name *
                  </label>
                  <input
                    required
                    value={form.customerName}
                    onChange={(e) =>
                      setForm({ ...form, customerName: e.target.value })
                    }
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                    placeholder="Priya Sharma"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#241918] mb-1">
                    Phone Number *
                  </label>
                  <input
                    required
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                    placeholder="(661) 555-0199"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#241918] mb-1">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#A81820]"
                    placeholder="you@example.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#241918] mb-1">
                    Preferred Branch
                  </label>
                  <select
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
                  <label className="block text-xs font-semibold text-[#241918] mb-1">
                    Event Type
                  </label>
                  <select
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
                  <label className="block text-xs font-semibold text-[#241918] mb-1">
                    <Calendar className="w-3.5 h-3.5 inline mr-1" />
                    Event Date *
                  </label>
                  <input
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
                  <label className="block text-xs font-semibold text-[#241918] mb-1">
                    <Users className="w-3.5 h-3.5 inline mr-1" />
                    Guest Count *
                  </label>
                  <input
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
                <label className="block text-xs font-semibold text-[#241918] mb-1">
                  Menu Preferences &amp; Notes
                </label>
                <textarea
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
  );
}
