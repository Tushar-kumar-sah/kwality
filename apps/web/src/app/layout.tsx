import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { SiteShell } from "@/components/SiteShell";

const dmSans = localFont({
  src: "./fonts/dm-sans.woff2",
  weight: "400 700",
  display: "swap",
  variable: "--font-inter",
});
const fraunces = localFont({
  src: "./fonts/fraunces.woff2",
  weight: "600 800",
  display: "swap",
  variable: "--font-playfair",
});

const siteUrl =
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL
    ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
    : process.env.VERCEL_URL
    ? `https://${process.env.VERCEL_URL}`
    : "https://www.kwalitybakersfield.com");

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: "Kwality Indian Cuisine & Ice Cream | Bakersfield, CA",
  description:
    "Authentic Indian Cuisine, Tandoori, Biryani, Artisanal Ice Creams, Kulfi & Falooda in Bakersfield, CA. Order online for pickup or delivery.",
  alternates: { canonical: "https://www.kwalitybakersfield.com" },
  openGraph: {
    type: "website",
    title: "Kwality Indian Cuisine & Ice Cream | Bakersfield, CA",
    description:
      "Authentic Indian Cuisine, Tandoori, Biryani, Artisanal Ice Creams, Kulfi & Falooda. Order online for pickup, delivery & catering.",
    siteName: "Kwality Indian Cuisine & Ice Cream",
    images: [
      {
        url: "/images/og-thumbnail.jpg",
        width: 1200,
        height: 630,
        alt: "Kwality Indian Cuisine & Ice Cream — Bakersfield, CA",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Kwality Indian Cuisine & Ice Cream | Bakersfield, CA",
    description:
      "Authentic Indian Cuisine, Tandoori, Biryani, Artisanal Ice Creams, Kulfi & Falooda in Bakersfield, CA.",
    images: ["/images/og-thumbnail.jpg"],
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${dmSans.variable} ${fraunces.variable}`}>
      <body className="min-h-screen flex flex-col antialiased">
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
