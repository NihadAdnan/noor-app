import Link from "next/link";
import type { Product } from "@/db/schema";
import { discountPct } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import { ProductImage } from "./product-image";

export async function ProductCard({ product, icon, priority, heading: Title = "h3" }: { product: Product; icon?: string; priority?: boolean; heading?: "h2" | "h3" }) {
  const { t, tr, taka, digits } = await getT();
  const title = tr(product.title);
  // With several sizes, show the cheapest size and that size's own compare-at price.
  const cheapest = product.sizes.length > 1 ? product.sizes.reduce((a, b) => (b.price < a.price ? b : a)) : null;
  const fromPrice = cheapest?.price ?? product.price;
  const compareAt = cheapest ? (cheapest.compareAt ?? null) : product.compareAt;
  const pct = discountPct(fromPrice, compareAt);
  const out = product.stock <= 0;
  return (
    <Link
      href={`/p/${product.slug}`}
      className="group block overflow-hidden rounded-2xl border border-line bg-surface transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-square">
        <ProductImage src={product.images[0]} alt="" icon={icon} priority={priority} />
        {pct > 0 && (
          <span className="absolute left-2 top-2 rounded-md bg-gold text-night px-2 py-0.5 text-xs font-extrabold">−{digits(pct)}%</span>
        )}
        {pct === 0 && product.isNew && (
          <span className="absolute left-2 top-2 rounded-md bg-brand px-2 py-0.5 text-xs font-extrabold text-on-brand">
            {t("New")}
          </span>
        )}
        {out && (
          <span className="absolute inset-x-0 bottom-0 bg-black/75 py-1 text-center text-xs font-bold text-white">{t("Out of stock")}</span>
        )}
      </div>
      <div className="p-2.5 pb-3">
        <Title className="line-clamp-2 text-sm font-semibold leading-snug">{title}</Title>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-base font-extrabold">
            {cheapest ? t("from {price}", { price: taka(fromPrice) }) : taka(fromPrice)}
          </span>
          {pct > 0 && compareAt && (
            <span className="text-xs text-muted line-through">{taka(compareAt)}</span>
          )}
        </div>
      </div>
    </Link>
  );
}

export function ProductGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">{children}</div>;
}
