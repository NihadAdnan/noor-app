import Link from "next/link";
import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { listProducts } from "@/lib/catalog";
import { CollectionForm } from "../collection-form";
import { requireAdmin } from "@/lib/admin-auth";

export default async function EditCollection({ params, searchParams }: PageProps<"/admin/collections/[id]">) {
  await requireAdmin();
  const id = Number((await params).id);
  const sp = await searchParams;
  const collection = Number.isInteger(id)
    ? await db.select().from(schema.collections).where(eq(schema.collections.id, id)).then((r) => r[0])
    : undefined;
  if (!collection) notFound();
  const selected = new Set(
    (
      await db
        .select({ id: schema.collectionProducts.productId })
        .from(schema.collectionProducts)
        .where(eq(schema.collectionProducts.collectionId, id))
    ).map((r) => r.id),
  );
  return (
    <div className="space-y-4">
      <Link href="/admin/collections" className="text-sm font-semibold text-brand">← Campaigns</Link>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h1 className="text-2xl font-extrabold">{collection.title}</h1>
        <Link href={`/collection/${collection.slug}`} className="text-sm font-semibold text-brand">View in shop</Link>
      </div>
      <CollectionForm
        key={`${collection.id}-${selected.size}`}
        collection={collection}
        products={await listProducts({})}
        selected={selected}
        error={typeof sp.e === "string" ? sp.e : undefined}
        saved={sp.saved === "1"}
      />
    </div>
  );
}
