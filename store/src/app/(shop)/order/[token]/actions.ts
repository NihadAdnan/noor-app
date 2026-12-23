"use server";

import { revalidatePath } from "next/cache";
import { canRequestReturn, getOrderByToken, requestReturn, switchToCod } from "@/lib/orders";

export async function payOnDelivery(token: string) {
  const data = await getOrderByToken(token);
  if (!data || data.order.paymentStatus === "paid" || data.order.status === "cancelled") return;
  await switchToCod(data.order);
  revalidatePath(`/order/${token}`);
}

export async function askForReturn(token: string, formData: FormData) {
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  const data = await getOrderByToken(token);
  if (!data || !reason || !canRequestReturn(data.order, data.events)) return;
  await requestReturn(data.order, reason);
  revalidatePath(`/order/${token}`);
}
