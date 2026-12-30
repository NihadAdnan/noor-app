"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import type { Key } from "@/lib/bn";
import { useT } from "./lang";

const sorts: { id: string; label: Key }[] = [
  { id: "popular", label: "Most popular" },
  { id: "new", label: "Newest" },
  { id: "price-asc", label: "Price: low to high" },
  { id: "price-desc", label: "Price: high to low" },
];

/** Sort and "in stock" filter; updates the URL so results can be shared. */
export function SortBar({ count }: { count: number }) {
  const router = useRouter();
  const path = usePathname();
  const params = useSearchParams();
  const { t } = useT();

  function set(key: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${path}?${next}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3">
      <p className="text-sm text-muted">
        {count === 1 ? t("1 product") : t("{count} products", { count })}
      </p>
      <div className="flex items-center gap-2">
        <label className="flex h-11 items-center gap-2 rounded-full border border-line bg-surface px-3 text-sm font-semibold">
          <input
            type="checkbox"
            className="h-4 w-4 accent-brand"
            checked={params.get("stock") === "1"}
            onChange={(e) => set("stock", e.target.checked ? "1" : null)}
          />
          {t("In stock")}
        </label>
        <label className="sr-only" htmlFor="sort">
          {t("Sort by")}
        </label>
        <select
          id="sort"
          value={params.get("sort") ?? "popular"}
          onChange={(e) => set("sort", e.target.value === "popular" ? null : e.target.value)}
          className="h-11 rounded-full border border-line bg-surface px-3 text-sm font-semibold"
        >
          {sorts.map((s) => (
            <option key={s.id} value={s.id}>
              {t(s.label)}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
