import Link from "next/link";
import type { Product } from "@/db/schema";
import { discountPct, taka } from "@/lib/format";
import { ProductImage } from "./product-image";

export function ProductCard({ product, icon, priority }: { product: Product; icon?: string; priority?: boolean }) {
  // With several sizes, show the cheapest size and that size's own compare-at price.
  const cheapest = product.sizes.length > 1 ? product.sizes.reduce((a, b) => (b.price < a.price ? b : a)) : null;
  const fromPrice = cheapest?.price ?? product.price;
  const compareAt = cheapest ? (cheapest.compareAt ?? null) : product.compareAt;
  const pct = discountPct(fromPrice, compareAt);
  const out = product.stock <= 0;
  return (
    <Link
      href={`/p/${product.slug}`}
      className="group block overflow-hidden rounded-2xl border border-line bg-white transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-square">
        <ProductImage src={product.images[0]} alt={product.title} icon={icon} priority={priority} />
        {pct > 0 && (
          <span className="absolute left-2 top-2 rounded-md bg-gold px-2 py-0.5 text-[11px] font-extrabold">−{pct}%</span>
        )}
        {pct === 0 && product.isNew && (
          <span className="absolute left-2 top-2 rounded-md bg-brand px-2 py-0.5 text-[11px] font-extrabold text-white">
            New
          </span>
        )}
        {out && (
          <span className="absolute inset-x-0 bottom-0 bg-ink/75 py-1 text-center text-xs font-bold text-white">Out of stock</span>
        )}
      </div>
      <div className="p-2.5 pb-3">
        <h3 className="line-clamp-2 text-sm font-semibold leading-snug">{product.title}</h3>
        <div className="mt-1.5 flex items-baseline gap-1.5">
          <span className="text-base font-extrabold">
            {cheapest && <span className="text-xs font-semibold text-muted">from </span>}
            {taka(fromPrice)}
          </span>
          {pct > 0 && compareAt && (
            <span className="text-xs text-muted line-through">{taka(compareAt)}</span>
          )}
        </div>
        {product.reviewCount > 0 && (
          <div className="mt-1 text-xs text-muted">
            ★ {product.rating.toFixed(1)} · {product.reviewCount} reviews
          </div>
        )}
      </div>
    </Link>
  );
}

export function ProductGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4">{children}</div>;
}
