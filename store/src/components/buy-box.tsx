"use client";

import { useState } from "react";
import type { ColorOption, SizeOption } from "@/db/schema";
import { discountPct, taka } from "@/lib/format";
import { Stepper, useCart } from "./cart";

type Props = {
  product: {
    id: number;
    slug: string;
    title: string;
    image?: string;
    icon?: string;
    price: number;
    compareAt: number | null;
    stock: number;
    sizes: SizeOption[];
    colors: ColorOption[];
  };
};

export function BuyBox({ product }: Props) {
  const { add } = useCart();
  const [size, setSize] = useState(product.sizes[0]?.name);
  const [color, setColor] = useState(product.colors[0]?.name);
  const [qty, setQty] = useState(1);

  const s = product.sizes.find((x) => x.name === size);
  const price = s?.price ?? product.price;
  const compareAt = s ? (s.compareAt ?? null) : product.compareAt;
  const pct = discountPct(price, compareAt);
  const out = product.stock <= 0;

  function addToCart() {
    add({
      productId: product.id,
      slug: product.slug,
      title: product.title,
      image: product.image,
      icon: product.icon,
      price,
      size,
      color,
      variant: [size, color].filter(Boolean).join(" · "),
      qty,
      stock: product.stock,
    });
  }

  return (
    <>
      <div className="mt-3 flex items-baseline gap-2">
        <span className="text-[26px] font-extrabold">{taka(price)}</span>
        {pct > 0 && (
          <>
            <span className="text-[15px] text-muted line-through">{taka(compareAt!)}</span>
            <span className="rounded-md bg-gold px-2 py-0.5 text-xs font-extrabold">−{pct}%</span>
          </>
        )}
      </div>
      <p className={`mt-1 text-[13px] font-bold ${out ? "text-danger" : "text-brand"}`}>
        {out ? "Out of stock" : product.stock <= 5 ? `Only ${product.stock} left · ships within 24 hours` : "In stock · ships within 24 hours"}
      </p>

      {product.sizes.length > 0 && (
        <fieldset className="mt-5">
          <legend className="mb-2.5 text-sm font-bold">
            Size: <span className="font-medium text-muted">{s ? `${s.name} · ${s.label}` : ""}</span>
          </legend>
          <div className="flex flex-wrap gap-2">
            {product.sizes.map((x) => {
              const on = x.name === size;
              return (
                <button
                  key={x.name}
                  type="button"
                  aria-pressed={on}
                  onClick={() => setSize(x.name)}
                  className={`h-11 rounded-xl px-4 text-sm font-semibold ${
                    on ? "border-2 border-brand bg-brand-soft text-brand" : "border border-line-strong bg-white"
                  }`}
                >
                  {x.name}
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {product.colors.length > 0 && (
        <fieldset className="mt-5">
          <legend className="mb-2.5 text-sm font-bold">
            Colour: <span className="font-medium text-muted">{color}</span>
          </legend>
          <div className="flex flex-wrap gap-3">
            {product.colors.map((c) => {
              const on = c.name === color;
              return (
                <button
                  key={c.name}
                  type="button"
                  aria-label={c.name}
                  aria-pressed={on}
                  onClick={() => setColor(c.name)}
                  className={`h-11 w-11 rounded-full border-2 bg-white p-[3px] ${on ? "border-ink" : "border-line"}`}
                >
                  <span className="block h-full w-full rounded-full border border-black/10" style={{ background: c.hex }} />
                </button>
              );
            })}
          </div>
        </fieldset>
      )}

      {!out && (
        <div className="mt-5 flex items-center justify-between">
          <span className="text-sm font-bold">Quantity</span>
          <Stepper value={qty} onChange={(n) => setQty(Math.max(1, Math.min(product.stock, n)))} max={product.stock} label={product.title} />
        </div>
      )}

      {/* Sticky action bar, always within thumb reach */}
      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:static lg:mt-6 lg:border-0 lg:bg-transparent">
        <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 lg:px-0">
          <div className="flex-none">
            <p className="text-xs text-muted">Total</p>
            <p className="text-lg font-extrabold">{taka(price * qty)}</p>
          </div>
          <button
            type="button"
            onClick={addToCart}
            disabled={out}
            className="h-13 flex-1 rounded-2xl bg-brand py-3.5 text-base font-bold text-white hover:bg-brand-dark disabled:bg-line-strong disabled:text-muted"
          >
            {out ? "Out of stock" : "Add to cart"}
          </button>
        </div>
      </div>
    </>
  );
}
