import React from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { INITIAL_DB, KWALITY_SITE_URL } from "@kwality/shared";
import { DishDetailClient } from "@/components/DishDetailClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const item = INITIAL_DB.menuItems.find((m) => m.id === id);

  if (!item) {
    return {
      title: "Dish Not Found | Kwality Indian Cuisine & Ice Cream",
      robots: { index: false, follow: false },
    };
  }

  const title = `${item.name} ($${item.price.toFixed(2)}) | Kwality Bakersfield`;
  const description = `${item.description} Order ${item.name} online from Kwality Indian Cuisine & Ice Cream in Bakersfield, CA for pickup or local delivery.`;
  const canonicalUrl = `${KWALITY_SITE_URL}/menu/${item.id}`;

  return {
    title,
    description,
    alternates: { canonical: canonicalUrl },
    openGraph: {
      title,
      description,
      url: canonicalUrl,
      images: [
        {
          url: item.image,
          alt: item.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [item.image],
    },
  };
}

export default async function DishDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const item = INITIAL_DB.menuItems.find((m) => m.id === id);

  if (!item) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-20 text-center">
        <h1 className="font-serif text-3xl font-bold text-[#241918]">
          Dish not found
        </h1>
        <Link
          href="/menu"
          className="inline-block mt-4 rounded-full bg-[#A81820] text-white px-6 py-2.5 text-sm font-semibold"
        >
          Back to Menu
        </Link>
      </div>
    );
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "MenuItem",
    name: item.name,
    description: item.description,
    image: `${KWALITY_SITE_URL}${item.image}`,
    offers: {
      "@type": "Offer",
      price: item.price.toFixed(2),
      priceCurrency: "USD",
      availability: "https://schema.org/InStock",
    },
    suitableForDiet: item.isVegetarian
      ? "https://schema.org/VegetarianDiet"
      : undefined,
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <DishDetailClient item={item} />
    </>
  );
}
