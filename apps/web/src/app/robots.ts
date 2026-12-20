import type { MetadataRoute } from "next";
import { KWALITY_SITE_URL } from "@kwality/shared";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/api/"],
    },
    sitemap: `${KWALITY_SITE_URL}/sitemap.xml`,
  };
}
