import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyBox } from "@/components/buy-box";
import { Icon } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { getProduct, getRelated } from "@/lib/catalog";
import { delivery, store } from "@/lib/config";
import { getT } from "@/lib/i18n-server";
import { onlinePaymentWorks } from "@/lib/services";

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const row = await getProduct((await params).slug);
  if (!row) return {};
  const { product } = row;
  const { tr, lang } = await getT();
  const title = tr(product.title);
  return {
    title,
    description: (lang === "en" && product.summary) || tr(product.description).slice(0, 150),
    openGraph: { title, images: product.images.slice(0, 1) },
  };
}

/** Earliest delivery date for the inside-Dhaka zone, shown on the page. */
const inTwoDays = () => new Date(Date.now() + 2 * 24 * 3600 * 1000);

export default async function ProductPage({ params }: PageProps<"/p/[slug]">) {
  const row = await getProduct((await params).slug);
  if (!row) notFound();
  const { product, category } = row;
  const { t, tr, taka, weekday } = await getT();
  const title = tr(product.title);
  const related = await getRelated(product.id, product.categoryId);
  const images = product.images.length ? product.images : [""];

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.title,
    description: product.description,
    image: product.images,
    sku: String(product.id),
    category: category.name,
    offers: {
      "@type": "Offer",
      priceCurrency: store.currency,
      price: product.price,
      availability: product.stock > 0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      url: `${store.siteUrl}/p/${product.slug}`,
    },
  };

  return (
    <div className="pb-28 lg:grid lg:grid-cols-2 lg:gap-8 lg:px-4 lg:pb-10 lg:pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <div className="relative lg:self-start">
        <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto lg:rounded-2xl" tabIndex={0} role="group" aria-label={t("Product photos")}>
          {images.map((src, i) => (
            <div key={i} className="aspect-square w-full flex-none snap-center">
              <ProductImage src={src || undefined} alt={t("{title}, photo {n}", { title, n: i + 1 })} icon={category.icon} priority={i === 0} />
            </div>
          ))}
        </div>
        {images.length > 1 && (
          <p className="absolute bottom-3 right-3 rounded-full bg-black/70 px-2.5 py-1 text-xs font-bold text-white">
            {t("Swipe · {count} photos", { count: images.length })}
          </p>
        )}
      </div>

      <div>
        <section className="bg-surface px-4 pb-5 pt-4 lg:rounded-2xl lg:border lg:border-line">
          <nav aria-label={t("Breadcrumb")} className="text-xs text-muted">
            <Link href="/" className="inline-flex min-h-11 items-center hover:text-brand">{t("Home")}</Link> /{" "}
            <Link href={`/c/${category.slug}`} className="inline-flex min-h-11 items-center hover:text-brand">{tr(category.name)}</Link>
          </nav>
          <h1 className="text-[21px] font-extrabold leading-tight">{title}</h1>
          <BuyBox
            product={{
              id: product.id,
              slug: product.slug,
              title: product.title,
              image: product.images[0],
              icon: category.icon,
              price: product.price,
              compareAt: product.compareAt,
              stock: product.stock,
              sizes: product.sizes,
              colors: product.colors,
            }}
          />
        </section>

        <section className="mx-4 mt-3 space-y-3 rounded-2xl border border-line bg-surface p-4 lg:mx-0">
          <div className="flex gap-3">
            <Icon name="truck" className="flex-none text-brand" />
            <div>
              <p className="text-sm font-bold">{t("Get it by {date} in Dhaka", { date: weekday(inTwoDays()) })}</p>
              <p className="mt-0.5 text-[13px] text-muted">
                {t("Outside Dhaka {eta} · free delivery from {price}", {
                  eta: tr(delivery.zones.outside.eta),
                  price: taka(delivery.freeThreshold),
                })}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Icon name="wallet" className="flex-none text-brand" />
            <div>
              <p className="text-sm font-bold">{t("Cash on delivery available")}</p>
              <p className="mt-0.5 text-[13px] text-muted">
                {onlinePaymentWorks()
                  ? t("Or pay with bKash, Nagad or card · {days}-day returns", { days: delivery.returnDays })
                  : t("{days}-day returns", { days: delivery.returnDays })}
              </p>
            </div>
          </div>
        </section>

        <section className="mx-4 mt-3 overflow-hidden rounded-2xl border border-line bg-surface lg:mx-0">
          <details open className="group border-b border-line">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-4 font-bold">
              {t("Description")} <Icon name="chevron" size={18} className="rotate-90 transition-transform group-open:-rotate-90" />
            </summary>
            <p className="whitespace-pre-line px-4 pb-4 text-sm leading-relaxed text-ink">{tr(product.description)}</p>
          </details>
          {product.details && (
            <details className="group">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-4 font-bold">
                {t("Material & care")} <Icon name="chevron" size={18} className="rotate-90 transition-transform group-open:-rotate-90" />
              </summary>
              <p className="whitespace-pre-line px-4 pb-4 text-sm leading-relaxed text-ink">{tr(product.details)}</p>
            </details>
          )}
        </section>
      </div>

      {related.length > 0 && (
        <section className="px-4 pt-6 lg:col-span-2 lg:px-0">
          <h2 className="mb-3 text-[17px] font-extrabold">{t("You may also like")}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {related.map((p) => (
              <ProductCard key={p.id} product={p} icon={category.icon} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
