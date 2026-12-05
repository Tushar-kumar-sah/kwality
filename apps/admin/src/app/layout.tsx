import type { Metadata } from "next";
import { Inter, Playfair_Display } from "next/font/google";
import "./globals.css";

const inter = Inter({ subsets: ["latin"], variable: "--font-inter" });
const playfair = Playfair_Display({
  subsets: ["latin"],
  variable: "--font-playfair",
});

export const metadata: Metadata = {
  title: "Kwality Admin Dashboard | Restaurant Management Platform",
  description:
    "Central management dashboard for Kwality Indian Cuisine & Ice Cream (California Ave & Panama Ln, Bakersfield).",
};

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${playfair.variable}`}>
      <body className="min-h-screen antialiased bg-[#FAF6F0] text-[#241918]">
        {children}
      </body>
    </html>
  );
}
