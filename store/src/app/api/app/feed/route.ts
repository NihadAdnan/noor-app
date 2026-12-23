import { getCategories, getHeroCollection, listProducts } from "@/lib/catalog";
import { store } from "@/lib/config";
import { discountPct } from "@/lib/format";

export const dynamic = "force-dynamic";

/**
 * Public feed for the Noor app: GET /api/app/feed
 * The app shows these natively and opens the store's pages for browsing and buying.
 * Only public catalogue data; no customer data.
 */
function baseUrl(req: Request) {
  if (store.siteUrl && !store.siteUrl.includes("localhost")) return store.siteUrl.replace(/\/$/, "");
  const h = req.headers;
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (host) return `${h.get("x-forwarded-proto") ?? "https"}://${host}`;
  return new URL(req.url).origin;
}

export async function GET(req: Request) {
  const base = baseUrl(req);
  const abs = (p: string) => (p.startsWith("http") ? p : `${base}${p}`);
  const [hero, categories, featured, fresh] = await Promise.all([
    getHeroCollection(),
    getCategories(),
    listProducts({ featured: true, inStock: true, limit: 8 }),
    listProducts({ sort: "popular", inStock: true, limit: 12 }),
  ]);
  // Featured first, then best sellers, no duplicates.
  const seen = new Set<number>();
  const products = [...featured, ...fresh].filter((p) => !seen.has(p.id) && seen.add(p.id)).slice(0, 12);
  const catById = new Map(categories.map((c) => [c.id, c]));

  const body = {
    store: { name: store.name, url: base, tagline: store.tagline, freeDeliveryFrom: 2500 },
    hero: hero
      ? {
          title: hero.title,
          eyebrow: hero.eyebrow,
          subtitle: hero.subtitle,
          image: hero.image ? abs(hero.image) : null,
          url: abs(`/collection/${hero.slug}`),
        }
      : null,
    categories: categories.map((c) => ({ slug: c.slug, name: c.name, icon: c.icon, url: abs(`/c/${c.slug}`) })),
    products: products.map((p) => {
      const minSize = p.sizes.length ? p.sizes.reduce((a, b) => (b.price < a.price ? b : a)) : null;
      const price = minSize ? minSize.price : p.price;
      const compareAt = minSize ? (minSize.compareAt ?? null) : p.compareAt;
      return {
        id: p.id,
        title: p.title,
        category: catById.get(p.categoryId)?.slug ?? "",
        price,
        fromPrice: p.sizes.length > 1,
        compareAt,
        discountPct: discountPct(price, compareAt),
        rating: p.rating,
        image: p.images[0] ? abs(p.images[0]) : null,
        url: abs(`/p/${p.slug}`),
      };
    }),
    updatedAt: new Date().toISOString(),
  };

  return Response.json(body, {
    headers: {
      "Access-Control-Allow-Origin": "*",
      // Phones may reuse it for 5 minutes; the app also keeps its own copy for offline use.
      "Cache-Control": "public, max-age=300",
    },
  });
}
