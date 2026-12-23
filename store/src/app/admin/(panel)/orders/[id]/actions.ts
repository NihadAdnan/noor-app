"use server";

import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { ORDER_STATUSES, type OrderStatus } from "@/db/schema";
import { requireAdmin } from "@/lib/admin-auth";
import { getOrderById, markPaid, setOrderStatus } from "@/lib/orders";

export async function changeStatus(id: number, status: OrderStatus) {
  await requireAdmin();
  if (!ORDER_STATUSES.includes(status)) return;
  await setOrderStatus(id, status);
  revalidatePath(`/admin/orders/${id}`);
}

export async function markCodCollected(id: number) {
  await requireAdmin();
  const data = await getOrderById(id);
  if (!data || data.order.paymentStatus === "paid") return;
  await markPaid(data.order, data.order.paymentMethod === "cod" ? "COD collected" : "Marked paid by admin");
  revalidatePath(`/admin/orders/${id}`);
}

export async function saveNote(id: number, formData: FormData) {
  await requireAdmin();
  const note = String(formData.get("note") ?? "").slice(0, 2000);
  await db.update(schema.orders).set({ adminNote: note }).where(eq(schema.orders.id, id)).run();
  revalidatePath(`/admin/orders/${id}`);
}
