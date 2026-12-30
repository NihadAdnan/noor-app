import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { currentCustomer } from "@/lib/customer-auth";
import { districts } from "@/lib/config";
import type { Key } from "@/lib/bn";
import { getT } from "@/lib/i18n-server";
import { getOrdersForCustomer } from "@/lib/orders";
import { LogoutButton, ProfileForm } from "./profile-form";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t("My account"), robots: { index: false } };
}

const statusLabel: Record<string, Key> = {
  placed: "Placed",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "On the way",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export default async function AccountPage() {
  const me = await currentCustomer();
  if (!me) redirect("/account/login");
  const { t, taka, day, phone, digits } = await getT();
  const orders = await getOrdersForCustomer(me.id);

  return (
    <div className="mx-auto max-w-xl space-y-4 px-4 pb-10 pt-5">
      <section className="flex items-center gap-3 night rounded-2xl p-5">
        <span className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-white/15 text-lg font-extrabold">
          {me.name.trim().charAt(0).toUpperCase()}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-xs opacity-80">{t("Assalamu alaikum")}</p>
          <h1 className="truncate text-xl font-extrabold">{me.name}</h1>
          <p className="text-sm opacity-90">{phone(me.phone)}</p>
        </div>
        <LogoutButton />
      </section>

      <section className="rounded-2xl border border-line bg-surface p-4">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-base font-extrabold">{t("My orders")}</h2>
          <span className="text-sm text-muted">{digits(orders.length)}</span>
        </div>
        {orders.length === 0 ? (
          <div className="py-4 text-center">
            <p className="text-sm text-muted">{t("No orders yet.")}</p>
            <Link href="/" className="mt-3 inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-bold text-on-brand">
              {t("Start shopping")}
            </Link>
          </div>
        ) : (
          <ul className="space-y-2">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/order/${o.token}`}
                  className="flex min-h-14 items-center justify-between gap-3 rounded-xl border border-line px-3 py-2 hover:border-brand"
                >
                  <span>
                    <span className="block text-sm font-bold">{o.number}</span>
                    <span className="block text-xs text-muted">
                      {day(o.createdAt)} · {taka(o.total)}
                    </span>
                  </span>
                  <span className="flex items-center gap-1 text-sm font-bold text-brand">
                    {t(statusLabel[o.status])}
                    <Icon name="chevron" size={16} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ProfileForm
        districts={districts}
        initial={{
          name: me.name,
          email: me.email ?? "",
          district: me.district,
          area: me.area,
          address: me.address,
        }}
      />
    </div>
  );
}
