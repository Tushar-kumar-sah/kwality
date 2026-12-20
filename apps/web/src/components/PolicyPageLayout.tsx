import React from "react";
import Link from "next/link";
import { ArrowLeft, Mail, Phone, ShieldCheck } from "lucide-react";
import { KWALITY_SUPPORT_EMAIL } from "@kwality/shared";

export interface PolicySection {
  title: string;
  paragraphs: string[];
  bullets?: string[];
}

interface PolicyPageLayoutProps {
  badge: string;
  title: string;
  subtitle: string;
  lastUpdated: string;
  currentPath: string;
  sections: PolicySection[];
}

const POLICY_NAV = [
  { href: "/privacy-policy", label: "Privacy Policy" },
  { href: "/terms-and-conditions", label: "Terms & Conditions" },
  { href: "/refund-policy", label: "Refund / Cancellation Policy" },
  { href: "/contact", label: "Contact Us" },
];

export function PolicyPageLayout({
  badge,
  title,
  subtitle,
  lastUpdated,
  currentPath,
  sections,
}: PolicyPageLayoutProps) {
  return (
    <div className="pb-16">
      {/* Burgundy Heritage Header */}
      <section className="relative overflow-hidden bg-gradient-to-br from-[#5E0D16] via-[#4A0810] to-[#2F0409] text-white py-14 sm:py-16 border-b border-[#C9A24D]/30">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 relative z-10">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-widest text-[#EAD196] hover:text-white transition mb-4"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Home</span>
          </Link>

          <div className="flex items-center gap-2 text-xs uppercase tracking-[0.22em] text-[#C9A24D] font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>{badge}</span>
          </div>

          <h1 className="mt-2 font-serif text-3xl sm:text-5xl font-bold tracking-tight">
            {title}
          </h1>
          <p className="mt-3 text-sm sm:text-base text-[#F5EDE2]/85 max-w-2xl leading-relaxed">
            {subtitle}
          </p>
          <p className="mt-4 text-xs text-[#EAD196]/90 font-medium">
            Effective Date: {lastUpdated} · Last Updated: {lastUpdated}
          </p>
        </div>
      </section>

      {/* Main Content & Policy Navigation */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 pt-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <aside className="lg:col-span-4 space-y-4 lg:sticky lg:top-24">
          <div className="rounded-2xl bg-white border border-[#E7DAC8] p-5 shadow-xs">
            <h2 className="font-serif text-base font-bold text-[#241918] mb-3">
              Policies &amp; Support
            </h2>
            <nav className="space-y-1.5">
              {POLICY_NAV.map((item) => {
                const isActive = currentPath === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`block rounded-xl px-3.5 py-2.5 text-xs font-semibold transition ${
                      isActive
                        ? "bg-[#A81820] text-white shadow-xs"
                        : "text-[#5C4B47] hover:bg-[#FAF6F0] hover:text-[#241918]"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="rounded-2xl bg-[#FAF6F0] border border-[#E7DAC8] p-5 space-y-3 text-xs text-[#5C4B47]">
            <h3 className="font-serif text-sm font-bold text-[#241918]">
              Need Assistance?
            </h3>
            <p className="leading-relaxed">
              Questions regarding an order, billing, or our policies? Our team is
              happy to help.
            </p>
            <div className="space-y-2 pt-1">
              <a
                href={`mailto:${KWALITY_SUPPORT_EMAIL}`}
                className="flex items-center gap-2 text-[#241918] font-medium hover:text-[#A81820]"
              >
                <Mail className="w-3.5 h-3.5 text-[#A81820] shrink-0" aria-hidden="true" />
                <span>{KWALITY_SUPPORT_EMAIL}</span>
              </a>
              <a
                href="tel:+16614474088"
                className="flex items-center gap-2 text-[#241918] font-medium hover:text-[#A81820]"
              >
                <Phone className="w-3.5 h-3.5 text-[#A81820] shrink-0" />
                <span>+1 661-447-4088 (California Ave)</span>
              </a>
              <a
                href="tel:+16615011317"
                className="flex items-center gap-2 text-[#241918] font-medium hover:text-[#A81820]"
              >
                <Phone className="w-3.5 h-3.5 text-[#A81820] shrink-0" />
                <span>+1 661-501-1317 (Panama Ln)</span>
              </a>
            </div>
          </div>
        </aside>

        <div className="lg:col-span-8 space-y-6">
          {sections.map((sec, idx) => (
            <section
              key={sec.title}
              className="rounded-2xl bg-white border border-[#E7DAC8] p-6 sm:p-8 shadow-xs space-y-3"
            >
              <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#241918]">
                {idx + 1}. {sec.title}
              </h2>
              {sec.paragraphs.map((p, pIdx) => (
                <p
                  key={pIdx}
                  className="text-sm text-[#5C4B47] leading-relaxed"
                >
                  {p}
                </p>
              ))}
              {sec.bullets && sec.bullets.length > 0 && (
                <ul className="pt-1 space-y-2 text-sm text-[#5C4B47] list-disc pl-5">
                  {sec.bullets.map((b, bIdx) => (
                    <li key={bIdx} className="leading-relaxed">
                      {b}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </div>
      </div>
    </div>
  );
}
