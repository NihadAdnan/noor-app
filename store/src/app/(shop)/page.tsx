import Link from "next/link";
import { SearchBox } from "@/components/search-box";
import { AppPromoCard } from "@/components/app-promo-card";
import { appPromoState } from "@/lib/app-promo";
import { Icon } from "@/components/icons";
import { ProductCard, ProductGrid } from "@/components/product-card";
import { getCategories, getHeroCollection, listProducts } from "@/lib/catalog";
import { delivery } from "@/lib/config";
import { getT } from "@/lib/i18n-server";
import { onlinePaymentWorks } from "@/lib/services";

export default async function Home() {
  const categories = await getCategories();
  const iconFor = new Map(categories.map((c) => [c.id, c.icon]));
  const hero = await getHeroCollection();
  const featured = await listProducts({ featured: true, limit: 8 });
  const fresh = await listProducts({ isNew: true, sort: "new", limit: 4 });
  const promo = await appPromoState();
  const { t, tr } = await getT();

  return (
    <>
      <div className="bg-surface px-4 pb-3 pt-3 sm:pt-5">
        <SearchBox mode="suggest" tone="sand" placeholder={t("Search prayer mats, Quran, attar…")} />
      </div>

      <section className="px-4 pt-4">
        <div className="night relative overflow-hidden rounded-2xl">
          {hero?.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={hero.image} alt="" className="absolute inset-0 h-full w-full object-cover" />
          ) : (
            <div aria-hidden="true" className="absolute inset-0 bg-[radial-gradient(circle_at_85%_15%,#33407a_0,transparent_55%)]" />
          )}
          <div className="relative flex min-h-[210px] flex-col justify-end bg-gradient-to-t from-night/90 via-night/50 to-transparent p-5 sm:min-h-[280px] sm:p-8">
            <p className="text-xs font-bold tracking-widest text-gold">{hero?.eyebrow ? tr(hero.eyebrow) : t("ASSALAMU ALAIKUM")}</p>
            <h1 className="mt-1 max-w-xl text-[22px] font-extrabold leading-tight text-white sm:text-3xl">
              {hero ? tr(hero.title) : t("Islamic essentials for every day, delivered to your door")}
            </h1>
            {hero?.subtitle && <p className="mt-1.5 max-w-xl text-sm text-white/85">{tr(hero.subtitle)}</p>}
            <Link
              href={hero ? `/collection/${hero.slug}` : "/categories"}
              className="mt-3 inline-flex h-11 w-fit items-center rounded-full bg-gold px-5 text-sm font-bold text-night hover:brightness-95"
            >
              {hero ? t("Shop the collection") : t("Browse categories")}
            </Link>
          </div>
        </div>
      </section>

      <section className="pt-6" aria-labelledby="cats">
        <h2 id="cats" className="mb-3 px-4 text-[17px] font-extrabold">
          {t("Shop by category")}
        </h2>
        <div className="no-scrollbar flex gap-2 overflow-x-auto px-4 lg:flex-wrap">
          {categories.map((c) => (
            <Link
              key={c.slug}
              href={`/c/${c.slug}`}
              className="flex h-11 flex-none items-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold hover:border-brand hover:text-brand"
            >
              <Icon name={c.icon as never} size={18} className="text-brand" />
              {tr(c.name)}
            </Link>
          ))}
        </div>
      </section>

      <section className="px-4 pt-7" aria-labelledby="picked">
        <div className="mb-3 flex items-center justify-between">
          <h2 id="picked" className="text-[17px] font-extrabold">
            {t("Picked for your prayers")}
          </h2>
          <Link href="/search?sort=popular" className="flex min-h-11 items-center text-sm font-bold text-brand">
            {t("See all")}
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
            {t("New arrivals")}
          </h2>
          <ProductGrid>
            {fresh.map((p) => (
              <ProductCard key={p.id} product={p} icon={iconFor.get(p.categoryId)} />
            ))}
          </ProductGrid>
        </section>
      )}

      <section className="mx-4 mt-7 grid grid-cols-3 gap-2 rounded-2xl border border-line bg-surface p-4 text-center">
        {[
          { icon: "truck", text: t("Cash on delivery") },
          onlinePaymentWorks()
            ? { icon: "wallet", text: t("bKash · Nagad · Card") }
            : { icon: "chat", text: t("We call to confirm") },
          { icon: "returns", text: t("{days}-day returns", { days: delivery.returnDays }) },
        ].map((x) => (
          <div key={x.text} className="flex flex-col items-center gap-1">
            <Icon name={x.icon as never} className="text-brand" />
            <span className="text-xs font-bold">{x.text}</span>
          </div>
        ))}
      </section>
    </>
  );
}
