import type { Metadata } from "next";
import React from "react";
import { KWALITY_SITE_URL } from "@kwality/shared";

export const metadata: Metadata = {
  title: "Contact Us | Kwality Indian Cuisine & Ice Cream — Bakersfield, CA",
  description:
    "Contact our California Ave or Panama Ln branches in Bakersfield for catering inquiries, group dining, feedback, or order assistance.",
  alternates: { canonical: `${KWALITY_SITE_URL}/contact` },
};

export default function ContactLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
