"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon, type IconName } from "./icons";
import { CartButton } from "./cart";
import { LangButton, useT } from "./lang";
import type { Key } from "@/lib/bn";

export function Logo({ name }: { name: string }) {
  const { t } = useT();
  return (
    <Link href="/" className="flex min-h-11 items-center gap-2 rounded-lg px-1">
      <Icon name="moon" size={24} className="text-brand" />
      <span className="text-[19px] font-extrabold tracking-tight text-ink">
        {name}
        <span className="sr-only">, {t("Home")}</span>
      </span>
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
  const { t } = useT();
  return (
    <header className="sticky top-0 z-40 border-b border-line bg-surface/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-2 sm:px-4">
        <Logo name={name} />
        <nav aria-label={t("Categories")} className="hidden flex-1 justify-center gap-1 lg:flex">
          {categories.slice(0, 5).map((c) => (
            <Link
              key={c.slug}
              href={`/c/${c.slug}`}
              className="flex min-h-11 items-center whitespace-nowrap rounded-full px-3 text-sm font-semibold text-ink hover:bg-sand-2"
            >
              {c.name}
            </Link>
          ))}
        </nav>
        <div className="flex items-center">
          <LangButton className="h-11 rounded-full px-2.5 text-sm font-bold hover:bg-sand-2" />
          <Link
            href="/search"
            aria-label={t("Search")}
            className="hidden h-11 w-11 items-center justify-center rounded-full hover:bg-sand-2 sm:flex"
          >
            <Icon name="search" />
          </Link>
          <Link
            href={shopper ? "/account" : "/account/login"}
            aria-label={shopper ? `${shopper.name.trim().charAt(0).toUpperCase()}, ${t("My account")}` : t("Log in")}
            className="flex h-11 items-center justify-center gap-1.5 rounded-full px-2.5 hover:bg-sand-2"
          >
            {shopper ? (
              <span className="flex h-7 w-7 items-center justify-center rounded-full bg-brand text-[13px] font-extrabold text-on-brand">
                {shopper.name.trim().charAt(0).toUpperCase()}
              </span>
            ) : (
              <>
                <Icon name="user" />
                <span className="hidden text-sm font-bold sm:inline">{t("Log in")}</span>
              </>
            )}
          </Link>
          <CartButton />
        </div>
      </div>
    </header>
  );
}

const tabs: { href: string; label: Key; icon: IconName; match: (p: string) => boolean }[] = [
  { href: "/", label: "Home", icon: "home", match: (p) => p === "/" },
  { href: "/categories", label: "Categories", icon: "grid", match: (p) => p.startsWith("/categories") || p.startsWith("/c/") },
  { href: "/search", label: "Search", icon: "search", match: (p) => p.startsWith("/search") },
  { href: "/orders", label: "My orders", icon: "orders", match: (p) => p.startsWith("/orders") || p.startsWith("/order/") },
];

/** Hidden on pages that have their own sticky action bar. */
const HIDE_ON = ["/p/", "/checkout", "/pay/"];

export function BottomNav() {
  const path = usePathname();
  const { t } = useT();
  if (HIDE_ON.some((p) => path.startsWith(p))) return null;
  return (
    <>
      <div className="h-16 lg:hidden" aria-hidden="true" />
      <nav
        aria-label={t("Main")}
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-4 border-t border-line bg-surface pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        {tabs.map((tab) => {
          const active = tab.match(path);
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={active ? "page" : undefined}
              className={`flex h-16 flex-col items-center justify-center gap-0.5 text-xs ${
                active ? "font-bold text-brand" : "font-semibold text-muted"
              }`}
            >
              <Icon name={tab.icon} />
              {t(tab.label)}
            </Link>
          );
        })}
      </nav>
    </>
  );
}
