import Link from "next/link";
import { AppPromoBar } from "@/components/app-promo";
import { CartProvider } from "@/components/cart";
import { LangButton, ThemeButton } from "@/components/lang";
import { BottomNav, Header } from "@/components/shop-chrome";
import { getCategories } from "@/lib/catalog";
import { appPromoState } from "@/lib/app-promo";
import { currentCustomer } from "@/lib/customer-auth";
import { store } from "@/lib/config";
import { getT, getTheme } from "@/lib/i18n-server";
import { onlinePaymentWorks, smsWorks } from "@/lib/services";

// Catalogue, stock and orders change all the time: render every request fresh.
export const dynamic = "force-dynamic";

const choice = "h-11 rounded-full border border-line-strong px-4 text-sm font-semibold hover:bg-sand-2";

export default async function ShopLayout({ children }: LayoutProps<"/">) {
  const [categories, me, promo, { t, tr, digits }, theme] = await Promise.all([
    getCategories(),
    currentCustomer(),
    appPromoState(),
    getT(),
    getTheme(),
  ]);
  const shopper = me ? { name: me.name } : null;
  return (
    <CartProvider shopper={shopper} newAccounts={smsWorks()}>
      {promo.showBar && <AppPromoBar />}
      <Header name={tr(store.name)} categories={categories.map((c) => ({ slug: c.slug, name: tr(c.name) }))} shopper={shopper} />
      <main className="mx-auto min-h-[60dvh] max-w-6xl">{children}</main>
      <footer className="mt-10 border-t border-line bg-surface">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-8 text-sm sm:grid-cols-3">
          <div>
            <p className="font-extrabold text-brand">{tr(store.name)}</p>
            <p className="mt-1 text-muted">{tr(store.tagline)}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <LangButton className={choice} />
              <ThemeButton key={theme} initial={theme} className={choice} />
            </div>
          </div>
          <nav aria-label={t("Help")} className="flex flex-col">
            <Link href="/shipping" className="flex min-h-11 items-center hover:text-brand">{t("Delivery & returns")}</Link>
            <Link href="/privacy" className="flex min-h-11 items-center hover:text-brand">{t("Privacy policy")}</Link>
            <Link href="/about" className="flex min-h-11 items-center hover:text-brand">{t("About us")}</Link>
            <Link href="/contact" className="flex min-h-11 items-center hover:text-brand">{t("Contact us")}</Link>
          </nav>
          <p className="text-muted">
            {onlinePaymentWorks() ? t("Cash on delivery · bKash · Nagad · Card") : t("Cash on delivery")}
            <br />© {digits(new Date().getFullYear())} {tr(store.name)}
          </p>
        </div>
      </footer>
      <BottomNav />
    </CartProvider>
  );
}
