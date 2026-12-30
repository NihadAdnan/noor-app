import Link from "next/link";
import { count, desc, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { btn } from "@/components/admin-ui";
import { formatDate } from "@/lib/format";
import { isLiveNow } from "@/lib/time";
import { requireAdmin } from "@/lib/admin-auth";

const { collections, collectionProducts } = schema;

export default async function CollectionsAdmin() {
  await requireAdmin();
  const rows = await db
    .select({ c: collections, n: count(collectionProducts.productId) })
    .from(collections)
    .leftJoin(collectionProducts, eq(collectionProducts.collectionId, collections.id))
    .groupBy(collections.id)
    .orderBy(desc(collections.createdAt));
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold">Campaigns</h1>
        <Link href="/admin/collections/new" className={btn}>New campaign</Link>
      </div>
      <p className="text-sm text-muted">Ramadan, Eid, Hajj and other collections. The one marked as home banner shows at the top of the shop.</p>
      <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface">
        {rows.map(({ c, n }) => {
          const live = isLiveNow(c);
          return (
            <li key={c.id}>
              <Link href={`/admin/collections/${c.id}`} className="flex items-center justify-between gap-3 p-4 hover:bg-sand">
                <span className="min-w-0">
                  <span className="line-clamp-1 font-semibold">{c.title}</span>
                  <span className="block text-xs text-muted">
                    /collection/{c.slug} · {n} products
                    {c.startsAt && ` · from ${formatDate(c.startsAt)}`}
                    {c.endsAt && ` · until ${formatDate(c.endsAt)}`}
                  </span>
                </span>
                <span className="flex flex-none gap-1.5 text-xs font-bold">
                  {c.isHero && <span className="rounded-md bg-gold text-night px-2 py-0.5">Home banner</span>}
                  <span className={`rounded-md px-2 py-0.5 ${live ? "bg-brand text-white" : "bg-sand-2"}`}>{live ? "Live" : "Not live"}</span>
                </span>
              </Link>
            </li>
          );
        })}
        {!rows.length && <li className="p-6 text-center text-sm text-muted">No campaigns yet.</li>}
      </ul>
    </div>
  );
}
