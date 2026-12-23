import type { Metadata } from "next";
import { CheckoutForm } from "./checkout-form";
import { delivery, districts, paymentOptions } from "@/lib/config";
import { paymentSandbox } from "@/lib/payments";
import { smsSandbox } from "@/lib/sms";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default function CheckoutPage() {
  return (
    <CheckoutForm
      districts={districts}
      zones={delivery.zones}
      payments={paymentOptions.map((p) => ({ ...p }))}
      freeThreshold={delivery.freeThreshold}
      paymentSandbox={paymentSandbox()}
      smsSandbox={smsSandbox()}
    />
  );
}
