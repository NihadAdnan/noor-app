import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Order, OrderStatus, PaymentMethod, Product } from "@/db/schema";
import { delivery, zoneFor } from "./config";
import { randomDigits, randomToken } from "./secret";
import { sendSms } from "./sms";
import { store } from "./config";
import { taka } from "./format";
import { getT } from "./i18n-server";
import { smsWorks } from "./services";

const { products, orders, orderItems, orderEvents, coupons } = schema;

export type CartLineInput = { productId: number; size?: string; color?: string; qty: number };

export type PricedLine = {
  product: Product;
  size?: string;
  color?: string;
  qty: number;
  price: number;
  variant: string;
};

export class CheckoutError extends Error {}

/** Re-prices the cart from the database. Never trusts prices sent by the browser. */
export async function priceCart(lines: CartLineInput[]) {
  const { t, tr } = await getT();
  const ids = [...new Set(lines.map((l) => l.productId))];
  const rows = ids.length
    ? await db.select().from(products).where(and(inArray(products.id, ids), eq(products.active, true)))
    : [];
  const byId = new Map(rows.map((p) => [p.id, p]));
  const priced: PricedLine[] = [];
  const problems: string[] = [];
  const qtyByProduct = new Map<number, number>();

  for (const l of lines) {
    const p = byId.get(l.productId);
    const qty = Math.max(1, Math.min(20, Math.floor(l.qty)));
    if (!p) {
      problems.push(t("An item in your cart is no longer available."));
      continue;
    }
    let price = p.price;
    const parts: string[] = [];
    if (p.sizes.length) {
      const s = p.sizes.find((x) => x.name === l.size);
      if (!s) {
        problems.push(t("Please choose a size for {title}.", { title: tr(p.title) }));
        continue;
      }
      price = s.price;
      parts.push(s.name);
    }
    if (p.colors.length) {
      const c = p.colors.find((x) => x.name === l.color);
      if (!c) {
        problems.push(t("Please choose a colour for {title}.", { title: tr(p.title) }));
        continue;
      }
      parts.push(c.name);
    }
    qtyByProduct.set(p.id, (qtyByProduct.get(p.id) ?? 0) + qty);
    priced.push({ product: p, size: l.size, color: l.color, qty, price, variant: parts.join(" · ") });
  }
  for (const [id, qty] of qtyByProduct) {
    const p = byId.get(id)!;
    if (qty > p.stock) {
      const title = tr(p.title);
      problems.push(p.stock > 0 ? t("Only {count} left of {title}.", { count: p.stock, title }) : t("{title} is out of stock.", { title }));
    }
  }
  const subtotal = priced.reduce((s, l) => s + l.price * l.qty, 0);
  return { lines: priced, subtotal, problems };
}

export async function findCoupon(code: string | undefined | null, subtotal: number) {
  if (!code) return { discount: 0, coupon: null, error: null as string | null };
  const { t, taka } = await getT();
  const c = await db.select().from(coupons).where(eq(coupons.code, code.trim().toUpperCase())).then((r) => r[0]);
  if (!c || !c.active) return { discount: 0, coupon: null, error: t("This coupon code is not valid.") };
  if (subtotal < c.minSubtotal) {
    return { discount: 0, coupon: null, error: t("This coupon needs a subtotal of {price} or more.", { price: taka(c.minSubtotal) }) };
  }
  const raw = c.kind === "percent" ? Math.round((subtotal * c.value) / 100) : c.value;
  return { discount: Math.min(raw, subtotal), coupon: c, error: null };
}

export function deliveryFee(district: string, subtotal: number) {
  if (subtotal >= delivery.freeThreshold) return 0;
  return delivery.zones[zoneFor(district)].fee;
}

async function newOrderNumber() {
  for (let i = 0; i < 10; i++) {
    const n = `BK-${randomDigits(6)}`;
    if (!(await db.select({ id: orders.id }).from(orders).where(eq(orders.number, n)).then((r) => r[0]))) return n;
  }
  throw new Error("Could not create an order number");
}

