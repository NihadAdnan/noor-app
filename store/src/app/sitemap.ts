import type { MetadataRoute } from "next";
import { getCategories, getLiveCollections, listProducts } from "@/lib/catalog";
import { store } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const u = (p: string) => `${store.siteUrl}${p}`;
  return [
    { url: u("/"), changeFrequency: "daily", priority: 1 },
    { url: u("/categories"), changeFrequency: "weekly" },
    ...(await getCategories()).map((c) => ({ url: u(`/c/${c.slug}`), changeFrequency: "daily" as const, priority: 0.8 })),
    ...(await getLiveCollections()).map((c) => ({ url: u(`/collection/${c.slug}`), changeFrequency: "daily" as const })),
    ...(await listProducts({ limit: 5000 })).map((p) => ({ url: u(`/p/${p.slug}`), lastModified: p.createdAt, priority: 0.7 })),
    ...["shipping", "privacy", "about", "contact"].map((p) => ({ url: u(`/${p}`), changeFrequency: "yearly" as const })),
  ];
}
