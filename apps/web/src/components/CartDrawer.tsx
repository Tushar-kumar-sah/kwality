"use client";

import React from "react";
import Link from "next/link";
import { X, Plus, Minus, Trash2, ShoppingBag, ArrowRight } from "lucide-react";
import { useCart } from "@/context/CartContext";

export function CartDrawer() {
  const {
    items,
    subtotal,
    isDrawerOpen,
    setDrawerOpen,
    updateQty,
    removeItem,
    branchId,
    orderType,
    setOrderType,
  } = useCart();

  if (!isDrawerOpen) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-xs"
    >
      <div className="w-full max-w-md bg-[#FAF6F0] h-full shadow-2xl flex flex-col border-l border-[#E7DAC8]">
        <div className="px-6 py-4 bg-[#5E0D16] text-white flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-[#C9A24D]" />
            <h2 className="font-serif text-xl font-bold">Your Order</h2>
          </div>
          <button
            onClick={() => setDrawerOpen(false)}
            aria-label="Close Cart"
            className="p-1.5 rounded-full hover:bg-white/15 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Branch + Order Type */}
        <div className="px-6 py-3 bg-[#F5EDE2] border-b border-[#E7DAC8] flex items-center justify-between text-xs">
          <span className="font-medium text-[#241918]">
            Branch:{" "}
            <strong className="text-[#A81820]">
              {branchId === "california-ave" ? "California Ave" : "Panama Lane"}
            </strong>
          </span>
          <div
            role="radiogroup"
            aria-label="Order fulfillment type"
            className="inline-flex rounded-full bg-white p-0.5 border border-[#E7DAC8]"
          >
            {(["DELIVERY", "PICKUP"] as const).map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={orderType === t}
                onClick={() => setOrderType(t)}
                className={`px-3 py-1 rounded-full font-semibold transition cursor-pointer ${
                  orderType === t
                    ? "bg-[#A81820] text-white"
                    : "text-[#6C5B57] hover:text-[#241918]"
                }`}
              >
                {t === "DELIVERY" ? "Delivery" : "Pickup"}
              </button>
            ))}
          </div>
        </div>

        {/* Cart Items */}
        <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
          {items.length === 0 ? (
            <div className="text-center py-16">
              <ShoppingBag className="w-12 h-12 mx-auto text-[#C9A24D] opacity-60 mb-3" />
              <p className="font-serif text-lg text-[#241918]">
                Your cart is empty
              </p>
              <p className="text-sm text-[#6C5B57] mt-1">
                Explore authentic curries, biryanis, and artisanal ice creams.
              </p>
              <Link
                href="/menu"
                onClick={() => setDrawerOpen(false)}
                className="inline-block mt-5 rounded-full bg-[#A81820] text-white px-6 py-2.5 text-sm font-semibold hover:bg-[#881219] transition"
              >
                Browse Menu
              </Link>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.key}
                className="rounded-xl bg-white p-4 border border-[#E7DAC8] shadow-xs flex gap-3"
              >
                <img
                  src={item.menuItem.image}
                  alt={item.menuItem.name}
                  className="w-16 h-16 rounded-lg object-cover shrink-0"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <h4 className="font-semibold text-sm text-[#241918] truncate">
                      {item.menuItem.name}
                    </h4>
                    <button
                      type="button"
                      onClick={() => removeItem(item.key)}
                      aria-label={`Remove ${item.menuItem.name} from cart`}
                      className="text-[#6C5B57] hover:text-[#A81820] cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                  <p className="text-xs text-[#6C5B57] mt-0.5">
                    {[
                      item.variation,
                      item.spiceLevel ? `Spice: ${item.spiceLevel}` : null,
                      item.addons.length > 0 ? `+ ${item.addons.join(", ")}` : null,
                    ]
                      .filter(Boolean)
                      .join(" • ")}
                  </p>
                  {item.specialInstructions && (
                    <p className="text-xs italic text-[#881219] mt-0.5">
                      &ldquo;{item.specialInstructions}&rdquo;
                    </p>
                  )}
                  <div className="mt-2.5 flex items-center justify-between">
                    <div className="inline-flex items-center gap-2 rounded-full border border-[#E7DAC8] px-2 py-0.5">
                      <button
                        type="button"
                        aria-label={`Decrease ${item.menuItem.name} quantity`}
                        onClick={() => updateQty(item.key, -1)}
                        className="p-0.5 hover:text-[#A81820] cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <span aria-live="polite" className="text-xs font-semibold w-4 text-center">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${item.menuItem.name} quantity`}
                        onClick={() => updateQty(item.key, 1)}
                        className="p-0.5 hover:text-[#A81820] cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                    <span className="text-sm font-bold text-[#A81820]">
                      ${(item.unitPrice * item.quantity).toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="p-6 bg-white border-t border-[#E7DAC8] space-y-3">
            <div className="flex items-center justify-between text-sm">
              <span className="text-[#6C5B57]">Subtotal</span>
              <span className="font-bold text-[#241918]">
                ${subtotal.toFixed(2)}
              </span>
            </div>
            <p className="text-xs text-[#6C5B57]">
              Taxes, delivery fees & promo codes calculated at checkout.
            </p>
            <Link
              href="/order"
              onClick={() => setDrawerOpen(false)}
              className="w-full inline-flex items-center justify-center gap-2 rounded-full bg-[#A81820] hover:bg-[#881219] text-white py-3 text-sm font-semibold shadow-md transition"
            >
              <span>Proceed to Checkout</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
