import Link from "next/link";
import { and, asc, count, desc, gte, inArray, lte, ne, sql, sum } from "drizzle-orm";
import { db, schema } from "@/db";
import { Card, StatusBadge } from "@/components/admin-ui";
import { formatDateTime, taka } from "@/lib/format";
import { daysAgo, startOfTodayDhaka } from "@/lib/time";
import { requireAdmin } from "@/lib/admin-auth";
import { store } from "@/lib/config";

const { orders, products } = schema;

export default async function Dashboard() {
  await requireAdmin();
  const since30 = daysAgo(30);
  const startToday = startOfTodayDhaka();

  const notCancelled = ne(orders.status, "cancelled");
  const today = await db.select({ n: count(), revenue: sum(orders.total) }).from(orders).where(and(gte(orders.createdAt, startToday), notCancelled)).then((r) => r[0]);
  const month = await db.select({ n: count(), revenue: sum(orders.total) }).from(orders).where(and(gte(orders.createdAt, since30), notCancelled)).then((r) => r[0]);
  const todo = await db
    .select()
    .from(orders)
    .where(inArray(orders.status, ["placed", "confirmed", "packed"]))
    .orderBy(asc(orders.createdAt))
    .limit(20);
  const returns = await db.select({ n: count() }).from(orders).where(and(sql`${orders.returnReason} is not null`, ne(orders.status, "returned"))).then((r) => r[0]);
  const lowStock = await db.select().from(products).where(lte(products.stock, 5)).orderBy(asc(products.stock)).limit(10);
  const codDelivered = await db
    .select({ n: count() })
    .from(orders)
    .where(and(gte(orders.createdAt, since30), sql`${orders.paymentMethod} = 'cod'`, sql`${orders.status} = 'delivered'`))
    .then((r) => r[0]);
  const codShipped = await db
    .select({ n: count() })
    .from(orders)
    .where(and(gte(orders.createdAt, since30), sql`${orders.paymentMethod} = 'cod'`, inArray(orders.status, ["shipped", "delivered", "returned"])))
    .then((r) => r[0]);
  const aov = month?.n ? Math.round(Number(month.revenue ?? 0) / month.n) : 0;

  const stats = [
    { label: "Orders today", value: String(today?.n ?? 0), sub: taka(Number(today?.revenue ?? 0)) },
    { label: "Orders, last 30 days", value: String(month?.n ?? 0), sub: taka(Number(month?.revenue ?? 0)) },
    { label: "Average order value", value: taka(aov), sub: "last 30 days" },
    {
      label: "COD delivery success",
      value: codShipped?.n ? `${Math.round(((codDelivered?.n ?? 0) / codShipped.n) * 100)}%` : "–",
      sub: "delivered ÷ shipped, 30 days",
    },
  ];

  // What customers do not see yet, because it is not connected. How to connect it: store/README.md
  const missing = [
    !store.whatsapp && !store.email && "No WhatsApp number or email: customers have no way to contact you. Fill in NEXT_PUBLIC_WHATSAPP or STORE_EMAIL.",
    process.env.SMS_MODE !== "live" && "SMS is not connected: no codes and no messages are sent. Call every customer before you confirm an order.",
    process.env.PAYMENT_MODE !== "live" && "bKash, Nagad and cards are not connected: customers can only choose cash on delivery.",
  ].filter((m): m is string => !!m);

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-extrabold">Dashboard</h1>
      {missing.length > 0 && (
        <Card title="Still to set up">
          <ul className="list-disc space-y-1.5 pl-5 text-sm">
            {missing.map((m) => (
              <li key={m}>{m}</li>
            ))}
          </ul>
        </Card>
      )}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs font-semibold text-muted">{s.label}</p>
            <p className="mt-1 text-2xl font-extrabold">{s.value}</p>
            <p className="text-xs text-muted">{s.sub}</p>
          </div>
        ))}
      </div>

      <Card
        title={`To do: ${todo.length} order${todo.length === 1 ? "" : "s"} waiting`}
        actions={<Link href="/admin/orders" className="text-sm font-bold text-brand">All orders</Link>}
      >
        {returns?.n ? (
          <p className="mb-3 rounded-lg bg-danger-soft p-3 text-sm font-semibold text-danger">
            {returns.n} return request{returns.n > 1 ? "s" : ""} waiting. <Link href="/admin/orders?status=returns" className="underline">Review</Link>
          </p>
        ) : null}
        {todo.length ? (
          <ul className="divide-y divide-line">
            {todo.map((o) => (
              <li key={o.id}>
                <Link href={`/admin/orders/${o.id}`} className="flex min-h-12 items-center justify-between gap-3 py-2 hover:text-brand">
                  <span>
                    <span className="font-bold">{o.number}</span> · {o.name}
                    <span className="block text-xs text-muted">{formatDateTime(o.createdAt)} · {o.district}</span>
                  </span>
                  <span className="flex flex-none items-center gap-2">
                    <span className="text-sm font-bold">{taka(o.total)}</span>
                    <StatusBadge status={o.status} />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">Nothing waiting. Alhamdulillah.</p>
        )}
      </Card>

      <Card title="Low stock (5 or fewer)">
        {lowStock.length ? (
          <ul className="divide-y divide-line">
            {lowStock.map((p) => (
              <li key={p.id}>
                <Link href={`/admin/products/${p.id}`} className="flex min-h-11 items-center justify-between py-2 text-sm hover:text-brand">
                  <span className="font-semibold">{p.title}</span>
                  <span className={`font-bold ${p.stock === 0 ? "text-danger" : ""}`}>{p.stock} left</span>
                </Link>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted">All products have more than 5 in stock.</p>
        )}
      </Card>
      <RecentNote />
    </div>
  );
}

async function RecentNote() {
  const last = await db.select().from(orders).orderBy(desc(orders.id)).limit(1).then((r) => r[0]);
  return last ? <p className="text-xs text-muted">Latest order: {last.number}, {formatDateTime(last.createdAt)}.</p> : null;
}
