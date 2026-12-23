"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, useTransition } from "react";
import { taka } from "@/lib/format";
import { Icon } from "./icons";

type Hit = { slug: string; title: string; price: number; image: string | null };

const box =
  "flex h-12 items-center gap-2.5 rounded-xl border px-3.5 text-muted transition-[border-color,box-shadow] " +
  "focus-within:border-line-strong focus-within:shadow-[0_0_0_4px_rgba(27,36,32,0.06)]";

/**
 * Store search, live as you type.
 * - mode "page" (the /search page): the results grid below updates while typing.
 * - mode "suggest" (home page): a dropdown of matching products with pictures; Enter opens /search.
 */
export function SearchBox({
  initial = "",
  mode = "page",
  tone = "white",
  placeholder = "Prayer mat, Quran, attar, hijab…",
}: {
  initial?: string;
  mode?: "page" | "suggest";
  tone?: "white" | "sand";
  placeholder?: string;
}) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [loading, setLoading] = useState(false);
  const listId = useId();
  const lastSent = useRef(initial.trim());

  // Search page: keep the address in step with what's typed, so results stream in.
  useEffect(() => {
    if (mode !== "page") return;
    const term = q.trim();
    if (term === lastSent.current) return;
    const t = setTimeout(() => {
      lastSent.current = term;
      startTransition(() => {
        router.replace(term ? `/search?q=${encodeURIComponent(term)}` : "/search", { scroll: false });
      });
    }, 250);
    return () => clearTimeout(t);
  }, [q, mode, router]);

  // Home page: instant suggestions with pictures.
  useEffect(() => {
    if (mode !== "suggest") return;
    const term = q.trim();
    if (!term) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      setLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((h: Hit[]) => {
          setHits(h);
          setOpen(true);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 160);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, mode]);

  const busy = mode === "page" ? pending : loading;
  const showList = mode === "suggest" && open && q.trim().length > 0 && hits !== null;

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(e) => {
        e.preventDefault();
        setOpen(false);
        const term = q.trim();
        lastSent.current = term;
        router.push(term ? `/search?q=${encodeURIComponent(term)}` : "/search");
      }}
    >
      <label className={`${box} ${tone === "sand" ? "border-transparent bg-sand-2 focus-within:bg-white" : "border-line bg-white"}`}>
        {busy ? (
          <span aria-hidden className="h-[18px] w-[18px] flex-none animate-spin rounded-full border-2 border-line-strong border-t-brand" />
        ) : (
          <Icon name="search" size={18} />
        )}
        <span className="sr-only">Search the store</span>
        <input
          type="text"
          inputMode="search"
          enterKeyHint="search"
          autoComplete="off"
          value={q}
          autoFocus={mode === "page" && !initial}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder={placeholder}
          role="combobox"
          aria-controls={listId}
          aria-expanded={showList}
          aria-autocomplete="list"
          className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted focus-visible:outline-none"
        />
        {q && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => setQ("")}
            className="-mr-1.5 flex h-9 w-9 flex-none items-center justify-center rounded-full text-muted hover:bg-sand-2"
          >
            <Icon name="close" size={16} />
          </button>
        )}
      </label>

      {showList && (
        <div
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-[54px] z-30 overflow-hidden rounded-xl border border-line bg-white shadow-lg"
        >
          {hits.length === 0 ? (
            <p className="px-4 py-3 text-sm text-muted">No products match “{q.trim()}”.</p>
          ) : (
            <ul>
              {hits.map((h) => (
                <li key={h.slug} role="option" aria-selected={false}>
                  <Link href={`/p/${h.slug}`} className="flex items-center gap-3 px-3 py-2 text-sm hover:bg-sand-2">
                    <span className="h-11 w-11 flex-none overflow-hidden rounded-lg bg-photo">
                      {h.image && (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={h.image} alt="" className="h-full w-full object-cover" />
                      )}
                    </span>
                    <span className="line-clamp-2 min-w-0 flex-1 font-semibold">{h.title}</span>
                    <span className="flex-none font-bold">{taka(h.price)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <Link
            href={`/search?q=${encodeURIComponent(q.trim())}`}
            className="flex items-center justify-center gap-1 border-t border-line px-4 py-3 text-sm font-bold text-brand hover:bg-sand-2"
          >
            See all results <Icon name="chevron" size={16} />
          </Link>
        </div>
      )}
    </form>
  );
}
