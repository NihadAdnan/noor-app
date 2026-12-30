import type { Metadata } from "next";
import { getT } from "@/lib/i18n-server";
import { MyOrders } from "./my-orders";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t("My orders"), robots: { index: false } };
}

export default async function OrdersPage() {
  const { t } = await getT();
  return (
    <div className="mx-auto max-w-xl px-4 pt-4">
      <h1 className="text-2xl font-extrabold">{t("My orders")}</h1>
      <p className="mt-1 text-sm text-muted">{t("Orders placed on this phone.")}</p>
      <MyOrders />
    </div>
  );
}
