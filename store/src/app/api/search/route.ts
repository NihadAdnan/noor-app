import { searchProducts } from "@/lib/catalog";

export const dynamic = "force-dynamic";

/** Live search suggestions: GET /api/search?q=mat */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.slice(0, 60) ?? "";
  const items = q.trim() ? await searchProducts(q, 6) : [];
  return Response.json(
    items.map((p) => ({ slug: p.slug, title: p.title, price: p.price, image: p.images[0] ?? null })),
    { headers: { "Cache-Control": "no-store" } },
  );
}
