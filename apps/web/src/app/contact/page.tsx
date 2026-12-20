"use client";

import React, { useState } from "react";
import Link from "next/link";
import { Phone, Mail, MapPin, CheckCircle2, AlertCircle } from "lucide-react";
import { KWALITY_SUPPORT_EMAIL } from "@kwality/shared";
import { ScrollReveal } from "@/components/ScrollReveal";

export default function ContactPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentSummary, setSentSummary] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!name.trim()) {
      setError("Please enter your name.");
      document.getElementById("contact-name")?.focus();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError("Please enter a valid email address.");
      document.getElementById("contact-email")?.focus();
      return;
    }
    if (!message.trim()) {
      setError("Please enter your message.");
      document.getElementById("contact-message")?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "CONTACT",
          name: name.trim(),
          email: email.trim(),
          phone: phone.trim(),
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not send message right now.");
        return;
      }
      setSentSummary(data.summary || "Our team will reply shortly.");
      setName("");
      setEmail("");
      setPhone("");
      setMessage("");
    } catch {
      setError("Network error. Please call either branch directly.");
    } finally {
      setSubmitting(false);
    }
  };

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
                Reach out for catering enquiries, feedback, large-group seating
                questions, or order assistance at either Bakersfield location.
                Walk-ins are always welcome—for table requests, visit our{" "}
                <Link href="/dine-in" className="text-[#A81820] underline font-medium">
                  Dine-In page
                </Link>{" "}
                or call your preferred branch.
              </p>
            </div>

            <div className="space-y-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#A81820] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="block text-[#241918]">California Avenue</strong>
                  <span className="text-[#6C5B57]">
                    5625 California Ave, Suite 200, Bakersfield, CA 93309
                  </span>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-[#A81820] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <strong className="block text-[#241918]">Panama Lane</strong>
                  <span className="text-[#6C5B57]">
                    3541 Panama Ln #100, Bakersfield, CA 93313
                  </span>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Phone className="w-5 h-5 text-[#A81820] shrink-0" aria-hidden="true" />
                <span className="text-[#241918] font-medium">
                  <a href="tel:+16614474088" className="hover:underline">
                    +1 661-447-4088
                  </a>{" "}
                  (Cal Ave) •{" "}
                  <a href="tel:+16615011317" className="hover:underline">
                    +1 661-501-1317
                  </a>{" "}
                  (Panama Ln)
                </span>
              </div>
              <div className="flex items-center gap-3">
                <Mail className="w-5 h-5 text-[#A81820] shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${KWALITY_SUPPORT_EMAIL}`}
                  className="text-[#241918] font-medium hover:text-[#A81820] hover:underline"
                >
                  {KWALITY_SUPPORT_EMAIL}
                </a>
              </div>
            </div>
          </div>

          <div className="rounded-3xl bg-white border border-[#E7DAC8] p-6 sm:p-8 shadow-sm">
            {sentSummary ? (
              <div className="text-center py-10 space-y-3">
                <CheckCircle2 className="w-12 h-12 text-emerald-600 mx-auto" aria-hidden="true" />
                <h2 className="font-serif text-2xl font-bold text-[#241918]">
                  Message Sent!
                </h2>
                <p className="text-sm text-[#6C5B57]">{sentSummary}</p>
                <button
                  type="button"
                  onClick={() => setSentSummary(null)}
                  className="mt-2 rounded-full bg-[#A81820] text-white px-6 py-2 text-xs font-semibold cursor-pointer"
                >
                  Send Another Message
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} noValidate className="space-y-4">
                {error && (
                  <div
                    role="alert"
                    className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-[#881219] flex items-center gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{error}</span>
                  </div>
                )}

                <div>
                  <label htmlFor="contact-name" className="block text-xs font-semibold text-[#241918] mb-1">
                    Your Name <span className="text-[#A81820]">*</span>
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    autoComplete="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Priya Sharma"
                    className="w-full rounded-xl border border-[#E7DAC8] px-4 py-3 text-sm focus:outline-none focus:border-[#A81820]"
                  />
                </div>

                <div>
                  <label htmlFor="contact-email" className="block text-xs font-semibold text-[#241918] mb-1">
                    Your Email <span className="text-[#A81820]">*</span>
                  </label>
                  <input
                    id="contact-email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    className="w-full rounded-xl border border-[#E7DAC8] px-4 py-3 text-sm focus:outline-none focus:border-[#A81820]"
                  />
                </div>

                <div>
                  <label htmlFor="contact-phone" className="block text-xs font-semibold text-[#241918] mb-1">
                    Phone Number (Optional)
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    autoComplete="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="(661) 555-0199"
                    className="w-full rounded-xl border border-[#E7DAC8] px-4 py-3 text-sm focus:outline-none focus:border-[#A81820]"
                  />
                </div>

                <div>
                  <label htmlFor="contact-message" className="block text-xs font-semibold text-[#241918] mb-1">
                    Your Message <span className="text-[#A81820]">*</span>
                  </label>
                  <textarea
                    id="contact-message"
                    required
                    rows={4}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can we help you?"
                    className="w-full rounded-xl border border-[#E7DAC8] px-4 py-3 text-sm focus:outline-none focus:border-[#A81820]"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full rounded-full bg-[#A81820] hover:bg-[#881219] text-white py-3.5 text-sm font-semibold transition cursor-pointer disabled:opacity-60"
                >
                  {submitting ? "Sending..." : "Send Message"}
                </button>
              </form>
            )}
          </div>
        </div>
      </ScrollReveal>
    </div>
  );
}
