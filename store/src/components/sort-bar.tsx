"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";

const sorts = [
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

  function set(key: string, value: string | null) {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    router.replace(`${path}?${next}`, { scroll: false });
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 py-3">
      <p className="text-sm text-muted">
        {count} product{count === 1 ? "" : "s"}
      </p>
      <div className="flex items-center gap-2">
        <label className="flex h-10 items-center gap-2 rounded-full border border-line bg-white px-3 text-sm font-semibold">
          <input
            type="checkbox"
            className="h-4 w-4 accent-[#0E5A43]"
            checked={params.get("stock") === "1"}
            onChange={(e) => set("stock", e.target.checked ? "1" : null)}
          />
          In stock
        </label>
        <label className="sr-only" htmlFor="sort">
          Sort by
        </label>
        <select
          id="sort"
          value={params.get("sort") ?? "popular"}
          onChange={(e) => set("sort", e.target.value === "popular" ? null : e.target.value)}
          className="h-10 rounded-full border border-line bg-white px-3 text-sm font-semibold"
        >
          {sorts.map((s) => (
            <option key={s.id} value={s.id}>
              {s.label}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
