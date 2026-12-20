import type { MetadataRoute } from "next";
import { INITIAL_DB, KWALITY_SITE_URL } from "@kwality/shared";

export default function sitemap(): MetadataRoute.Sitemap {
  const staticRoutes = [
    "",
    "/menu",
    "/order",
    "/locations",
    "/catering",
    "/about",
    "/contact",
    "/dine-in",
    "/takeout",
    "/delivery",
    "/ice-cream",
    "/privacy-policy",
    "/terms-and-conditions",
    "/refund-policy",
  ];

  const now = new Date();
  return [
    ...staticRoutes.map((route) => ({
      url: `${KWALITY_SITE_URL}${route}`,
      lastModified: now,
      changeFrequency: route === "/menu" || route === "" ? ("weekly" as const) : ("monthly" as const),
      priority: route === "" ? 1 : route === "/menu" || route === "/order" ? 0.9 : 0.7,
    })),
    ...INITIAL_DB.menuItems.map((item) => ({
      url: `${KWALITY_SITE_URL}/menu/${item.id}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
