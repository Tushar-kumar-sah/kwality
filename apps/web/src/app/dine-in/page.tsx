"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Utensils, MapPin, Phone, Clock, CheckCircle2, ArrowRight, ExternalLink } from "lucide-react";
import { INITIAL_DB } from "@kwality/shared";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function DineInPage() {
  const [reserved, setReserved] = useState(false);
  const [guests, setGuests] = useState(4);
  const [branchId, setBranchId] = useState("california-ave");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("19:00");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [sending, setSending] = useState(false);
  const [reqError, setReqError] = useState<string | null>(null);

  const handleRequestTable = async (e: React.FormEvent) => {
    e.preventDefault();
    setReqError(null);
    if (!date || !time || !name.trim() || !phone.trim()) {
      setReqError("Please fill in date, time, name, and phone number.");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "TABLE_REQUEST",
          branchId,
          guests,
          date,
          time,
          name: name.trim(),
          phone: phone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setReqError(data.error || "Could not send request. Please call the branch directly.");
        return;
      }
      setReserved(true);
    } catch {
      setReqError("Network error. Please call the branch directly.");
    } finally {
      setSending(false);
    }
  };

  return (
    <div>
      {/* Full-Width Dine-In Hero */}
      <section className="relative overflow-hidden bg-[#240508] text-white min-h-[340px] sm:min-h-[400px] flex items-center">
        <div className="absolute inset-0">
          <img
            src="/images/location-interior.jpg"
            alt="Kwality Dine-In Experience in Bakersfield"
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
              <Utensils className="w-3.5 h-3.5" /> Family Dining Rooms
            </span>
            <h1 className="mt-3 font-serif text-4xl sm:text-5xl font-bold tracking-tight">
              Dine-In With Us
            </h1>
            <p className="mt-3 text-sm sm:text-base text-[#F5EDE2]/90 leading-relaxed">
              Warm hospitality, sizzling tandoori platters straight from the
              clay oven, and handcrafted kulfi &amp; falooda desserts served
              fresh at your table.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link
                href="/menu"
                className="inline-flex items-center gap-2 rounded-full bg-[#B5121B] hover:bg-[#960E16] text-white px-6 py-3 text-sm font-semibold shadow-lg transition"
              >
                <span>Explore Dine-In Menu</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Branches + Table Reservation */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
          {INITIAL_DB.branches.map((branch, idx) => (
            <ScrollReveal key={branch.id} delayMs={idx * 100}>
              <div className="h-full rounded-2xl bg-white border border-[#E7DAC8] p-6 shadow-xs flex flex-col justify-between space-y-4">
                <div className="space-y-3">
                  <h2 className="font-serif text-xl font-bold text-[#241918]">
                    {branch.shortName}
                  </h2>
                  <p className="flex items-start gap-2 text-xs text-[#6C5B57]">
                    <MapPin className="w-4 h-4 text-[#A81820] shrink-0 mt-0.5" />
                    <span>
                      {branch.address}, {branch.cityStateZip}
                    </span>
                  </p>
                  <p className="flex items-center gap-2 text-xs text-[#6C5B57]">
                    <Phone className="w-4 h-4 text-[#A81820] shrink-0" />
                    <a href={`tel:${branch.phone}`} className="font-semibold text-[#A81820]">
                      {branch.phone}
                    </a>
                  </p>
                  <p className="flex items-center gap-2 text-xs text-[#6C5B57]">
                    <Clock className="w-4 h-4 text-[#A81820] shrink-0" />
                    <span>{branch.hours}</span>
                  </p>
                </div>

                <a
                  href={branch.mapsUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E7DAC8] hover:border-[#A81820] text-[#241918] py-2.5 text-xs font-semibold transition"
                >
                  <span>Get Directions</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </ScrollReveal>
          ))}
        </div>

        <div className="lg:col-span-5">
          <ScrollReveal delayMs={120}>
            <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6 sm:p-8 shadow-sm">
              {reserved ? (
                <div className="text-center py-8">
                  <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto mb-3" />
                  <h3 className="font-serif text-2xl font-bold text-[#241918]">
                    Table Request Received!
                  </h3>
                  <p className="text-xs text-[#6C5B57] mt-2">
                    We&apos;ve noted your party of {guests} at{" "}
                    {branchId === "california-ave"
                      ? "California Avenue"
                      : "Panama Lane"}
                    .
                  </p>
                  <button
                    onClick={() => setReserved(false)}
                    className="mt-5 rounded-full bg-[#A81820] text-white px-5 py-2 text-xs font-semibold cursor-pointer"
                  >
                    Book Another Table
                  </button>
                </div>
              ) : (
                <form onSubmit={handleRequestTable} noValidate className="space-y-4">
                  <h2 className="font-serif text-2xl font-bold text-[#241918]">
                    Request a Table
                  </h2>
                  <p className="text-xs text-[#6C5B57]">
                    Walk-ins are always welcome. Submit a request for families &amp;
                    group dinners — staff will confirm availability by phone.
                  </p>
                  {reqError && (
                    <p role="alert" className="text-xs font-medium text-[#A81820]">
                      {reqError}
                    </p>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="dinein-branch" className="block text-[11px] font-semibold text-[#241918] mb-1">
                        Branch
                      </label>
                      <select
                        id="dinein-branch"
                        value={branchId}
                        onChange={(e) => setBranchId(e.target.value)}
                        className="w-full rounded-xl border border-[#E7DAC8] px-3 py-2.5 text-xs font-medium"
                      >
                        <option value="california-ave">California Avenue</option>
                        <option value="panama-ln">Panama Lane</option>
                      </select>
                    </div>
                    <div>
                      <label htmlFor="dinein-guests" className="block text-[11px] font-semibold text-[#241918] mb-1">
                        Guests
                      </label>
                      <input
                        id="dinein-guests"
                        type="number"
                        min={1}
                        max={40}
                        value={guests}
                        onChange={(e) => setGuests(Number(e.target.value))}
                        className="w-full rounded-xl border border-[#E7DAC8] px-3 py-2.5 text-xs"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="dinein-date" className="block text-[11px] font-semibold text-[#241918] mb-1">
                        Date *
                      </label>
                      <input
                        id="dinein-date"
                        required
                        type="date"
                        value={date}
                        onChange={(e) => setDate(e.target.value)}
                        className="w-full rounded-xl border border-[#E7DAC8] px-3 py-2.5 text-xs"
                      />
                    </div>
                    <div>
                      <label htmlFor="dinein-time" className="block text-[11px] font-semibold text-[#241918] mb-1">
                        Time *
                      </label>
                      <input
                        id="dinein-time"
                        required
                        type="time"
                        value={time}
                        onChange={(e) => setTime(e.target.value)}
                        className="w-full rounded-xl border border-[#E7DAC8] px-3 py-2.5 text-xs"
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="dinein-name" className="block text-[11px] font-semibold text-[#241918] mb-1">
                      Your Name *
                    </label>
                    <input
                      id="dinein-name"
                      type="text"
                      required
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="e.g. Priya Sharma"
                      className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-xs"
                    />
                  </div>
                  <div>
                    <label htmlFor="dinein-phone" className="block text-[11px] font-semibold text-[#241918] mb-1">
                      Phone Number *
                    </label>
                    <input
                      id="dinein-phone"
                      type="tel"
                      required
                      autoComplete="tel"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="(661) 555-0199"
                      className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2.5 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full rounded-full bg-[#A81820] hover:bg-[#881219] text-white py-3 text-sm font-semibold transition cursor-pointer disabled:opacity-60"
                  >
                    {sending ? "Sending Request..." : "Request Table"}
                  </button>
                </form>
              )}
            </div>
          </ScrollReveal>
        </div>
      </div>
    </div>
  );
}
