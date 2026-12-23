"use server";

import { z } from "zod";
import { getOrdersByTokens } from "@/lib/orders";

export async function lookupOrders(tokens: unknown) {
  const parsed = z.array(z.string().max(64)).max(50).safeParse(tokens);
  if (!parsed.success) return [];
  return (await getOrdersByTokens(parsed.data)).map((o) => ({
    token: o.token,
    number: o.number,
    total: o.total,
    status: o.status,
    createdAt: o.createdAt.toISOString(),
  }));
}
