import type { Metadata } from "next";
import React from "react";
import { KWALITY_SITE_URL } from "@kwality/shared";

export const metadata: Metadata = {
  title: "Dine-In & Table Requests | Kwality Bakersfield",
  description:
    "Visit Kwality Indian Cuisine & Ice Cream on California Ave or Panama Ln in Bakersfield for family dining, fresh tandoori platters, and handcrafted kulfi.",
  alternates: { canonical: `${KWALITY_SITE_URL}/dine-in` },
};

export default function DineInLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