/** Kept in the history of an order, so that the admin page can warn about it. */
export const PHONE_NOT_CHECKED = "Order placed. The phone number was not checked with a code.";

const MAX_WAITING = 3;
/** Without SMS codes anyone can type any number, so only a few orders per number may wait for a call. */
export async function tooManyWaiting(phone: string) {
  const waiting = await db
    .select({ id: orders.id })
    .from(orders)
    .where(and(eq(orders.phone, phone), eq(orders.status, "placed")))
    .limit(MAX_WAITING);
  return waiting.length >= MAX_WAITING;
}

export type NewOrder = {
  name: string;
  phone: string;
  email?: string;
  district: string;
  area: string;
  address: string;
  note?: string;
  paymentMethod: PaymentMethod;
  couponCode?: string;
  customerId?: number | null;
  /** The number was proved with a code, or belongs to the logged-in shopper. */
  phoneChecked: boolean;
  lines: CartLineInput[];
};

export async function createOrder(input: NewOrder): Promise<Order> {
  const { t, tr } = await getT();
  const { lines, subtotal, problems } = await priceCart(input.lines);
  if (!lines.length) throw new CheckoutError(t("Your cart is empty."));
  if (problems.length) throw new CheckoutError(problems[0]);
  const { discount, coupon, error } = await findCoupon(input.couponCode, subtotal);
  if (error) throw new CheckoutError(error);
  const fee = deliveryFee(input.district, subtotal);
  const total = subtotal - discount + fee;
  const number = await newOrderNumber();

  return db.transaction(async (tx) => {
    // Re-check stock inside the transaction and take it.
    for (const l of lines) {
      const res = await tx
        .update(products)
        .set({ stock: sql`${products.stock} - ${l.qty}`, soldCount: sql`${products.soldCount} + ${l.qty}` })
        .where(and(eq(products.id, l.product.id), sql`${products.stock} >= ${l.qty}`))
        .returning({ id: products.id });
      if (res.length === 0) throw new CheckoutError(t("{title} just sold out. Please update your cart.", { title: tr(l.product.title) }));
    }
    const order = await tx
      .insert(orders)
      .values({
        number,
        token: randomToken(),
        customerId: input.customerId ?? null,
        name: input.name,
        phone: input.phone,
        email: input.email || null,
        district: input.district,
        area: input.area,
        address: input.address,
        zone: zoneFor(input.district),
        note: input.note ?? "",
        subtotal,
        discount,
        deliveryFee: fee,
        total,
        couponCode: coupon?.code ?? null,
        paymentMethod: input.paymentMethod,
      })
      .returning()
      .then((r) => r[0]);
    for (const l of lines) {
      await tx.insert(orderItems)
        .values({ orderId: order.id, productId: l.product.id, title: l.product.title, variant: l.variant, price: l.price, qty: l.qty });
    }
    if (coupon) {
      await tx.update(coupons).set({ usedCount: sql`${coupons.usedCount} + 1` }).where(eq(coupons.id, coupon.id));
    }
    await tx
      .insert(orderEvents)
      .values({ orderId: order.id, status: "placed", message: input.phoneChecked ? "Order placed" : PHONE_NOT_CHECKED });
    return order;
  });
}

export async function getOrderByToken(token: string) {
  const order = await db.select().from(orders).where(eq(orders.token, token)).then((r) => r[0]);
  if (!order) return null;
  return { order, ...(await orderExtras(order.id)) };
}

export async function getOrderById(id: number) {
  const order = await db.select().from(orders).where(eq(orders.id, id)).then((r) => r[0]);
  if (!order) return null;
  return { order, ...(await orderExtras(id)) };
}

async function orderExtras(id: number) {
  const items = await db.select().from(orderItems).where(eq(orderItems.orderId, id));
  const events = await db.select().from(orderEvents).where(eq(orderEvents.orderId, id)).orderBy(desc(orderEvents.id));
  return { items, events };
}

