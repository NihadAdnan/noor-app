"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";
import { CartButton } from "./cart";

export function Logo({ name }: { name: string }) {
  return (
    <Link href="/" className="flex items-center gap-2 rounded-lg px-1" aria-label={`${name} home`}>
      <Icon name="moon" size={24} className="text-brand" />
      <span className="text-[19px] font-extrabold tracking-tight text-brand">{name}</span>
    </Link>
  );
}

export function Header({
  name,
  categories,
  shopper,
}: {
  name: string;
  categories: { slug: string; name: string }[];
  shopper: { name: string } | null;
}) {
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-2 sm:px-4">
        <Logo name={name} />
        <nav aria-label="Categories" className="hidden flex-1 justify-center gap-1 lg:flex">
          {categories.slice(0, 6).map((c) => (
            <Link
              key={c.slug}
              href={`/c/${c.slug}`}
              className="rounded-full px-3 py-2 text-sm font-semibold text-ink hover:bg-sand-2"
            >
              {c.name}
            </Link>
          ))}
        </nav>
        <div className="flex items-center">
          <Link
            href="/search"
            aria-label="Search"
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-sand-2"
          >
            <Icon name="search" />
          </Link>
          <Link
            href={shopper ? "/account" : "/account/login"}
            aria-label={shopper ? `My account (${shopper.name})` : "Log in or create an account"}
            className="flex h-11 items-center justify-center gap-1.5 rounded-full px-2.5 hover:bg-sand-2"
          >
            {shopper ? (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-[13px] font-extrabold text-white">
                {shopper.name.trim().charAt(0).toUpperCase()}
              </span>
            ) : (
              <>
                <Icon name="user" />
                <span className="hidden text-sm font-bold sm:inline">Log in</span>
              </>
            )}
          </Link>
          <CartButton />
        </div>
      </div>
    </header>
  );
}

const tabs: { href: string; label: string; icon: IconName; match: (p: string) => boolean }[] = [
  { href: "/", label: "Home", icon: "home", match: (p) => p === "/" },
  { href: "/categories", label: "Categories", icon: "grid", match: (p) => p.startsWith("/categories") || p.startsWith("/c/") },
  { href: "/search", label: "Search", icon: "search", match: (p) => p.startsWith("/search") },
  { href: "/orders", label: "My orders", icon: "orders", match: (p) => p.startsWith("/orders") || p.startsWith("/order/") },
];

/** Hidden on pages that have their own sticky action bar. */
const HIDE_ON = ["/p/", "/checkout", "/pay/"];

export function BottomNav() {
  const path = usePathname();
  if (HIDE_ON.some((p) => path.startsWith(p))) return null;
  return (
    <>
      <div className="h-16 lg:hidden" aria-hidden="true" />
      <nav
        aria-label="Main"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-white pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {tabs.map((t) => {
          const active = t.match(path);
          return (
            <Link
              key={t.href}
              href={t.href}
              aria-current={active ? "page" : undefined}
              className={`flex h-16 flex-col items-center justify-center gap-0.5 text-[11px] ${
                active ? "font-bold text-brand" : "font-semibold text-muted"
              }`}
            >
              <Icon name={t.icon} />
              {t.label}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
