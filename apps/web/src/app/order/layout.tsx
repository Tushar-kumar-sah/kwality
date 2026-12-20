import type { Metadata } from "next";
import React from "react";
import { KWALITY_SITE_URL } from "@kwality/shared";

export const metadata: Metadata = {
  title: "Order Online & Track Order | Kwality Indian Cuisine & Ice Cream",
  description:
    "Order authentic Indian cuisine, dosas, biryani, and artisanal ice creams online for pickup (20–25 min) or local delivery (30–40 min) in Bakersfield, CA.",
  alternates: { canonical: `${KWALITY_SITE_URL}/order` },
  openGraph: {
    title: "Order Online | Kwality Indian Cuisine & Ice Cream — Bakersfield, CA",
    description:
      "Fast pickup & local delivery from our California Ave and Panama Ln branches. Secure Stripe Checkout.",
    url: `${KWALITY_SITE_URL}/order`,
  },
};

export default function OrderLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
