import React, { Suspense } from "react";
import type { Metadata } from "next";
import { INITIAL_DB, KWALITY_SITE_URL, type BranchId, type MenuItem } from "@kwality/shared";
import { prisma } from "@kwality/shared/prisma";
import { MenuClient } from "@/components/MenuClient";

export const revalidate = 60;

export const metadata: Metadata = {
  title: "Full Menu — 157 Indian Dishes & Ice Creams | Kwality Bakersfield",
  description:
    "Browse 157 authentic Indian dishes including chaats, dosas, Indo-Chinese, tandoori, curries, biryanis, naan, kulfi, falooda, and artisanal ice creams in Bakersfield, CA.",
  alternates: { canonical: `${KWALITY_SITE_URL}/menu` },
  openGraph: {
    title: "Full Menu | Kwality Indian Cuisine & Ice Cream — Bakersfield, CA",
    description:
      "Explore curries, biryanis, dosas, chaats, tandoori, and artisanal ice creams. Order online for pickup or local delivery.",
    url: `${KWALITY_SITE_URL}/menu`,
    images: [{ url: "/images/biryani.jpg", alt: "Kwality Indian Cuisine Menu" }],
  },
};

async function loadInitialMenuItems(): Promise<MenuItem[]> {
  try {
    const dbItems = await prisma.menuItem.findMany();
    if (dbItems.length > 0) {
      return dbItems.map((m) => ({
        id: m.id,
        name: m.name,
        description: m.description,
        price: m.price,
        category: m.category,
        section: (m.section === "ice-cream" ? "ice-cream" : "indian") as MenuItem["section"],
        isVegetarian: m.isVegetarian,
        supportsSpiceLevel: m.supportsSpiceLevel,
        popular: m.popular,
        special: m.special,
        image: m.image,
        variations: (m.variations as unknown as MenuItem["variations"]) ?? undefined,
        addons: (m.addons as unknown as MenuItem["addons"]) ?? undefined,
        availableBranches: m.availableBranches as BranchId[],
      }));
    }
  } catch {
    // Fall back to shared catalog during offline/build environments
  }
  return INITIAL_DB.menuItems;
}

export default async function MenuPage() {
  const initialItems = await loadInitialMenuItems();

  return (
    <Suspense
      fallback={
        <div className="max-w-7xl mx-auto px-4 py-16 text-center text-sm text-[#6C5B57]">
          Loading Kwality Menu...
        </div>
      }
    >
      <MenuClient initialItems={initialItems} />
    </Suspense>
  );
}
