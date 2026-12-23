import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { CheckoutForm } from "./checkout-form";
import { delivery, districts, paymentOptions } from "@/lib/config";
import { paymentSandbox } from "@/lib/payments";
import { smsSandbox } from "@/lib/sms";
import { currentCustomer } from "@/lib/customer-auth";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage({ searchParams }: PageProps<"/checkout">) {
  const me = await currentCustomer();
  // Account first: guests see log in / sign up, and can still choose "Continue as guest".
  if (!me && (await searchParams).guest !== "1") redirect("/account/login?next=/checkout");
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
      payments={paymentOptions.map((p) => ({ ...p }))}
      freeThreshold={delivery.freeThreshold}
      paymentSandbox={paymentSandbox()}
      smsSandbox={smsSandbox()}
    />
  );
}
