import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { paymentOptions } from "@/lib/config";
import { taka } from "@/lib/format";
import { getOrderByToken } from "@/lib/orders";
import { paymentSandbox } from "@/lib/payments";
import { approveTestPayment, failTestPayment } from "./actions";

export const metadata: Metadata = { title: "Payment", robots: { index: false } };

/** Test payment page. Only used while PAYMENT_MODE is "sandbox". */
export default async function PayPage({ params }: PageProps<"/pay/[token]">) {
  const { token } = await params;
  const data = await getOrderByToken(token);
  if (!data) notFound();
  const { order } = data;
  if (order.paymentMethod === "cod" || order.paymentStatus === "paid") redirect(`/order/${token}`);
  if (!paymentSandbox()) redirect(`/order/${token}`);
  const method = paymentOptions.find((p) => p.id === order.paymentMethod)!;

  return (
    <div className="mx-auto max-w-md px-4 py-10">
      <div className="rounded-2xl border border-line bg-white p-6 text-center">
        <p className="inline-block rounded-full bg-gold px-3 py-1 text-xs font-extrabold">TEST MODE</p>
        <h1 className="mt-3 text-xl font-extrabold">{method.name} payment</h1>
        <p className="mt-1 text-sm text-muted">Order {order.number}</p>
        <p className="mt-4 text-3xl font-extrabold">{taka(order.total)}</p>
        <p className="mt-4 text-sm text-muted">
          Real payments are not connected yet. Use these buttons to try what customers will see after paying, or after a
          failed payment.
        </p>
        <form action={approveTestPayment.bind(null, token)} className="mt-6">
          <button className="h-13 w-full rounded-2xl bg-brand py-3.5 font-bold text-white">Approve test payment</button>
        </form>
        <form action={failTestPayment.bind(null, token)} className="mt-2">
          <button className="h-12 w-full rounded-2xl border border-line-strong bg-white font-bold">Fail or cancel</button>
        </form>
      </div>
    </div>
  );
}