export async function getOrdersByTokens(tokens: string[]) {
  if (!tokens.length) return [];
  return await db.select().from(orders).where(inArray(orders.token, tokens.slice(0, 50))).orderBy(desc(orders.id));
}

const statusSms: Partial<Record<OrderStatus, string>> = {
  confirmed: "is confirmed and being prepared",
  shipped: "is on its way with our courier",
  delivered: "has been delivered. JazakAllahu khairan for shopping with us",
  cancelled: "has been cancelled. Contact us if this is a mistake",
};

function trackingUrl(order: Order) {
  return `${store.siteUrl}/order/${order.token}`;
}

export async function notifyPlaced(order: Order) {
  if (!smsWorks()) return;
  await sendSms(order.phone, `${store.name}: order ${order.number} placed, total ${taka(order.total)}. Track: ${trackingUrl(order)}`);
}

export async function setOrderStatus(id: number, status: OrderStatus, message = "") {
  const order = await db.transaction(async (tx) => {
    // Locked, so that two taps at the same moment cannot put the stock back twice
    const order = await tx.select().from(orders).where(eq(orders.id, id)).for("update").then((r) => r[0]);
    if (!order || order.status === status) return null;
    await tx.update(orders).set({ status, updatedAt: new Date() }).where(eq(orders.id, id));
    // Put stock back when an order is cancelled.
    if (status === "cancelled" && order.status !== "returned") {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
      for (const it of items) {
        await tx.update(products)
          .set({ stock: sql`${products.stock} + ${it.qty}`, soldCount: sql`greatest(0, ${products.soldCount} - ${it.qty})` })
          .where(eq(products.id, it.productId));
      }
    }
    // …and take it again when a cancelled order is brought back
    if (order.status === "cancelled" && status !== "returned") {
      const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
      for (const it of items) {
        await tx.update(products)
          .set({ stock: sql`greatest(0, ${products.stock} - ${it.qty})`, soldCount: sql`${products.soldCount} + ${it.qty}` })
          .where(eq(products.id, it.productId));
      }
    }
    await tx.insert(orderEvents).values({ orderId: id, status, message });
    return order;
  });
  if (!order) return;
  const text = statusSms[status];
  if (text && smsWorks()) await sendSms(order.phone, `${store.name}: order ${order.number} ${text}. ${trackingUrl(order)}`);
}

export async function markPaid(order: Order, ref: string) {
  await db.transaction(async (tx) => {
    await tx.update(orders).set({ paymentStatus: "paid", paymentRef: ref, updatedAt: new Date() }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ orderId: order.id, status: "paid", message: `Payment received (${ref})` });
  });
}

export async function markFailed(order: Order) {
  await db.transaction(async (tx) => {
    await tx.update(orders).set({ paymentStatus: "failed", updatedAt: new Date() }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ orderId: order.id, status: "payment_failed", message: "Payment was not completed" });
  });
}

export async function switchToCod(order: Order) {
  await db.transaction(async (tx) => {
    await tx.update(orders)
      .set({ paymentMethod: "cod", paymentStatus: "unpaid", updatedAt: new Date() })
      .where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ orderId: order.id, status: "placed", message: "Payment changed to cash on delivery" });
  });
}

export async function requestReturn(order: Order, reason: string) {
  await db.transaction(async (tx) => {
    await tx.update(orders).set({ returnReason: reason, updatedAt: new Date() }).where(eq(orders.id, order.id));
    await tx.insert(orderEvents).values({ orderId: order.id, status: "return_requested", message: reason });
  });
}

export function canRequestReturn(order: Order, events: { status: string; createdAt: Date }[]) {
  if (order.status !== "delivered" || order.returnReason) return false;
  const delivered = events.find((e) => e.status === "delivered");
  const at = delivered?.createdAt ?? order.updatedAt;
  return Date.now() - at.getTime() < delivery.returnDays * 24 * 3600 * 1000;
}

export async function getOrdersForCustomer(customerId: number) {
  return await db.select().from(orders).where(eq(orders.customerId, customerId)).orderBy(desc(orders.id)).limit(100);
}
