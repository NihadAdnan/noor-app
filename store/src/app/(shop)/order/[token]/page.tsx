import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Icon } from "@/components/icons";
import { delivery, paymentOptions, store } from "@/lib/config";
import type { Key } from "@/lib/bn";
import { getT } from "@/lib/i18n-server";
import { canRequestReturn, getOrderByToken } from "@/lib/orders";
import { onlinePaymentWorks, smsWorks } from "@/lib/services";
import { variantIn } from "@/lib/variant";
import { askForReturn, payOnDelivery } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  return { title: (await getT()).t("Your order"), robots: { index: false } };
}

const flow: { status: string; label: Key }[] = [
  { status: "placed", label: "Order placed" },
  { status: "confirmed", label: "Confirmed" },
  { status: "packed", label: "Packed" },
  { status: "shipped", label: "Shipped with courier" },
  { status: "delivered", label: "Delivered" },
];

export default async function OrderPage({ params, searchParams }: PageProps<"/order/[token]">) {
  const { token } = await params;
  const sp = await searchParams;
  const data = await getOrderByToken(token);
  if (!data) notFound();
  const { order, items, events } = data;
  const { t, tr, taka, digits, day, dayAndTime, phone } = await getT();
  const justPlaced = sp.placed === "1" || sp.paid === "1";
  const method = paymentOptions.find((p) => p.id === order.paymentMethod)!;
  const reached = flow.findIndex((f) => f.status === order.status);
  const whenOf = (s: string) => events.find((e) => e.status === s)?.createdAt;
  const paymentNeeded = order.paymentMethod !== "cod" && order.paymentStatus !== "paid" && order.status !== "cancelled";
  const returnable = canRequestReturn(order, events);
  const wa = store.whatsapp && `https://wa.me/${store.whatsapp}?text=${encodeURIComponent(`Assalamu alaikum, about my order ${order.number}`)}`;

  return (
    <div className="mx-auto max-w-xl pb-8">
      <section className="border-b border-line bg-surface px-6 pb-6 pt-8 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-brand-soft text-brand">
          <Icon name={order.status === "cancelled" ? "close" : "check"} size={32} strokeWidth={2.4} />
        </div>
        <h1 className="mt-4 text-[22px] font-extrabold leading-tight">
          {order.status === "cancelled"
            ? t("This order was cancelled")
            : justPlaced
              ? t("Order placed. Jazakallahu khairan!")
              : t("Order {number}", { number: order.number })}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {t("Order {number}", { number: order.number })} · {taka(order.total)} · {tr(method.name)}
          <br />
          {smsWorks()
            ? t("Updates go to {phone} by SMS.", { phone: phone(order.phone) })
            : t("We call {phone} to confirm before it ships.", { phone: phone(order.phone) })}
        </p>
      </section>

      {paymentNeeded && (
        <section className="mx-4 mt-4 rounded-2xl border border-danger/30 bg-danger-soft p-4">
          <p className="font-bold text-danger">
            {order.paymentStatus === "failed" ? t("Your payment didn't go through") : t("Payment not completed yet")}
          </p>
          <p className="mt-1 text-sm">{t("Your items are reserved. Try again, or pay in cash when the order arrives.")}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            {onlinePaymentWorks() && (
              <Link href={`/pay/${order.token}`} className="inline-flex h-11 items-center rounded-xl bg-brand px-4 text-sm font-bold text-on-brand">
                {t("Try {name} again", { name: tr(method.name) })}
              </Link>
            )}
            <form action={payOnDelivery.bind(null, order.token)}>
              <button className="h-11 rounded-xl border border-line-strong bg-surface px-4 text-sm font-bold">
                {t("Pay cash on delivery")}
              </button>
            </form>
          </div>
        </section>
      )}

      {order.status !== "cancelled" && order.status !== "returned" && (
        <section className="mx-4 mt-4 rounded-2xl border border-line bg-surface p-4">
          <h2 className="text-base font-extrabold">
            {order.status === "delivered" ? t("Delivered") : t("Arriving in {eta}", { eta: tr(delivery.zones[order.zone].eta) })}
          </h2>
          <p className="mb-3 text-[13px] text-muted">
            {tr(order.area)}, {tr(order.district)}
          </p>
          <ol>
            {flow.map((f, i) => {
              const done = i <= reached;
              const at = whenOf(f.status);
              return (
                <li key={f.status} className="flex gap-3">
                  <div className="flex w-5 flex-col items-center">
                    <span
                      className={`h-5 w-5 flex-none rounded-full border-2 ${done ? "border-brand bg-brand" : i === reached + 1 ? "border-brand bg-surface" : "border-line-strong bg-surface"}`}
                    />
                    {i < flow.length - 1 && <span className={`min-h-6 w-0.5 flex-1 ${i < reached ? "bg-brand" : "bg-line"}`} />}
                  </div>
                  <div className="pb-3.5">
                    <p className={`text-sm ${done ? "font-bold" : "font-medium text-muted"}`}>{t(f.label)}</p>
                    {at && <p className="mt-0.5 text-xs text-muted">{dayAndTime(at)}</p>}
                  </div>
                </li>
              );
            })}
          </ol>
        </section>
      )}

      <section className="mx-4 mt-4 rounded-2xl border border-line bg-surface p-4">
        <h2 className="mb-3 text-base font-extrabold">{t("Items")}</h2>
        <ul className="space-y-2 text-sm">
          {items.map((it) => (
            <li key={it.id} className="flex justify-between gap-3">
              <span>
                {digits(it.qty)} × {tr(it.title)}
                {it.variant && <span className="block text-xs text-muted">{variantIn(tr, it.variant)}</span>}
              </span>
              <span className="flex-none font-bold">{taka(it.price * it.qty)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-3 space-y-1.5 border-t border-line pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-muted">{t("Subtotal")}</dt><dd>{taka(order.subtotal)}</dd></div>
          {order.discount > 0 && (
            <div className="flex justify-between"><dt className="text-muted">{t("Discount ({code})", { code: order.couponCode ?? "" })}</dt><dd>−{taka(order.discount)}</dd></div>
          )}
          <div className="flex justify-between"><dt className="text-muted">{t("Delivery")}</dt><dd>{order.deliveryFee ? taka(order.deliveryFee) : t("Free")}</dd></div>
          <div className="flex justify-between text-base font-extrabold"><dt>{t("Total")}</dt><dd>{taka(order.total)}</dd></div>
          <div className="flex justify-between"><dt className="text-muted">{t("Payment")}</dt><dd>{order.paymentStatus === "paid" ? t("Paid · {name}", { name: tr(method.name) }) : tr(method.name)}</dd></div>
        </dl>
        <p className="mt-3 text-xs text-muted">
          {t("Placed {date}", { date: day(order.createdAt) })} · {order.address}, {tr(order.area)}, {tr(order.district)}
        </p>
      </section>

      {order.returnReason && (
        <p className="mx-4 mt-4 rounded-2xl border border-line bg-surface p-4 text-sm">
          <strong>{t("Return requested.")}</strong> {t("We will call you within 1 working day to arrange pickup.")}
        </p>
      )}
      {returnable && (
        <details className="mx-4 mt-4 rounded-2xl border border-line bg-surface">
          <summary className="flex min-h-12 cursor-pointer list-none items-center px-4 font-bold">{t("Request a return")}</summary>
          <form action={askForReturn.bind(null, order.token)} className="px-4 pb-4">
            <label htmlFor="reason" className="mb-1.5 block text-[13px] font-bold">
              {t("What went wrong?")}
            </label>
            <textarea id="reason" name="reason" rows={3} required className="w-full rounded-xl border border-line-strong bg-surface p-3" />
            <p className="mt-1 text-xs text-muted">{t("Damaged or wrong items can be returned within {days} days.", { days: delivery.returnDays })}</p>
            <button className="mt-3 h-11 rounded-xl bg-brand px-4 text-sm font-bold text-on-brand">{t("Send request")}</button>
          </form>
        </details>
      )}

      <div className="mx-4 mt-6 flex flex-col gap-2.5">
        {wa && <a href={wa} target="_blank" rel="noopener noreferrer" className="flex h-13 items-center justify-center gap-2 rounded-2xl bg-brand py-3.5 font-bold text-on-brand">
          <Icon name="chat" size={20} /> {t("Questions? Message us on WhatsApp")}
        </a>}
        <Link href="/" className="flex h-13 items-center justify-center rounded-2xl border border-line-strong bg-surface py-3.5 font-bold">
          {t("Continue shopping")}
        </Link>
        <p className="text-center text-xs text-muted">{t("Keep this page's link to track your order anytime.")}</p>
      </div>
    </div>
  );
}
