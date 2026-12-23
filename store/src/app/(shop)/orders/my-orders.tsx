"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { savedOrderTokens } from "@/components/cart";
import { Icon } from "@/components/icons";
import { formatDate, taka } from "@/lib/format";
import { lookupOrders } from "./actions";

type Row = Awaited<ReturnType<typeof lookupOrders>>[number];

const statusLabel: Record<string, string> = {
  placed: "Placed",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "On the way",
  delivered: "Delivered",
  cancelled: "Cancelled",
  returned: "Returned",
};

export function MyOrders() {
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    lookupOrders(savedOrderTokens()).then(setRows);
  }, []);

  if (!rows) return <p className="mt-6 text-sm text-muted">Loading…</p>;
  if (!rows.length)
    return (
      <div className="mt-6 rounded-2xl border border-line bg-white p-6 text-center">
        <p className="font-bold">No orders on this phone yet</p>
        <Link href="/" className="mt-4 inline-flex h-11 items-center rounded-xl bg-brand px-5 text-sm font-bold text-white">
          Start shopping
        </Link>
      </div>
    );
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((o) => (
        <li key={o.token}>
          <Link
            href={`/order/${o.token}`}
            className="flex min-h-16 items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 hover:border-brand"
          >
            <span>
              <span className="block font-bold">{o.number}</span>
              <span className="block text-sm text-muted">
                {formatDate(new Date(o.createdAt))} · {taka(o.total)}
              </span>
            </span>
            <span className="flex items-center gap-2 text-sm font-bold text-brand">
              {statusLabel[o.status]}
              <Icon name="chevron" size={18} />
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
