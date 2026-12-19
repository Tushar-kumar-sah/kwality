import type { Metadata, Viewport } from "next";
import { PwaRegistrar } from "@/components/PwaRegistrar";
import { RiderSessionProvider } from "@/hooks/useRiderSession";
import { THEME, THEME_CSS_VARS } from "@/theme/tokens";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kwality Rider — Bakersfield Delivery Partner",
  description:
    "Mobile-first delivery partner app & live dispatch console for Kwality Indian Cuisine & Ice Cream (California Ave & Panama Ln, Bakersfield, CA).",
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "Kwality Rider",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: THEME.brand.maroon,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" style={THEME_CSS_VARS as React.CSSProperties}>
      <body className="min-h-screen antialiased">
        <PwaRegistrar />
        <RiderSessionProvider>{children}</RiderSessionProvider>
      </body>
    </html>
  );
}
