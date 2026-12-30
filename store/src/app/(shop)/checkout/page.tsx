import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm } from "./checkout-form";
import { delivery, districts, paymentOptions } from "@/lib/config";
import { getT } from "@/lib/i18n-server";
import { hasTestPayments, onlinePaymentWorks, smsWorks } from "@/lib/services";
import { currentCustomer } from "@/lib/customer-auth";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t("Checkout"), robots: { index: false } };
}

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const me = await currentCustomer();
  const { tr } = await getT();
  // Account first: guests see log in / sign up, and can still choose "Continue as guest".
  // Without SMS there are no new accounts, so guests go straight on.
  if (!me && smsWorks() && (await searchParams).guest !== "1") redirect("/account/login?next=/checkout");
  return (
    <CheckoutForm
      key={me?.id ?? "guest"}
      customer={
        me
          ? { name: me.name, phone: me.phone, email: me.email ?? "", district: me.district, area: me.area, address: me.address }
          : null
      }
      districts={districts}
      zones={delivery.zones}
      payments={paymentOptions
        .filter((p) => p.id === "cod" || onlinePaymentWorks())
        .map((p) => ({ id: p.id, name: tr(p.name), note: tr(p.note) }))}
      freeThreshold={delivery.freeThreshold}
      testPayments={hasTestPayments()}
      smsWorks={smsWorks()}
    />
  );
}
