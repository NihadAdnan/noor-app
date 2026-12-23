"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useId, useState } from "react";
import { taka } from "@/lib/format";
import { Icon } from "./icons";

type Hit = { slug: string; title: string; price: number };

export function SearchBox({ initial }: { initial: string }) {
  const router = useRouter();
  const [q, setQ] = useState(initial);
  const [hits, setHits] = useState<Hit[]>([]);
  const [open, setOpen] = useState(false);
  const listId = useId();

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2 || term === initial) return;
    const ctrl = new AbortController();
    const t = setTimeout(() => {
      fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal })
        .then((r) => r.json())
        .then((h: Hit[]) => {
          setHits(h);
          setOpen(true);
        })
        .catch(() => {});
    }, 180);
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [q, initial]);

  const shown = open && q.trim().length >= 2 ? hits : [];

  return (
    <form
      role="search"
      className="relative"
      onSubmit={(e) => {
        e.preventDefault();
        setOpen(false);
        router.push(`/search?q=${encodeURIComponent(q.trim())}`);
      }}
    >
      <label className="flex h-12 items-center gap-2.5 rounded-xl border border-line bg-white px-3.5 text-muted focus-within:border-brand">
        <Icon name="search" size={18} />
        <span className="sr-only">Search the store</span>
        <input
          type="search"
          value={q}
          autoFocus={!initial}
          onChange={(e) => setQ(e.target.value)}
          onBlur={() => setTimeout(() => setOpen(false), 150)}
          placeholder="Prayer mat, Quran, attar, hijab…"
          aria-controls={listId}
          aria-expanded={shown.length > 0}
          aria-autocomplete="list"
          role="combobox"
          className="min-w-0 flex-1 bg-transparent text-ink outline-none placeholder:text-muted"
        />
      </label>
      {shown.length > 0 && (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-[52px] z-20 overflow-hidden rounded-xl border border-line bg-white shadow-lg"
        >
          {shown.map((h) => (
            <li key={h.slug} role="option" aria-selected={false}>
              <Link
                href={`/p/${h.slug}`}
                className="flex min-h-12 items-center justify-between gap-3 px-4 py-2 text-sm hover:bg-sand-2"
              >
                <span className="line-clamp-1 font-semibold">{h.title}</span>
                <span className="flex-none font-bold">{taka(h.price)}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}
