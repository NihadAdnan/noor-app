"use server";

import { redirect } from "next/navigation";
import { getOrderByToken, markFailed, markPaid } from "@/lib/orders";
import { paymentSandbox } from "@/lib/payments";
import { randomToken } from "@/lib/secret";

async function sandboxOrder(token: string) {
  if (!paymentSandbox()) throw new Error("Test payments are disabled");
  const data = await getOrderByToken(token);
  if (!data || data.order.paymentMethod === "cod" || data.order.paymentStatus === "paid") redirect(`/order/${token}`);
  return data.order;
}

export async function approveTestPayment(token: string) {
  await markPaid(await sandboxOrder(token), `TEST-${randomToken(6)}`);
  redirect(`/order/${token}?paid=1`);
}

export async function failTestPayment(token: string) {
  await markFailed(await sandboxOrder(token));
  redirect(`/order/${token}`);
}
