import type { MetadataRoute } from "next";
import { store } from "@/lib/config";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/checkout", "/order/", "/pay/", "/orders", "/api/"] },
    sitemap: `${store.siteUrl}/sitemap.xml`,
  };
}
