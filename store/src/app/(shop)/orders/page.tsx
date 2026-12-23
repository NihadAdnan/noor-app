import type { Metadata } from "next";
import { MyOrders } from "./my-orders";

export const metadata: Metadata = { title: "My orders", robots: { index: false } };

export default function OrdersPage() {
  return (
    <div className="mx-auto max-w-xl px-4 pt-4">
      <h1 className="text-2xl font-extrabold">My orders</h1>
      <p className="mt-1 text-sm text-muted">Orders placed on this phone. Each SMS also has a tracking link.</p>
      <MyOrders />
    </div>
  );
}
