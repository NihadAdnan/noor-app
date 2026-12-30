"use client";

import Link from "next/link";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { delivery } from "@/lib/config";
import { Icon } from "./icons";
import { useT } from "./lang";
import { variantIn } from "@/lib/variant";
import { ProductImage } from "./product-image";

export type CartLine = {
  key: string;
  productId: number;
  slug: string;
  title: string;
  image?: string;
  icon?: string;
  price: number;
  size?: string;
  color?: string;
  variant: string;
  qty: number;
  stock: number;
};

const KEY = "cart.v1";
const listeners = new Set<() => void>();
let cache: CartLine[] | null = null;

function read(): CartLine[] {
  if (cache) return cache;
  try {
    cache = JSON.parse(localStorage.getItem(KEY) ?? "[]");
  } catch {
    cache = [];
  }
  return cache!;
}
function write(lines: CartLine[]) {
  cache = lines;
  localStorage.setItem(KEY, JSON.stringify(lines));
  listeners.forEach((l) => l());
}
function subscribe(cb: () => void) {
  listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) {
      cache = null;
      cb();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(cb);
    window.removeEventListener("storage", onStorage);
  };
}
const EMPTY: CartLine[] = [];

type Ctx = {
  lines: CartLine[];
  count: number;
  subtotal: number;
  add: (line: Omit<CartLine, "key">) => void;
  setQty: (key: string, qty: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  open: boolean;
  setOpen: (o: boolean) => void;
};

const CartContext = createContext<Ctx | null>(null);

export function useCart() {
  const c = useContext(CartContext);
  if (!c) throw new Error("useCart must be used inside CartProvider");
  return c;
}

export type Shopper = { name: string } | null;

/** newAccounts: whether an account can be opened now (that needs a code by SMS) */
export function CartProvider({
  children,
  shopper = null,
  newAccounts,
}: {
  children: React.ReactNode;
  shopper?: Shopper;
  newAccounts: boolean;
}) {
  const lines = useSyncExternalStore(subscribe, read, () => EMPTY);
  const [open, setOpen] = useState(false);

  const add = useCallback((line: Omit<CartLine, "key">) => {
    const key = `${line.productId}|${line.size ?? ""}|${line.color ?? ""}`;
    const cur = read();
    const existing = cur.find((l) => l.key === key);
    const next = existing
      ? cur.map((l) => (l.key === key ? { ...l, qty: Math.min(l.stock, l.qty + line.qty) } : l))
      : [...cur, { ...line, key }];
    write(next);
    setOpen(true);
  }, []);
  const setQty = useCallback((key: string, qty: number) => {
    write(read().map((l) => (l.key === key ? { ...l, qty: Math.max(1, Math.min(l.stock, qty)) } : l)));
  }, []);
  const remove = useCallback((key: string) => write(read().filter((l) => l.key !== key)), []);
  const clear = useCallback(() => write([]), []);

  const value = useMemo(() => {
    const count = lines.reduce((s, l) => s + l.qty, 0);
    const subtotal = lines.reduce((s, l) => s + l.qty * l.price, 0);
    return { lines, count, subtotal, add, setQty, remove, clear, open, setOpen };
  }, [lines, add, setQty, remove, clear, open]);

  return (
    <CartContext.Provider value={value}>
      {children}
      <CartDrawer shopper={shopper} newAccounts={newAccounts} />
    </CartContext.Provider>
  );
}

export function CartButton() {
  const { count, setOpen } = useCart();
  const { t, digits } = useT();
  return (
    <button
      type="button"
      onClick={() => setOpen(true)}
      aria-label={count === 1 ? t("Cart, 1 item") : t("Cart, {count} items", { count })}
      className="relative flex h-11 w-11 items-center justify-center rounded-full hover:bg-sand-2"
    >
      <Icon name="bag" />
      {count > 0 && (
        <span className="absolute right-0.5 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-xs font-bold text-on-brand">
          {digits(count)}
        </span>
      )}
    </button>
  );
}

export function FreeDeliveryBar({ subtotal }: { subtotal: number }) {
  const { t, taka } = useT();
  const left = delivery.freeThreshold - subtotal;
  const pct = Math.min(100, Math.round((subtotal / delivery.freeThreshold) * 100));
  return (
    <div className="rounded-xl bg-brand-soft px-3.5 py-3">
      <p className="text-[13px] font-bold text-brand">
        {left > 0 ? t("Add {price} more for free delivery", { price: taka(left) }) : t("You've unlocked free delivery")}
      </p>
      <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line-strong">
        <div className="h-full rounded-full bg-brand transition-[width]" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function CartDrawer({ shopper, newAccounts }: { shopper: Shopper; newAccounts: boolean }) {
  const { lines, subtotal, setQty, remove, open, setOpen } = useCart();
  const { t, tr, taka } = useT();
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
      prev?.focus();
    };
  }, [open, setOpen]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-stretch sm:justify-end">
      <button aria-label={t("Close cart")} className="absolute inset-0 bg-black/60" onClick={() => setOpen(false)} />
      <div
        ref={panel}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={t("Your cart")}
        className="relative flex max-h-[88dvh] w-full flex-col rounded-t-3xl bg-sand outline-none sm:max-h-none sm:max-w-md sm:rounded-none"
      >
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <h2 className="text-lg font-extrabold">{t("Your cart")}</h2>
          <button
            onClick={() => setOpen(false)}
            aria-label={t("Close")}
            className="flex h-11 w-11 items-center justify-center rounded-full hover:bg-sand-2"
          >
            <Icon name="close" />
          </button>
        </div>
        {lines.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-base font-bold">{t("Your cart is empty")}</p>
            <p className="mt-1 text-sm text-muted">{t("Find something for your prayers and your home.")}</p>
            <Link
              href="/"
              onClick={() => setOpen(false)}
              className="mt-5 inline-flex h-12 items-center rounded-xl bg-brand px-6 font-bold text-on-brand"
            >
              {t("Start shopping")}
            </Link>
          </div>
        ) : (
          <>
            <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4">
              <FreeDeliveryBar subtotal={subtotal} />
              <ul className="space-y-3">
                {lines.map((l) => (
                  <li key={l.key} className="flex gap-3 rounded-2xl border border-line bg-surface p-2.5">
                    <Link
                      href={`/p/${l.slug}`}
                      onClick={() => setOpen(false)}
                      className="h-20 w-20 flex-none overflow-hidden rounded-xl"
                    >
                      <ProductImage src={l.image} alt={tr(l.title)} icon={l.icon} />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-2 text-sm font-semibold leading-snug">{tr(l.title)}</p>
                      {l.variant && <p className="mt-0.5 text-xs text-muted">{variantIn(tr, l.variant)}</p>}
                      <div className="mt-2 flex items-center justify-between">
                        <Stepper
                          value={l.qty}
                          max={l.stock}
                          onChange={(q) => setQty(l.key, q)}
                          label={tr(l.title)}
                        />
                        <span className="text-sm font-extrabold">{taka(l.price * l.qty)}</span>
                      </div>
                    </div>
                    <button
                      onClick={() => remove(l.key)}
                      aria-label={t("Remove {title}", { title: tr(l.title) })}
                      className="flex h-11 w-11 flex-none items-center justify-center rounded-full text-muted hover:bg-sand-2"
                    >
                      <Icon name="trash" size={18} />
                    </button>
                  </li>
                ))}
              </ul>
            </div>
            <div className="border-t border-line bg-surface px-4 py-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
              <div className="mb-3 flex justify-between text-base">
                <span className="text-muted">{t("Subtotal")}</span>
                <span className="font-extrabold">{taka(subtotal)}</span>
              </div>
              {shopper || !newAccounts ? (
                <>
                  <Link
                    href="/checkout"
                    onClick={() => setOpen(false)}
                    className="flex h-13 items-center justify-center rounded-2xl bg-brand py-3.5 text-base font-bold text-on-brand hover:bg-brand-dark"
                  >
                    {t("Checkout")}
                  </Link>
                  {shopper ? (
                    <p className="mt-2 text-center text-xs text-muted">{t("Checking out as {name}", { name: shopper.name })}</p>
                  ) : (
                    <Link
                      href="/account/login?next=/checkout"
                      onClick={() => setOpen(false)}
                      className="mt-1 flex min-h-11 items-center justify-center text-sm font-semibold underline"
                    >
                      {t("Have an account? Log in")}
                    </Link>
                  )}
                </>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-2">
                    <Link
                      href="/account/login?next=/checkout"
                      onClick={() => setOpen(false)}
                      className="flex h-13 items-center justify-center rounded-2xl bg-brand py-3.5 text-[15px] font-bold text-on-brand hover:bg-brand-dark"
                    >
                      {t("Log in to checkout")}
                    </Link>
                    <Link
                      href="/account/login?mode=signup&next=/checkout"
                      onClick={() => setOpen(false)}
                      className="flex h-13 items-center justify-center rounded-2xl border border-brand py-3.5 text-[15px] font-bold text-brand hover:bg-brand-soft"
                    >
                      {t("Create account")}
                    </Link>
                  </div>
                  <p className="mt-2 text-center text-xs text-muted">
                    {t("Save your address and track every order.")}{" "}
                    <Link
                      href="/checkout?guest=1"
                      onClick={() => setOpen(false)}
                      className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline"
                    >
                      {t("Continue as guest")}
                    </Link>
                  </p>
                </>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function Stepper({
  value,
  onChange,
  max = 99,
  label,
}: {
  value: number;
  onChange: (n: number) => void;
  max?: number;
  label: string;
}) {
  const { t, digits } = useT();
  const h = "h-11 w-11";
  return (
    <div className="flex items-center rounded-xl border border-line bg-surface">
      <button
        type="button"
        className={`${h} flex items-center justify-center disabled:opacity-40`}
        onClick={() => onChange(value - 1)}
        disabled={value <= 1}
        aria-label={t("Decrease quantity of {title}", { title: label })}
      >
        <Icon name="minus" size={16} />
      </button>
      <span className="w-7 text-center text-sm font-bold" aria-live="polite">
        {digits(value)}
      </span>
      <button
        type="button"
        className={`${h} flex items-center justify-center disabled:opacity-40`}
        onClick={() => onChange(value + 1)}
        disabled={value >= max}
        aria-label={t("Increase quantity of {title}", { title: label })}
      >
        <Icon name="plus" size={16} />
      </button>
    </div>
  );
}

/* Orders placed on this device, so "My orders" works without an account. */
const ORDERS_KEY = "orders.v1";
export function rememberOrder(token: string) {
  try {
    const cur: string[] = JSON.parse(localStorage.getItem(ORDERS_KEY) ?? "[]");
    if (!cur.includes(token)) localStorage.setItem(ORDERS_KEY, JSON.stringify([token, ...cur].slice(0, 50)));
  } catch {}
}
export function savedOrderTokens(): string[] {
  try {
    return JSON.parse(localStorage.getItem(ORDERS_KEY) ?? "[]");
  } catch {
    return [];
  }
}

const noop = () => () => {};
/** False during server render and the first client render; true after hydration. */
export function useHydrated() {
  return useSyncExternalStore(noop, () => true, () => false);
}
