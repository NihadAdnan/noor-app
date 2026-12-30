import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ProductCard, ProductGrid } from "@/components/product-card";
import { getCategories, getCollection } from "@/lib/catalog";
import { getT } from "@/lib/i18n-server";

export async function generateMetadata({ params }: PageProps<"/collection/[slug]">): Promise<Metadata> {
  const data = await getCollection((await params).slug);
  const { tr } = await getT();
  return data ? { title: tr(data.collection.title), description: tr(data.collection.subtitle) } : {};
}

export default async function CollectionPage({ params }: PageProps<"/collection/[slug]">) {
  const data = await getCollection((await params).slug);
  if (!data) notFound();
  const { collection, products } = data;
  const { tr } = await getT();
  const iconFor = new Map((await getCategories()).map((c) => [c.id, c.icon]));
  return (
    <>
      <section className="relative night overflow-hidden px-4 py-8 sm:py-12">
        {collection.image && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={collection.image} alt="" className="absolute inset-0 h-full w-full object-cover opacity-35" />
        )}
        <div className="relative">
          {collection.eyebrow && <p className="text-xs font-bold tracking-widest text-gold">{tr(collection.eyebrow)}</p>}
          <h1 className="mt-1 max-w-2xl text-2xl font-extrabold leading-tight sm:text-3xl">{tr(collection.title)}</h1>
          {collection.subtitle && <p className="mt-2 max-w-xl text-sm text-white/85">{tr(collection.subtitle)}</p>}
        </div>
      </section>
      <div className="px-4 pt-5">
        <ProductGrid>
          {products.map((p, i) => (
            <ProductCard key={p.id} heading="h2" product={p} icon={iconFor.get(p.categoryId)} priority={i < 2} />
          ))}
        </ProductGrid>
      </div>
    </>
  );
}
