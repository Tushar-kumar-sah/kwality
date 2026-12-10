import React from "react";
import Link from "next/link";
import { MapPin, Phone, Clock, Instagram, Facebook } from "lucide-react";
import { KwalityLogo } from "./KwalityLogo";

export function Footer() {
  return (
    <footer className="bg-[#3D070D] text-[#FAF6F0] border-t border-[#C9A24D]/30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-8 lg:gap-10">
        <div>
          <KwalityLogo variant="dark" size="md" />
          <p className="mt-4 text-sm text-[#F5EDE2]/80 leading-relaxed">
            Authentic Indian Cuisine & Artisanal Ice Creams serving Bakersfield
            with rich heritage recipes, tandoori classics, kulfi, and falooda.
          </p>
          <div className="mt-5 flex items-center gap-3">
            <a
              href="https://www.instagram.com/kwality_indian_cuisine?avpt=djRhcTNzN2YzMWtq"
              target="_blank"
              rel="noreferrer"
              aria-label="Kwality Instagram"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#A81820] flex items-center justify-center transition"
            >
              <Instagram className="w-4 h-4" />
            </a>
            <a
              href="https://www.facebook.com/share/1CfwzCDbdS/"
              target="_blank"
              rel="noreferrer"
              aria-label="Kwality Facebook"
              className="w-9 h-9 rounded-full bg-white/10 hover:bg-[#A81820] flex items-center justify-center transition"
            >
              <Facebook className="w-4 h-4" />
            </a>
          </div>
        </div>

        <div>
          <h4 className="font-serif text-lg font-semibold text-[#C9A24D] mb-4">
            Quick Links
          </h4>
          <ul className="space-y-2.5 text-sm text-[#F5EDE2]/85">
            <li><Link href="/menu" className="hover:text-[#C9A24D]">Full Menu</Link></li>
            <li><Link href="/ice-cream" className="hover:text-[#C9A24D]">Ice Creams & Desserts</Link></li>
            <li><Link href="/order" className="hover:text-[#C9A24D]">Order Online</Link></li>
            <li><Link href="/catering" className="hover:text-[#C9A24D]">Catering & Events</Link></li>
            <li><Link href="/about" className="hover:text-[#C9A24D]">About Kwality</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-serif text-lg font-semibold text-[#C9A24D] mb-4">
            Policies &amp; Support
          </h4>
          <ul className="space-y-2.5 text-sm text-[#F5EDE2]/85">
            <li><Link href="/privacy-policy" className="hover:text-[#C9A24D]">Privacy Policy</Link></li>
            <li><Link href="/terms-and-conditions" className="hover:text-[#C9A24D]">Terms &amp; Conditions</Link></li>
            <li><Link href="/refund-policy" className="hover:text-[#C9A24D]">Refund / Cancellation Policy</Link></li>
            <li><Link href="/contact" className="hover:text-[#C9A24D]">Contact Us</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="font-serif text-lg font-semibold text-[#C9A24D] mb-4">
            California Avenue
          </h4>
          <ul className="space-y-2.5 text-sm text-[#F5EDE2]/85">
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#C9A24D] shrink-0 mt-0.5" />
              <span>5625 California Ave, Suite 200, Bakersfield, CA 93309</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#C9A24D] shrink-0" />
              <a href="tel:+16614474088" className="hover:text-[#C9A24D]">
                +1 661-447-4088
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C9A24D] shrink-0" />
              <span>Mon–Sun: 11:00 AM – 10:00 PM</span>
            </li>
          </ul>
        </div>

        <div>
          <h4 className="font-serif text-lg font-semibold text-[#C9A24D] mb-4">
            Panama Lane
          </h4>
          <ul className="space-y-2.5 text-sm text-[#F5EDE2]/85">
            <li className="flex items-start gap-2">
              <MapPin className="w-4 h-4 text-[#C9A24D] shrink-0 mt-0.5" />
              <span>3541 Panama Ln #100, Bakersfield, CA 93313</span>
            </li>
            <li className="flex items-center gap-2">
              <Phone className="w-4 h-4 text-[#C9A24D] shrink-0" />
              <a href="tel:+16615011317" className="hover:text-[#C9A24D]">
                +1 661-501-1317
              </a>
            </li>
            <li className="flex items-center gap-2">
              <Clock className="w-4 h-4 text-[#C9A24D] shrink-0" />
              <span>Mon–Sun: 11:00 AM – 10:30 PM</span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:pr-44 2xl:pr-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#F5EDE2]/65">
          <span className="text-center sm:text-left">
            © {new Date().getFullYear()} Kwality Indian Cuisine &amp; Ice Cream — Bakersfield, CA. All rights reserved.
          </span>
          <span className="text-center sm:text-right">
            Powered by{" "}
            <a
              href="https://risings.digital/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold tracking-wide text-[#C9A24D] hover:text-white underline-offset-4 hover:underline transition"
            >
              RISINGS DIGITAL
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
