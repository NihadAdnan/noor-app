import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { ProductCard, ProductGrid } from "@/components/product-card";
import { SearchBox } from "@/components/search-box";
import { SortBar } from "@/components/sort-bar";
import { getCategories, listProducts, searchProducts, type SortKey } from "@/lib/catalog";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function SearchPage({ searchParams }: PageProps<"/search">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.slice(0, 80) : "";
  const sort = (typeof sp.sort === "string" ? sp.sort : "popular") as SortKey;
  const categories = await getCategories();
  const iconFor = new Map(categories.map((c) => [c.id, c.icon]));

  let items = q ? await searchProducts(q, 60) : await listProducts({ sort });
  if (sp.stock === "1") items = items.filter((p) => p.stock > 0);
  if (q && sort !== "popular") {
    items = [...items].sort((a, b) =>
      sort === "price-asc" ? a.price - b.price : sort === "price-desc" ? b.price - a.price : +b.createdAt - +a.createdAt,
    );
  }

  return (
    <div className="px-4 pt-4">
      <h1 className="sr-only">Search</h1>
      <SearchBox key={q} initial={q} />
      {q && (
        <p className="mt-3 text-sm">
          Results for <strong>“{q}”</strong>
        </p>
      )}
      <Suspense>
        <SortBar count={items.length} />
      </Suspense>
      {items.length ? (
        <ProductGrid>
          {items.map((p) => (
            <ProductCard key={p.id} product={p} icon={iconFor.get(p.categoryId)} />
          ))}
        </ProductGrid>
      ) : (
        <div className="rounded-2xl border border-line bg-white p-6 text-center">
          <p className="font-bold">No products match “{q}”</p>
          <p className="mt-1 text-sm text-muted">Try a shorter word, or browse a category:</p>
          <div className="mt-4 flex flex-wrap justify-center gap-2">
            {categories.map((c) => (
              <Link key={c.slug} href={`/c/${c.slug}`} className="rounded-full border border-line px-3 py-2 text-sm font-semibold">
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
