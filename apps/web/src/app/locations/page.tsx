import React from "react";
import Link from "next/link";
import { MapPin, Phone, Clock, ExternalLink, Truck, ShoppingBag } from "lucide-react";
import { INITIAL_DB } from "@kwality/shared";

export default function LocationsPage() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-12 space-y-10">
      <div className="text-center max-w-2xl mx-auto">
        <span className="text-xs uppercase tracking-[0.2em] font-semibold text-[#A81820]">
          Bakersfield, California
        </span>
        <h1 className="mt-2 font-serif text-3xl sm:text-5xl font-bold text-[#241918]">
          Our Locations
        </h1>
        <p className="mt-3 text-sm text-[#6C5B57]">
          Two convenient Bakersfield restaurants serving authentic Indian
          cuisine and handcrafted Kwality ice creams for dine-in, pickup, and
          local delivery.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {INITIAL_DB.branches.map((branch) => (
          <div
            key={branch.id}
            className="rounded-3xl bg-white border border-[#E7DAC8] shadow-md overflow-hidden flex flex-col"
          >
            <div className="h-60 relative overflow-hidden">
              <img
                src={branch.image}
                alt={branch.name}
                className="w-full h-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent" />
              <div className="absolute bottom-4 left-6 text-white">
                <h2 className="font-serif text-2xl font-bold">{branch.name}</h2>
                <p className="text-xs text-[#F5EDE2]/90">
                  {branch.cityStateZip}
                </p>
              </div>
            </div>

            <div className="p-6 sm:p-8 space-y-5 flex-1 flex flex-col justify-between">
              <div className="space-y-3 text-sm">
                <div className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#A81820] shrink-0 mt-1" />
                  <div>
                    <strong className="block text-[#241918]">Address</strong>
                    <span className="text-[#6C5B57]">
                      {branch.address}, {branch.cityStateZip}
                    </span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Phone className="w-4 h-4 text-[#A81820] shrink-0 mt-1" />
                  <div>
                    <strong className="block text-[#241918]">Phone</strong>
                    <a
                      href={`tel:${branch.phone}`}
                      className="text-[#A81820] font-medium hover:underline"
                    >
                      {branch.phone}
                    </a>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#A81820] shrink-0 mt-1" />
                  <div>
                    <strong className="block text-[#241918]">
                      Operating Hours
                    </strong>
                    <span className="text-[#6C5B57]">{branch.hours}</span>
                  </div>
                </div>
                <div className="flex items-start gap-3">
                  <Truck className="w-4 h-4 text-[#A81820] shrink-0 mt-1" />
                  <div>
                    <strong className="block text-[#241918]">
                      Delivery Coverage
                    </strong>
                    <span className="text-[#6C5B57]">
                      Up to {branch.deliveryRadiusMiles} miles • $
                      {branch.deliveryFee.toFixed(2)} delivery fee
                    </span>
                  </div>
                </div>
              </div>

              <div className="pt-5 border-t border-[#F5EDE2] space-y-3">
                <div className="flex flex-wrap gap-3">
                  <Link
                    href={`/order?branch=${branch.id}`}
                    className="inline-flex items-center gap-1.5 rounded-full bg-[#A81820] hover:bg-[#881219] text-white px-5 py-2.5 text-xs font-semibold transition"
                  >
                    <ShoppingBag className="w-3.5 h-3.5" />
                    <span>Order Pickup / Delivery</span>
                  </Link>
                  <a
                    href={branch.mapsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full border border-[#E7DAC8] hover:border-[#A81820] text-[#241918] px-5 py-2.5 text-xs font-semibold transition"
                  >
                    <span>Google Maps Directions</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                <div className="flex items-center gap-2 text-xs text-[#6C5B57]">
                  <span>Also on:</span>
                  <a
                    href={branch.uberEatsUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#241918] hover:text-[#A81820] underline"
                  >
                    Uber Eats
                  </a>
                  <span>•</span>
                  <a
                    href={branch.doordashUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-[#241918] hover:text-[#A81820] underline"
                  >
                    DoorDash
                  </a>
                </div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
