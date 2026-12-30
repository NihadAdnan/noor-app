import Link from "next/link";
import { notFound } from "next/navigation";
import type { OrderStatus } from "@/db/schema";
import { Card, StatusBadge, btn, btnGhost, textarea } from "@/components/admin-ui";
import { delivery, paymentOptions } from "@/lib/config";
import { formatDateTime, formatPhone, taka } from "@/lib/format";
import { PHONE_NOT_CHECKED, getOrderById } from "@/lib/orders";
import { changeStatus, markCodCollected, saveNote } from "./actions";
import { requireAdmin } from "@/lib/admin-auth";

const next: Partial<Record<OrderStatus, { to: OrderStatus; label: string }>> = {
  placed: { to: "confirmed", label: "Confirm order" },
  confirmed: { to: "packed", label: "Mark packed" },
  packed: { to: "shipped", label: "Mark shipped" },
  shipped: { to: "delivered", label: "Mark delivered" },
};

export default async function OrderAdmin({ params }: PageProps<"/admin/orders/[id]">) {
  await requireAdmin();
  const id = Number((await params).id);
  const data = Number.isInteger(id) ? await getOrderById(id) : null;
  if (!data) notFound();
  const { order, items, events } = data;
  const step = next[order.status];
  const method = paymentOptions.find((p) => p.id === order.paymentMethod)!;
  const phoneNotChecked = order.status === "placed" && events.some((e) => e.message === PHONE_NOT_CHECKED);
  const testPayment = order.paymentRef?.startsWith("TEST-");
  const open = !["cancelled", "returned", "delivered"].includes(order.status);

  return (
    <div className="space-y-4">
      <Link href="/admin/orders" className="text-sm font-semibold text-brand">← Orders</Link>
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-2xl font-extrabold">{order.number}</h1>
        <StatusBadge status={order.status} />
        <span className="text-sm text-muted">{formatDateTime(order.createdAt)}</span>
      </div>

      <div className="flex flex-wrap gap-2">
        {step && (
          <form action={changeStatus.bind(null, order.id, step.to)}>
            <button className={btn}>{step.label}</button>
          </form>
        )}
        {order.paymentStatus !== "paid" && order.status !== "cancelled" && (
          <form action={markCodCollected.bind(null, order.id)}>
            <button className={btnGhost}>{order.paymentMethod === "cod" ? "Cash collected" : "Mark as paid"}</button>
          </form>
        )}
        {order.status === "delivered" && (
          <form action={changeStatus.bind(null, order.id, "returned")}>
            <button className={btnGhost}>Mark returned</button>
          </form>
        )}
        {open && (
          <form action={changeStatus.bind(null, order.id, "cancelled")}>
            <button className={`${btnGhost} text-danger`}>Cancel order</button>
          </form>
        )}
      </div>
      {order.status === "placed" && (
        <p className="text-sm text-muted">Call the customer to confirm before shipping, especially for large cash-on-delivery orders.</p>
      )}

      {phoneNotChecked && (
        <p className="rounded-xl bg-danger-soft p-3 text-sm">
          <strong className="text-danger">Phone number not checked.</strong> SMS codes are not connected, so anyone could have typed this
          number. Call it before you confirm the order.
        </p>
      )}
      {testPayment && (
        <p className="rounded-xl bg-danger-soft p-3 text-sm">
          <strong className="text-danger">Test payment.</strong> This order says “paid”, but no money was received.
        </p>
      )}

      {order.returnReason && (
        <p className="rounded-xl bg-danger-soft p-3 text-sm">
          <strong className="text-danger">Return requested:</strong> {order.returnReason}
        </p>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Customer">
          <p className="font-bold">{order.name}</p>
          <p className="mt-1 text-sm">
            <a href={`tel:${order.phone}`} className="font-semibold text-brand">{formatPhone(order.phone)}</a>
            {order.email && <> · {order.email}</>}
          </p>
          <p className="mt-2 text-sm">
            {order.address}
            <br />
            {order.area}, {order.district} · {delivery.zones[order.zone].label}
          </p>
          {order.note && <p className="mt-2 rounded-lg bg-sand-2 p-2 text-sm">Note: {order.note}</p>}
        </Card>

        <Card title="Payment">
          <p className="text-sm">
            {method.name} · <strong className={order.paymentStatus === "failed" ? "text-danger" : ""}>{order.paymentStatus}</strong>
            {order.paymentRef && <span className="text-muted"> · {order.paymentRef}</span>}
          </p>
          <dl className="mt-3 space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{taka(order.subtotal)}</dd></div>
            {order.discount > 0 && <div className="flex justify-between"><dt className="text-muted">Discount ({order.couponCode})</dt><dd>−{taka(order.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-muted">Delivery</dt><dd>{taka(order.deliveryFee)}</dd></div>
            <div className="flex justify-between text-base font-extrabold"><dt>Total</dt><dd>{taka(order.total)}</dd></div>
          </dl>
        </Card>

        <Card title="Items">
          <ul className="divide-y divide-line text-sm">
            {items.map((it) => (
              <li key={it.id} className="flex justify-between gap-3 py-2">
                <span>
                  <Link href={`/admin/products/${it.productId}`} className="font-semibold hover:text-brand">{it.qty} × {it.title}</Link>
                  {it.variant && <span className="block text-xs text-muted">{it.variant}</span>}
                </span>
                <span className="font-bold">{taka(it.price * it.qty)}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card title="History">
          <ol className="space-y-2 text-sm">
            {events.map((e) => (
              <li key={e.id} className="flex justify-between gap-3">
                <span>
                  <span className="font-semibold capitalize">{e.status.replace("_", " ")}</span>
                  {e.message && <span className="text-muted"> · {e.message}</span>}
                </span>
                <span className="flex-none text-xs text-muted">{formatDateTime(e.createdAt)}</span>
              </li>
            ))}
          </ol>
          <form action={saveNote.bind(null, order.id)} className="mt-4 space-y-2">
            <label htmlFor="note" className="block text-sm font-bold">Internal note</label>
            <textarea id="note" name="note" rows={3} defaultValue={order.adminNote} className={textarea} />
            <button className={btnGhost}>Save note</button>
          </form>
        </Card>
      </div>
      <p className="text-xs text-muted">
        Customer tracking link: <Link href={`/order/${order.token}`} className="text-brand underline">/order/{order.token}</Link>
      </p>
    </div>
  );
}
