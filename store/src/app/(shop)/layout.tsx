import Link from "next/link";
import { AppPromoBar } from "@/components/app-promo";
import { CartProvider } from "@/components/cart";
import { BottomNav, Header } from "@/components/shop-chrome";
import { getCategories } from "@/lib/catalog";
import { appPromoState } from "@/lib/app-promo";
import { currentCustomer } from "@/lib/customer-auth";
import { store } from "@/lib/config";

// Catalogue, stock and orders change all the time: render every request fresh.
export const dynamic = "force-dynamic";

export default async function ShopLayout({ children }: LayoutProps<"/">) {
  const [categories, me, promo] = await Promise.all([getCategories(), currentCustomer(), appPromoState()]);
  const shopper = me ? { name: me.name } : null;
  return (
    <CartProvider shopper={shopper}>
      {promo.showBar && <AppPromoBar />}
      <Header name={store.name} categories={categories} shopper={shopper} />
      <main className="mx-auto min-h-[60dvh] max-w-6xl">{children}</main>
      <footer className="mt-10 border-t border-line bg-white">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-3">
          <div>
            <p className="font-extrabold text-brand">{store.name}</p>
            <p className="mt-1 text-muted">{store.tagline}.</p>
          </div>
          <nav aria-label="Help" className="flex flex-col gap-2">
            <Link href="/shipping" className="hover:text-brand">Delivery &amp; returns</Link>
            <Link href="/privacy" className="hover:text-brand">Privacy policy</Link>
            <Link href="/about" className="hover:text-brand">About us</Link>
            <Link href="/contact" className="hover:text-brand">Contact us</Link>
          </nav>
          <p className="text-muted">
            Cash on delivery · bKash · Nagad · Card
            <br />© {new Date().getFullYear()} {store.name}
          </p>
        </div>
      </footer>
      <BottomNav />
    </CartProvider>
  );
}
