import Link from "next/link";
import { SearchBox } from "@/components/search-box";
import { AppPromoCard } from "@/components/app-promo-card";
import { appPromoState } from "@/lib/app-promo";
import { Icon } from "@/components/icons";
import { ProductCard, ProductGrid } from "@/components/product-card";
import { getCategories, getHeroCollection, listProducts } from "@/lib/catalog";
import { delivery } from "@/lib/config";

export default async function Home() {
  const categories = await getCategories();
  const iconFor = new Map(categories.map((c) => [c.id, c.icon]));
  const hero = await getHeroCollection();
  const featured = await listProducts({ featured: true, limit: 8 });
  const fresh = await listProducts({ isNew: true, sort: "new", limit: 4 });
  const promo = await appPromoState();

  return (
    <>
      <div className="bg-white px-4 pb-3 pt-3 sm:pt-5">
        <SearchBox mode="suggest" tone="sand" placeholder="Search prayer mats, Quran, attar…" />
      </div>

      <section className="px-4 pt-4">
        <div className="relative overflow-hidden rounded-2xl bg-brand">
          {hero?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hero.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,#2c6e58_0,transparent_55%)]" />
          )}
          <div className="relative flex min-h-[210px] flex-col justify-end bg-gradient-to-t from-[#09281e]/85 via-[#09281e]/45 to-transparent p-5 sm:min-h-[280px] sm:p-8">
            <p className="text-xs font-bold tracking-widest text-gold">{hero?.eyebrow || "ASSALAMU ALAIKUM"}</p>
            <h1 className="mt-1 max-w-xl text-[22px] font-extrabold leading-tight text-white sm:text-3xl">
              {hero?.title ?? "Islamic essentials for every day, delivered to your door"}
            </h1>
            {hero?.subtitle && <p className="mt-1.5 max-w-xl text-sm text-white/85">{hero.subtitle}</p>}
            <Link
              href={hero ? `/collection/${hero.slug}` : "/categories"}
              className="mt-3 inline-flex h-11 w-fit items-center rounded-full bg-gold px-5 text-sm font-bold text-ink hover:brightness-95"
            >
              {hero ? "Shop the collection" : "Browse categories"}
            </Link>
          </div>
        </div>
      </section>

      <section className="pt-6" aria-labelledby="cats">
        <h2 id="cats" className="mb-3 px-4 text-[17px] font-extrabold">
          Shop by category
        </h2>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 lg:flex-wrap">
          {categories.map((c) => (
            <Link
              key={c.slug}
              href={`/c/${c.slug}`}
              className="flex h-11 flex-none items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-semibold hover:border-brand hover:text-brand"
            >
              <Icon name={c.icon as never} size={18} className="text-brand" />
              {c.name}
            </Link>
          ))}
        </div>
      </section>

      <section className="px-4 pt-7" aria-labelledby="picked">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="picked" className="text-[17px] font-extrabold">
            Picked for your prayers
          </h2>
          <Link href="/search?sort=popular" className="text-sm font-bold text-brand">
            See all
          </Link>
        </div>
        <ProductGrid>
          {featured.map((p, i) => (
            <ProductCard key={p.id} product={p} icon={iconFor.get(p.categoryId)} priority={i < 2} />
          ))}
        </ProductGrid>
      </section>

      {promo.showCard && <AppPromoCard />}

      {fresh.length > 0 && (
        <section className="px-4 pt-7" aria-labelledby="new">
          <h2 id="new" className="mb-3 text-[17px] font-extrabold">
            New arrivals
          </h2>
          <ProductGrid>
            {fresh.map((p) => (
              <ProductCard key={p.id} product={p} icon={iconFor.get(p.categoryId)} />
            ))}
          </ProductGrid>
        </section>
      )}

      <section className="mx-4 mt-7 grid grid-cols-3 gap-2 rounded-2xl border border-line bg-white p-4 text-center">
        {[
          { icon: "truck", text: "Cash on delivery" },
          { icon: "wallet", text: "bKash · Nagad · Card" },
          { icon: "returns", text: `${delivery.returnDays}-day returns` },
        ].map((t) => (
          <div key={t.text} className="flex flex-col items-center gap-1">
            <Icon name={t.icon as never} className="text-brand" />
            <span className="text-xs font-bold">{t.text}</span>
          </div>
        ))}
      </section>
      <p className="mx-4 mt-4 text-center text-xs text-muted">
        Every product checked for authenticity · Customer care on WhatsApp
      </p>
    </>
  );
}
