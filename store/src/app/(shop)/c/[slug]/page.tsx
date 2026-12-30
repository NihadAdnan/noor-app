import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Icon } from "@/components/icons";
import { ProductCard, ProductGrid } from "@/components/product-card";
import { SortBar } from "@/components/sort-bar";
import { getCategories, getCategory, listProducts, type SortKey } from "@/lib/catalog";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata({ params }: PageProps<"/c/[slug]">): Promise<Metadata> {
  const c = await getCategory((await params).slug);
  const { tr } = await getT();
  return c ? { title: tr(c.name), description: tr(c.description) } : {};
}

export default async function CategoryPage({ params, searchParams }: PageProps<"/c/[slug]">) {
  const { slug } = await params;
  const sp = await searchParams;
  const category = await getCategory(slug);
  if (!category) notFound();
  const { t, tr } = await getT();
  const sort = (typeof sp.sort === "string" ? sp.sort : "popular") as SortKey;
  const items = await listProducts({ categoryId: category.id, sort, inStock: sp.stock === "1" });
  const others = (await getCategories()).filter((c) => c.id !== category.id);

  return (
    <div className="px-4 pt-4">
      <nav aria-label={t("Breadcrumb")} className="text-xs text-muted">
        <Link href="/" className="inline-flex min-h-11 items-center hover:text-brand">{t("Home")}</Link> / <Link href="/categories" className="inline-flex min-h-11 items-center hover:text-brand">{t("Categories")}</Link>
      </nav>
      <h1 className="flex items-center gap-2 text-2xl font-extrabold">
        <Icon name={category.icon as never} className="text-brand" />
        {tr(category.name)}
      </h1>
      {category.description && <p className="mt-1 text-sm text-muted">{tr(category.description)}</p>}
      <Suspense>
        <SortBar count={items.length} />
      </Suspense>
      {items.length ? (
        <ProductGrid>
          {items.map((p, i) => (
            <ProductCard key={p.id} heading="h2" product={p} icon={category.icon} priority={i < 2} />
          ))}
        </ProductGrid>
      ) : (
        <p className="rounded-2xl border border-line bg-surface p-6 text-center text-sm text-muted">
          {t("Nothing here right now. Try turning off the in-stock filter.")}
        </p>
      )}
      <h2 className="mt-8 text-[17px] font-extrabold">{t("More categories")}</h2>
      <div className="no-scrollbar mt-3 flex gap-2 overflow-x-auto">
        {others.map((c) => (
          <Link
            key={c.slug}
            href={`/c/${c.slug}`}
            className="flex h-11 flex-none items-center rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:border-brand"
          >
            {tr(c.name)}
          </Link>
        ))}
      </div>
    </div>
  );
}
