"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Plus,
  Minus,
  Heart,
  Flame,
  ShoppingBag,
  Check,
  AlertCircle,
  Info,
} from "lucide-react";
import {
  ALLERGEN_DISCLAIMER,
  ICE_CREAM_FLAVORS,
  getIceCreamFlavorRule,
  type MenuItem,
  type SpiceLevel,
} from "@kwality/shared";
import { MenuDishImage } from "@/components/MenuDishImage";
import { useCart } from "@/context/CartContext";

const SPICE_LEVELS: SpiceLevel[] = ["Mild", "Medium", "Hot", "Extra Hot"];

export function DishDetailClient({ item }: { item: MenuItem }) {
  const { addToCart, favorites, toggleFavorite } = useCart();
  const flavorRule = getIceCreamFlavorRule(item.id);

  const [selectedVariation, setSelectedVariation] = useState(
    item.variations?.[0]?.id ?? ""
  );
  const [selectedFlavors, setSelectedFlavors] = useState<string[]>([]);
  const [selectedAddons, setSelectedAddons] = useState<string[]>([]);
  const [spiceLevel, setSpiceLevel] = useState<SpiceLevel>("Medium");
  const [quantity, setQuantity] = useState(1);
  const [instructions, setInstructions] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const [addedToCart, setAddedToCart] = useState(false);

  const variationObj = item.variations?.find((v) => v.id === selectedVariation);
  const addonsTotal = (item.addons ?? [])
    .filter((a) => selectedAddons.includes(a.name))
    .reduce((sum, a) => sum + a.price, 0);
  const unitPrice = item.price + (variationObj?.priceDelta ?? 0) + addonsTotal;
  const isFav = favorites.includes(item.id);

  const toggleFlavor = (flavorName: string) => {
    if (!flavorRule) return;
    setValidationError(null);
    setSelectedFlavors((prev) => {
      if (flavorRule.max === 1) {
        return [flavorName];
      }
      if (prev.includes(flavorName)) {
        return prev.filter((f) => f !== flavorName);
      }
      if (prev.length >= flavorRule.max) {
        return [...prev.slice(1), flavorName];
      }
      return [...prev, flavorName];
    });
  };

  const toggleAddon = (name: string) => {
    setSelectedAddons((prev) =>
      prev.includes(name) ? prev.filter((x) => x !== name) : [...prev, name]
    );
  };

  const handleAdd = () => {
    if (flavorRule && selectedFlavors.length < flavorRule.min) {
      setValidationError(
        `Please choose ${
          flavorRule.max === 1 ? "a flavor" : `1 to ${flavorRule.max} flavors`
        } before adding ${item.name} to your cart.`
      );
      return;
    }

    setValidationError(null);
    const variationLabel = flavorRule
      ? `${flavorRule.max === 1 ? "Flavor" : "Flavors"}: ${selectedFlavors.join(", ")}`
      : variationObj?.name;

    addToCart({
      menuItem: item,
      quantity,
      unitPrice,
      variation: variationLabel,
      addons: selectedAddons,
      spiceLevel: item.supportsSpiceLevel ? spiceLevel : undefined,
      specialInstructions: instructions.trim() || undefined,
    });
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 1200);
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-10 animate-menu-section-open">
      <Link
        href="/menu"
        className="inline-flex items-center gap-1.5 text-sm font-medium text-[#6C5B57] hover:text-[#A81820] active:scale-95 transition-all mb-6"
      >
        <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        <span>Back to Menu</span>
      </Link>

      <div className="rounded-3xl bg-white border border-[#E7DAC8] shadow-md overflow-hidden grid grid-cols-1 md:grid-cols-2">
        <div className="relative w-full aspect-[5/4] md:aspect-auto md:min-h-[360px] flex items-center justify-center bg-[#FAF6F0]">
          <MenuDishImage
            src={item.image}
            alt={item.name}
            eager
            className="w-full h-full max-h-[440px] object-contain animate-dish-detail-photo"
          />
          <button
            type="button"
            onClick={() => toggleFavorite(item.id)}
            aria-label={isFav ? `Remove ${item.name} from favorites` : `Save ${item.name} to favorites`}
            aria-pressed={isFav}
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/90 active:scale-90 flex items-center justify-center shadow-md transition-transform cursor-pointer"
          >
            <Heart
              className={`w-5 h-5 transition-transform ${
                isFav ? "fill-[#A81820] text-[#A81820] scale-110" : "text-[#6C5B57]"
              }`}
              aria-hidden="true"
            />
          </button>
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span className="rounded-full bg-[#FAF6F0] border border-[#E7DAC8] px-3 py-0.5 text-[#6C5B57]">
                {item.category}
              </span>
              <span
                className={`rounded-full px-3 py-0.5 ${
                  item.isVegetarian
                    ? "bg-emerald-50 text-emerald-800"
                    : "bg-red-50 text-[#A81820]"
                }`}
              >
                {item.isVegetarian ? "Vegetarian" : "Non-Vegetarian"}
              </span>
            </div>

            <div className="mt-3 flex items-start justify-between gap-4">
              <h1 className="font-serif text-3xl font-bold text-[#241918]">
                {item.name}
              </h1>
              <span className="font-bold text-2xl text-[#A81820] shrink-0">
                ${unitPrice.toFixed(2)}
              </span>
            </div>

            <p className="mt-3 text-sm text-[#6C5B57] leading-relaxed">
              {item.description}
            </p>

            {/* Required Ice Cream Flavor Selection */}
            {flavorRule && (
              <div className="mt-6 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#241918]">
                    {flavorRule.label}
                  </h2>
                  <span className="text-[11px] font-semibold text-[#A81820]">
                    {selectedFlavors.length}/{flavorRule.max} chosen
                  </span>
                </div>
                <p className="text-xs text-[#6C5B57]">{flavorRule.helperText}</p>
                <div
                  role="group"
                  aria-label={flavorRule.label}
                  className="grid grid-cols-2 gap-2 pt-1"
                >
                  {ICE_CREAM_FLAVORS.map((flavor) => {
                    const selected = selectedFlavors.includes(flavor.name);
                    return (
                      <button
                        key={flavor.id}
                        type="button"
                        disabled={!flavor.available}
                        aria-pressed={selected}
                        onClick={() => toggleFlavor(flavor.name)}
                        className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left transition cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                          selected
                            ? "border-[#A81820] bg-[#A81820] text-white shadow-xs"
                            : "border-[#E7DAC8] bg-white text-[#241918] hover:border-[#A81820]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span>{flavor.name}</span>
                          {selected && <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />}
                        </div>
                        {!flavor.available && (
                          <div className="text-[10px] opacity-80">Sold out today</div>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Variations */}
            {item.variations && item.variations.length > 0 && (
              <div className="mt-6">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#241918] mb-2">
                  Select Size / Style
                </h2>
                <div role="radiogroup" aria-label="Select size or style" className="grid grid-cols-2 gap-2">
                  {item.variations.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      role="radio"
                      aria-checked={selectedVariation === v.id}
                      onClick={() => setSelectedVariation(v.id)}
                      className={`rounded-xl border px-3 py-2 text-xs font-semibold text-left transition cursor-pointer ${
                        selectedVariation === v.id
                          ? "border-[#A81820] bg-[#FAF6F0] text-[#A81820]"
                          : "border-[#E7DAC8] text-[#241918]"
                      }`}
                    >
                      <div>{v.name}</div>
                      {v.priceDelta > 0 && (
                        <div className="text-[11px] text-[#6C5B57]">
                          +${v.priceDelta.toFixed(2)}
                        </div>
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Spice Level */}
            {item.supportsSpiceLevel && (
              <div className="mt-5">
                <div className="flex items-center justify-between gap-2 mb-2">
                  <h2 className="text-xs font-bold uppercase tracking-wider text-[#241918] flex items-center gap-1">
                    <Flame className="w-3.5 h-3.5 text-[#A81820]" aria-hidden="true" />
                    <span>Spice Preference</span>
                  </h2>
                  <span className="text-[11px] text-[#6C5B57]">Default: Medium</span>
                </div>
                <div role="radiogroup" aria-label="Spice level" className="grid grid-cols-4 gap-2">
                  {SPICE_LEVELS.map((lvl) => (
                    <button
                      key={lvl}
                      type="button"
                      role="radio"
                      aria-checked={spiceLevel === lvl}
                      onClick={() => setSpiceLevel(lvl)}
                      className={`rounded-xl border py-2 text-xs font-semibold transition cursor-pointer ${
                        spiceLevel === lvl
                          ? "bg-[#A81820] border-[#A81820] text-white"
                          : "border-[#E7DAC8] text-[#241918] hover:border-[#A81820]"
                      }`}
                    >
                      {lvl}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Add-ons */}
            {item.addons && item.addons.length > 0 && (
              <div className="mt-5">
                <h2 className="text-xs font-bold uppercase tracking-wider text-[#241918] mb-2">
                  Recommended Add-ons (Optional)
                </h2>
                <div className="space-y-2">
                  {item.addons.map((addon) => {
                    const checked = selectedAddons.includes(addon.name);
                    return (
                      <label
                        key={addon.id}
                        className="flex items-center justify-between rounded-xl border border-[#E7DAC8] px-3.5 py-2 text-xs cursor-pointer hover:bg-[#FAF6F0]"
                      >
                        <span className="flex items-center gap-2 font-medium text-[#241918]">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleAddon(addon.name)}
                            className="accent-[#A81820]"
                          />
                          {addon.name}
                        </span>
                        <span className="font-semibold text-[#6C5B57]">
                          +${addon.price.toFixed(2)}
                        </span>
                      </label>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Special Instructions */}
            <div className="mt-5">
              <label
                htmlFor="dish-special-instructions"
                className="block text-xs font-bold uppercase tracking-wider text-[#241918] mb-1.5"
              >
                Special Instructions (Optional)
              </label>
              <input
                id="dish-special-instructions"
                type="text"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
                placeholder="No cilantro, extra crispy, dressing on the side..."
                className="w-full rounded-xl border border-[#E7DAC8] px-3.5 py-2 text-xs focus:outline-none focus:border-[#A81820]"
              />
            </div>

            <div className="mt-4 rounded-xl bg-[#FDFBF7] border border-[#E7DAC8] px-3.5 py-2.5 flex items-start gap-2 text-[11px] text-[#5C4B47]">
              <Info className="w-3.5 h-3.5 text-[#A81820] shrink-0 mt-0.5" aria-hidden="true" />
              <p>{ALLERGEN_DISCLAIMER}</p>
            </div>
          </div>

          <div className="space-y-3 pt-4 border-t border-[#F5EDE2]">
            {validationError && (
              <div
                role="alert"
                className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2 text-xs font-medium text-[#881219] flex items-center gap-2"
              >
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{validationError}</span>
              </div>
            )}

            <div className="flex items-center gap-4">
              <div className="inline-flex items-center gap-3 rounded-full border border-[#E7DAC8] px-3 py-2">
                <button
                  type="button"
                  aria-label={`Decrease ${item.name} quantity`}
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-0.5 hover:text-[#A81820] cursor-pointer"
                >
                  <Minus className="w-4 h-4" aria-hidden="true" />
                </button>
                <span aria-live="polite" className="text-sm font-bold w-5 text-center">
                  {quantity}
                </span>
                <button
                  type="button"
                  aria-label={`Increase ${item.name} quantity`}
                  onClick={() => setQuantity((q) => q + 1)}
                  className="p-0.5 hover:text-[#A81820] cursor-pointer"
                >
                  <Plus className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleAdd}
                className={`flex-1 inline-flex items-center justify-center gap-2 rounded-full text-white py-3.5 text-sm font-semibold shadow-md transition-all duration-200 active:scale-95 cursor-pointer ${
                  addedToCart
                    ? "bg-emerald-700 scale-[1.02]"
                    : "bg-[#A81820] hover:bg-[#881219]"
                }`}
              >
                {addedToCart ? (
                  <>
                    <Check className="w-4 h-4" aria-hidden="true" />
                    <span>Added to Cart — ${(unitPrice * quantity).toFixed(2)}</span>
                  </>
                ) : (
                  <>
                    <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                    <span>Add to Cart — ${(unitPrice * quantity).toFixed(2)}</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
