import Link from "next/link";
import { asc, desc, eq, ilike } from "drizzle-orm";
import { db, schema } from "@/db";
import { btn, input } from "@/components/admin-ui";
import { ProductImage } from "@/components/product-image";
import { taka } from "@/lib/format";
import { requireAdmin } from "@/lib/admin-auth";

const { products, categories } = schema;

export default async function ProductsAdmin({ searchParams }: PageProps<"/admin/products">) {
  await requireAdmin();
  const q = (await searchParams).q;
  const term = typeof q === "string" ? q.trim() : "";
  const rows = await db
    .select({ p: products, c: categories })
    .from(products)
    .innerJoin(categories, eq(products.categoryId, categories.id))
    .where(term ? ilike(products.title, `%${term}%`) : undefined)
    .orderBy(asc(categories.sort), desc(products.soldCount));

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Products</h1>
        <Link href="/admin/products/new" className={btn}>Add product</Link>
      </div>
      <form className="flex gap-2">
        <label htmlFor="q" className="sr-only">Search products</label>
        <input id="q" name="q" defaultValue={term} placeholder="Search by title" className={input} />
        <button className="h-11 rounded-lg border border-line-strong bg-surface px-4 text-sm font-bold">Search</button>
      </form>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {rows.map(({ p, c }) => (
          <li key={p.id}>
            <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 p-3 hover:bg-sand">
              <span className="h-14 w-14 flex-none overflow-hidden rounded-lg">
                <ProductImage src={p.images[0]} alt="" icon={c.icon} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="line-clamp-1 font-semibold">{p.title}</span>
                <span className="block text-xs text-muted">
                  {c.name} · {p.sizes.length ? `${p.sizes.length} sizes · ` : ""}
                  {p.active ? "" : "Hidden · "}
                  {p.images.length} photo{p.images.length === 1 ? "" : "s"}
                </span>
              </span>
              <span className="flex-none text-right text-sm">
                <span className="block font-bold">{taka(p.price)}</span>
                <span className={`block text-xs ${p.stock <= 5 ? "font-bold text-danger" : "text-muted"}`}>{p.stock} in stock</span>
              </span>
            </Link>
          </li>
        ))}
        {!rows.length && <li className="p-6 text-center text-sm text-muted">No products found.</li>}
      </ul>
    </div>
  );
}
