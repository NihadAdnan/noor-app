import "server-only";
import type { Order } from "@/db/schema";
import { hasTestPayments } from "./services";

/**
 * Online payments (bKash, Nagad, card via SSLCommerz).
 *
 * PAYMENT_MODE=sandbox (default): on a development machine customers are sent to /pay/[token], a test page that
 * lets you approve or fail the payment, so the full flow can be tried without merchant accounts.
 * The live site then offers only cash on delivery (src/lib/services.ts).
 *
 * To go live, implement `startLivePayment` for each provider with its merchant API:
 * create a payment session for `order.total`, return the provider's redirect URL, and have the
 * provider's callback call `markPaid` / `markFailed` in src/lib/orders.ts after verifying it.
 */
export async function startPayment(order: Order): Promise<string> {
  if (order.paymentMethod === "cod") return `/order/${order.token}?placed=1`;
  if (hasTestPayments()) return `/pay/${order.token}`;
  return startLivePayment(order);
}

async function startLivePayment(order: Order): Promise<string> {
  // TODO(live): bKash tokenized checkout, Nagad merchant API, SSLCommerz session for cards.
  throw new Error(`Live payments for ${order.paymentMethod} are not configured in src/lib/payments.ts`);
}
