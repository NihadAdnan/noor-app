import Link from "next/link";
import { and, desc, eq, ilike, or, sql, type SQL } from "drizzle-orm";
import { db, schema } from "@/db";
import { ORDER_STATUSES } from "@/db/schema";
import { StatusBadge, input } from "@/components/admin-ui";
import { formatDateTime, taka } from "@/lib/format";
import { requireAdmin } from "@/lib/admin-auth";

const { orders } = schema;
const tabs = ["all", ...ORDER_STATUSES, "returns"] as const;

export default async function OrdersAdmin({ searchParams }: PageProps<"/admin/orders">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = (typeof sp.status === "string" ? sp.status : "all") as (typeof tabs)[number];
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const where: SQL[] = [];
  if (status === "returns") where.push(sql`${orders.returnReason} is not null`);
  else if (status !== "all" && (ORDER_STATUSES as readonly string[]).includes(status)) where.push(eq(orders.status, status as never));
  if (q) where.push(or(ilike(orders.number, `%${q}%`), ilike(orders.phone, `%${q.replace(/\D/g, "") || q}%`), ilike(orders.name, `%${q}%`))!);
  const rows = await db
    .select()
    .from(orders)
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(orders.id))
    .limit(200);

  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-extrabold">Orders</h1>
      <form className="flex gap-2">
        <input type="hidden" name="status" value={status} />
        <label htmlFor="q" className="sr-only">Search orders</label>
        <input id="q" name="q" defaultValue={q} placeholder="Order number, phone or name" className={input} />
        <button className="h-11 rounded-lg bg-brand px-4 text-sm font-bold text-on-brand">Search</button>
      </form>
      <nav aria-label="Filter by status" className="no-scrollbar flex gap-1.5 overflow-x-auto">
        {tabs.map((t) => (
          <Link
            key={t}
            href={`/admin/orders?status=${t}${q ? `&q=${encodeURIComponent(q)}` : ""}`}
            aria-current={t === status ? "page" : undefined}
            className={`flex h-10 flex-none items-center rounded-full px-3.5 text-sm font-semibold capitalize ${
              t === status ? "bg-brand text-on-brand" : "border border-line bg-surface"
            }`}
          >
            {t}
          </Link>
        ))}
      </nav>
      <div className="overflow-x-auto rounded-2xl border border-line bg-surface">
        <table className="w-full min-w-[640px] text-sm">
          <thead className="border-b border-line text-left text-xs text-muted">
            <tr>
              <th className="px-4 py-3">Order</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">Payment</th>
              <th className="px-4 py-3 text-right">Total</th>
              <th className="px-4 py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            {rows.map((o) => (
              <tr key={o.id} className="hover:bg-sand">
                <td className="px-4 py-3">
                  <Link href={`/admin/orders/${o.id}`} className="font-bold text-brand underline-offset-2 hover:underline">
                    {o.number}
                  </Link>
                  <span className="block text-xs text-muted">{formatDateTime(o.createdAt)}</span>
                </td>
                <td className="px-4 py-3">
                  {o.name}
                  <span className="block text-xs text-muted">{o.phone} · {o.district}</span>
                </td>
                <td className="px-4 py-3 uppercase">
                  {o.paymentMethod}
                  <span className={`block text-xs normal-case ${o.paymentStatus === "failed" ? "text-danger" : "text-muted"}`}>{o.paymentStatus}</span>
                </td>
                <td className="px-4 py-3 text-right font-bold">{taka(o.total)}</td>
                <td className="px-4 py-3">
                  <StatusBadge status={o.status} />
                  {o.returnReason && o.status !== "returned" && <span className="ml-1 text-xs font-bold text-danger">return asked</span>}
                </td>
              </tr>
            ))}
            {!rows.length && (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-muted">No orders here.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
