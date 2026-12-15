"use client";

import React from "react";
import Link from "next/link";
import { Heart, Plus } from "lucide-react";
import type { MenuItem } from "@kwality/shared";
import { useCart } from "@/context/CartContext";

export function DishCard({ item }: { item: MenuItem }) {
  const { addToCart, favorites, toggleFavorite } = useCart();
  const isFav = favorites.includes(item.id);

  const handleQuickAdd = () => {
    addToCart({
      menuItem: item,
      quantity: 1,
      unitPrice: item.price,
      variation: item.variations?.[0]?.name,
      addons: [],
      spiceLevel: item.supportsSpiceLevel ? "Medium" : undefined,
    });
  };

  return (
    <div className="group rounded-2xl bg-white border border-[#E7DAC8] shadow-sm hover:shadow-xl transition-all overflow-hidden flex flex-col">
      <div className="relative w-full aspect-[5/4] shrink-0 overflow-hidden bg-[#FAF6F0]">
        <Link href={`/menu/${item.id}`} className="absolute inset-0 block">
          <img
            src={item.image}
            alt={item.name}
            className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-500"
          />
        </Link>
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
          <span
            className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-semibold bg-white/95 shadow-xs ${
              item.isVegetarian ? "text-emerald-800" : "text-[#A81820]"
            }`}
          >
            <span
              className={`w-2 h-2 rounded-full ${
                item.isVegetarian ? "bg-emerald-600" : "bg-[#A81820]"
              }`}
            />
            {item.isVegetarian ? "Veg" : "Non-Veg"}
          </span>
        </div>
        <button
          onClick={() => toggleFavorite(item.id)}
          aria-label="Toggle Favorite"
          className="absolute top-2.5 right-2.5 w-7 h-7 rounded-full bg-white/90 hover:bg-white flex items-center justify-center shadow-xs transition cursor-pointer"
        >
          <Heart
            className={`w-3.5 h-3.5 ${
              isFav ? "fill-[#A81820] text-[#A81820]" : "text-[#6C5B57]"
            }`}
          />
        </button>
      </div>

      <div className="p-4 flex-1 flex flex-col justify-between">
        <div>
          <Link href={`/menu/${item.id}`} className="hover:text-[#A81820]">
            <h3 className="font-serif text-base font-bold text-[#241918] leading-snug">
              {item.name}
            </h3>
          </Link>
          <p className="mt-1 text-xs text-[#6C5B57] line-clamp-2 leading-relaxed">
            {item.description}
          </p>
        </div>

        <div className="mt-3 pt-2.5 border-t border-[#F5EDE2] flex items-center justify-between">
          <span className="font-bold text-[#241918] text-base">
            ${item.price.toFixed(2)}
          </span>
          <button
            onClick={handleQuickAdd}
            aria-label={`Add ${item.name} to cart`}
            className="w-8 h-8 rounded-lg bg-[#A81820] hover:bg-[#881219] text-white flex items-center justify-center shadow-sm transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
