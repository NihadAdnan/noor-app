import type { Metadata } from "next";
import { CheckoutForm } from "./checkout-form";
import { delivery, districts, paymentOptions } from "@/lib/config";
import { paymentSandbox } from "@/lib/payments";
import { smsSandbox } from "@/lib/sms";
import { currentCustomer } from "@/lib/customer-auth";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const me = await currentCustomer();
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
