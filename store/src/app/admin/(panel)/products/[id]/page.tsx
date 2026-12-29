import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { getCategories } from "@/lib/catalog";
import { ProductForm } from "../product-form";
import { requireAdmin } from "@/lib/admin-auth";

export default async function EditProduct({ params, searchParams }: PageProps<"/admin/products/[id]">) {
  await requireAdmin();
  const id = Number((await params).id);
  const sp = await searchParams;
  const product = Number.isInteger(id) ? await db.select().from(schema.products).where(eq(schema.products.id, id)).then((r) => r[0]) : undefined;
  if (!product) notFound();
  return (
    <div className="space-y-4">
      <Link href="/admin/products" className="text-sm font-semibold text-brand">← Products</Link>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-extrabold">{product.title}</h1>
        <Link href={`/p/${product.slug}`} className="text-sm font-semibold text-brand">View in shop</Link>
      </div>
      <ProductForm
        key={`${product.id}-${product.images.length}-${product.price}`}
        product={product}
        categories={await getCategories()}
        error={typeof sp.e === "string" ? sp.e : undefined}
        saved={sp.saved === "1"}
      />
    </div>
  );
}
