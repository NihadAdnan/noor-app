import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icons";
import { db, schema } from "@/db";
import { getCategories } from "@/lib/catalog";
import { getT } from "@/lib/i18n-server";
import { and, count, eq } from "drizzle-orm";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t("Categories") };
}

export default async function CategoriesPage() {
  const { t, tr } = await getT();
  const categories = await getCategories();
  const counts = new Map(
    (
      await db
        .select({ id: schema.products.categoryId, n: count() })
        .from(schema.products)
        .where(and(eq(schema.products.active, true)))
        .groupBy(schema.products.categoryId)
    ).map((r) => [r.id, r.n]),
  );
  return (
    <div className="px-4 pt-4">
      <h1 className="text-2xl font-extrabold">{t("Categories")}</h1>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {categories.map((c) => (
          <li key={c.id}>
            <Link
              href={`/c/${c.slug}`}
              className="flex min-h-[72px] items-center gap-4 rounded-2xl border border-line bg-surface p-4 hover:border-brand"
            >
              <span className="flex h-12 w-12 flex-none items-center justify-center rounded-xl bg-brand-soft text-brand">
                <Icon name={c.icon as never} size={24} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold">{tr(c.name)}</span>
                <span className="block text-sm text-muted">
                  {counts.get(c.id) === 1 ? t("1 product") : t("{count} products", { count: counts.get(c.id) ?? 0 })} · {tr(c.description)}
                </span>
              </span>
              <Icon name="chevron" size={18} className="text-muted" />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
