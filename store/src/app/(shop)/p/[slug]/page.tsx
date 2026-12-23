import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BuyBox } from "@/components/buy-box";
import { Icon } from "@/components/icons";
import { ProductCard } from "@/components/product-card";
import { ProductImage } from "@/components/product-image";
import { getProduct, getRelated } from "@/lib/catalog";
import { delivery, store } from "@/lib/config";

export async function generateMetadata({ params }: PageProps<"/p/[slug]">): Promise<Metadata> {
  const row = await getProduct((await params).slug);
  if (!row) return {};
  const { product } = row;
  return {
    title: product.title,
    description: product.summary || product.description.slice(0, 150),
    openGraph: { title: product.title, images: product.images.slice(0, 1) },
  };
}

/** Earliest delivery date for the inside-Dhaka zone, shown on the page. */
function etaText() {
  const d = new Date(Date.now() + 2 * 24 * 3600 * 1000);
  return d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", timeZone: "Asia/Dhaka" });
}

export default async function ProductPage({ params }: PageProps<"/p/[slug]">) {
  const row = await getProduct((await params).slug);
  if (!row) notFound();
  const { product, category } = row;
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
    ...(product.reviewCount > 0 && {
      aggregateRating: { "@type": "AggregateRating", ratingValue: product.rating, reviewCount: product.reviewCount },
    }),
  };

  return (
    <div className="pb-28 lg:grid lg:grid-cols-2 lg:gap-8 lg:px-4 lg:pb-10 lg:pt-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />

      <div className="relative">
        <div className="no-scrollbar flex snap-x snap-mandatory overflow-x-auto lg:rounded-2xl" aria-label="Product photos">
          {images.map((src, i) => (
            <div key={i} className="aspect-square w-full flex-none snap-center">
              <ProductImage src={src || undefined} alt={`${product.title}, photo ${i + 1}`} icon={category.icon} priority={i === 0} />
            </div>
          ))}
        </div>
        {images.length > 1 && (
          <p className="absolute bottom-3 right-3 rounded-full bg-ink/70 px-2.5 py-1 text-xs font-bold text-white">
            Swipe · {images.length} photos
          </p>
        )}
      </div>

      <div>
        <section className="bg-white px-4 pb-5 pt-4 lg:rounded-2xl lg:border lg:border-line">
          <nav aria-label="Breadcrumb" className="text-xs text-muted">
            <Link href="/" className="hover:text-brand">Home</Link> /{" "}
            <Link href={`/c/${category.slug}`} className="hover:text-brand">{category.name}</Link>
          </nav>
          <h1 className="mt-1 text-[21px] font-extrabold leading-tight">{product.title}</h1>
          {product.reviewCount > 0 && (
            <p className="mt-1.5 text-[13px] text-muted">
              ★ {product.rating.toFixed(1)} · {product.reviewCount} reviews
              {product.soldCount > 50 && ` · ${product.soldCount.toLocaleString("en-US")}+ sold`}
            </p>
          )}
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

        <section className="mx-4 mt-3 space-y-3 rounded-2xl border border-line bg-white p-4 lg:mx-0">
          <div className="flex gap-3">
            <Icon name="truck" className="flex-none text-brand" />
            <div>
              <p className="text-sm font-bold">Get it by {etaText()} in Dhaka</p>
              <p className="mt-0.5 text-[13px] text-muted">
                Outside Dhaka {delivery.zones.outside.eta.replace(" by courier", "")} · free delivery over ৳
                {delivery.freeThreshold.toLocaleString("en-US")}
              </p>
            </div>
          </div>
          <div className="flex gap-3">
            <Icon name="wallet" className="flex-none text-brand" />
            <div>
              <p className="text-sm font-bold">Cash on delivery available</p>
              <p className="mt-0.5 text-[13px] text-muted">
                Or pay with bKash, Nagad or card · {delivery.returnDays}-day returns
              </p>
            </div>
          </div>
        </section>

        <section className="mx-4 mt-3 overflow-hidden rounded-2xl border border-line bg-white lg:mx-0">
          <details open className="group border-b border-line">
            <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-4 font-bold">
              Description <Icon name="chevron" size={18} className="rotate-90 transition-transform group-open:-rotate-90" />
            </summary>
            <p className="whitespace-pre-line px-4 pb-4 text-sm leading-relaxed text-[#3a4440]">{product.description}</p>
          </details>
          {product.details && (
            <details className="group">
              <summary className="flex min-h-[52px] cursor-pointer list-none items-center justify-between px-4 font-bold">
                Material &amp; care <Icon name="chevron" size={18} className="rotate-90 transition-transform group-open:-rotate-90" />
              </summary>
              <p className="whitespace-pre-line px-4 pb-4 text-sm leading-relaxed text-[#3a4440]">{product.details}</p>
            </details>
          )}
        </section>
      </div>

      {related.length > 0 && (
        <section className="px-4 pt-6 lg:col-span-2 lg:px-0">
          <h2 className="mb-3 text-[17px] font-extrabold">You may also like</h2>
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
