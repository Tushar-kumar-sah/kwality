import type { Metadata } from "next";
import React from "react";
import { KWALITY_SITE_URL } from "@kwality/shared";

export const metadata: Metadata = {
  title: "Indian Catering & Events | Kwality Bakersfield",
  description:
    "Full-service Indian wedding, corporate, and party catering in Bakersfield & Kern County with live chaat counters and Kwality Kulfi & Ice Cream bars.",
  alternates: { canonical: `${KWALITY_SITE_URL}/catering` },
};

export default function CateringLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
