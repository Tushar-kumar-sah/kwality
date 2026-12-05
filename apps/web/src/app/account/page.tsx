"use client";

import React, { useState } from "react";
import Link from "next/link";
import { User, Heart, ShoppingBag } from "lucide-react";
import { INITIAL_DB } from "@kwality/shared";
import { useCart } from "@/context/CartContext";

export default function AccountPage() {
  const { favorites } = useCart();
  const [signedIn, setSignedIn] = useState(false);
  const [email, setEmail] = useState("aarav.patel@example.com");

  const favItems = INITIAL_DB.menuItems.filter((m) => favorites.includes(m.id));

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-12 space-y-8">
      <div className="rounded-3xl bg-white border border-[#E7DAC8] p-6 sm:p-8 shadow-sm">
        {!signedIn ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setSignedIn(true);
            }}
            className="max-w-md mx-auto space-y-4 text-center"
          >
            <User className="w-10 h-10 text-[#A81820] mx-auto" />
            <h1 className="font-serif text-3xl font-bold text-[#241918]">
              Customer Sign In
            </h1>
            <p className="text-xs text-[#6C5B57]">
              Access saved addresses, order history, and favorite dishes.
            </p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-xl border border-[#E7DAC8] px-4 py-2.5 text-sm"
            />
            <button
              type="submit"
              className="w-full rounded-full bg-[#A81820] text-white py-3 text-sm font-semibold cursor-pointer"
            >
              Sign In / Send OTP
            </button>
          </form>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#241918]">
                Welcome back, Aarav Patel
              </h1>
              <p className="text-xs text-[#6C5B57]">{email}</p>
            </div>
            <button
              onClick={() => setSignedIn(false)}
              className="rounded-full border border-[#E7DAC8] px-4 py-2 text-xs font-semibold cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
          <h2 className="font-serif text-xl font-bold text-[#241918] flex items-center gap-2 mb-4">
            <Heart className="w-5 h-5 text-[#A81820]" />
            <span>Favorite Dishes ({favItems.length})</span>
          </h2>
          <div className="space-y-3">
            {favItems.map((item) => (
              <Link
                key={item.id}
                href={`/menu/${item.id}`}
                className="flex items-center justify-between p-3 rounded-xl bg-[#FAF6F0] hover:bg-[#F5EDE2] transition"
              >
                <span className="text-sm font-semibold text-[#241918]">
                  {item.name}
                </span>
                <span className="text-sm font-bold text-[#A81820]">
                  ${item.price.toFixed(2)}
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-white border border-[#E7DAC8] p-6">
          <h2 className="font-serif text-xl font-bold text-[#241918] flex items-center gap-2 mb-4">
            <ShoppingBag className="w-5 h-5 text-[#A81820]" />
            <span>Recent Orders</span>
          </h2>
          <div className="space-y-3">
            {INITIAL_DB.orders.slice(0, 2).map((ord) => (
              <div
                key={ord.id}
                className="p-3 rounded-xl bg-[#FAF6F0] flex items-center justify-between text-xs"
              >
                <div>
                  <strong className="text-[#241918]">
                    Order #{ord.orderNumber}
                  </strong>
                  <div className="text-[#6C5B57]">{ord.orderType}</div>
                </div>
                <span className="font-bold text-[#A81820]">
                  ${ord.total.toFixed(2)}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
