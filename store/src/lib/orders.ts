import "server-only";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Order, OrderStatus, PaymentMethod, Product } from "@/db/schema";
import { delivery, zoneFor } from "./config";
import { randomDigits, randomToken } from "./secret";
import { sendSms } from "./sms";
import { store } from "./config";
import { taka } from "./format";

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
export function priceCart(lines: CartLineInput[]) {
  const ids = [...new Set(lines.map((l) => l.productId))];
  const rows = ids.length
    ? db.select().from(products).where(and(inArray(products.id, ids), eq(products.active, true))).all()
    : [];
  const byId = new Map(rows.map((p) => [p.id, p]));
  const priced: PricedLine[] = [];
  const problems: string[] = [];
  const qtyByProduct = new Map<number, number>();

  for (const l of lines) {
    const p = byId.get(l.productId);
    const qty = Math.max(1, Math.min(20, Math.floor(l.qty)));
    if (!p) {
      problems.push("An item in your cart is no longer available.");
      continue;
    }
    let price = p.price;
    const parts: string[] = [];
    if (p.sizes.length) {
      const s = p.sizes.find((x) => x.name === l.size);
      if (!s) {
        problems.push(`Please choose a size for ${p.title}.`);
        continue;
      }
      price = s.price;
      parts.push(s.name);
    }
    if (p.colors.length) {
      const c = p.colors.find((x) => x.name === l.color);
      if (!c) {
        problems.push(`Please choose a colour for ${p.title}.`);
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
      problems.push(p.stock > 0 ? `Only ${p.stock} left of ${p.title}.` : `${p.title} is out of stock.`);
    }
  }
  const subtotal = priced.reduce((s, l) => s + l.price * l.qty, 0);
  return { lines: priced, subtotal, problems };
}

export function findCoupon(code: string | undefined | null, subtotal: number) {
  if (!code) return { discount: 0, coupon: null, error: null as string | null };
  const c = db.select().from(coupons).where(eq(coupons.code, code.trim().toUpperCase())).get();
  if (!c || !c.active) return { discount: 0, coupon: null, error: "This coupon code is not valid." };
  if (subtotal < c.minSubtotal) {
    return { discount: 0, coupon: null, error: `This coupon needs a subtotal of ${taka(c.minSubtotal)} or more.` };
  }
  const raw = c.kind === "percent" ? Math.round((subtotal * c.value) / 100) : c.value;
  return { discount: Math.min(raw, subtotal), coupon: c, error: null };
}

export function deliveryFee(district: string, subtotal: number) {
  if (subtotal >= delivery.freeThreshold) return 0;
  return delivery.zones[zoneFor(district)].fee;
}

function newOrderNumber() {
  for (let i = 0; i < 10; i++) {
    const n = `BK-${randomDigits(6)}`;
    if (!db.select({ id: orders.id }).from(orders).where(eq(orders.number, n)).get()) return n;
  }
  throw new Error("Could not create an order number");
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
  lines: CartLineInput[];
};

export function createOrder(input: NewOrder): Order {
  const { lines, subtotal, problems } = priceCart(input.lines);
  if (!lines.length) throw new CheckoutError("Your cart is empty.");
  if (problems.length) throw new CheckoutError(problems[0]);
  const { discount, coupon, error } = findCoupon(input.couponCode, subtotal);
  if (error) throw new CheckoutError(error);
  const fee = deliveryFee(input.district, subtotal);
  const total = subtotal - discount + fee;

  return db.transaction((tx) => {
    // Re-check stock inside the transaction and take it.
    for (const l of lines) {
      const res = tx
        .update(products)
        .set({ stock: sql`${products.stock} - ${l.qty}`, soldCount: sql`${products.soldCount} + ${l.qty}` })
        .where(and(eq(products.id, l.product.id), sql`${products.stock} >= ${l.qty}`))
        .run();
      if (res.changes === 0) throw new CheckoutError(`${l.product.title} just sold out. Please update your cart.`);
    }
    const order = tx
      .insert(orders)
      .values({
        number: newOrderNumber(),
        token: randomToken(),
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
      .get();
    for (const l of lines) {
      tx.insert(orderItems)
        .values({ orderId: order.id, productId: l.product.id, title: l.product.title, variant: l.variant, price: l.price, qty: l.qty })
        .run();
    }
    if (coupon) {
      tx.update(coupons).set({ usedCount: sql`${coupons.usedCount} + 1` }).where(eq(coupons.id, coupon.id)).run();
    }
    tx.insert(orderEvents).values({ orderId: order.id, status: "placed", message: "Order placed" }).run();
    return order;
  });
}

export function getOrderByToken(token: string) {
  const order = db.select().from(orders).where(eq(orders.token, token)).get();
  if (!order) return null;
  return { order, ...orderExtras(order.id) };
}

export function getOrderById(id: number) {
  const order = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!order) return null;
  return { order, ...orderExtras(id) };
}

function orderExtras(id: number) {
  const items = db.select().from(orderItems).where(eq(orderItems.orderId, id)).all();
  const events = db.select().from(orderEvents).where(eq(orderEvents.orderId, id)).orderBy(desc(orderEvents.id)).all();
  return { items, events };
}

export function getOrdersByTokens(tokens: string[]) {
  if (!tokens.length) return [];
  return db.select().from(orders).where(inArray(orders.token, tokens.slice(0, 50))).orderBy(desc(orders.id)).all();
}

const statusSms: Partial<Record<OrderStatus, string>> = {
  confirmed: "is confirmed and being prepared",
  shipped: "is on its way with our courier",
  delivered: "has been delivered. JazakAllahu khairan for shopping with us",
  cancelled: "has been cancelled. Contact us on WhatsApp if this is a mistake",
};

function trackingUrl(order: Order) {
  return `${store.siteUrl}/order/${order.token}`;
}

export async function notifyPlaced(order: Order) {
  await sendSms(order.phone, `${store.name}: order ${order.number} placed, total ${taka(order.total)}. Track: ${trackingUrl(order)}`);
}

export async function setOrderStatus(id: number, status: OrderStatus, message = "") {
  const order = db.select().from(orders).where(eq(orders.id, id)).get();
  if (!order || order.status === status) return;
  db.transaction((tx) => {
    tx.update(orders).set({ status, updatedAt: new Date() }).where(eq(orders.id, id)).run();
    // Put stock back when an order is cancelled.
    if (status === "cancelled" && order.status !== "returned") {
      const items = tx.select().from(orderItems).where(eq(orderItems.orderId, id)).all();
      for (const it of items) {
        tx.update(products)
          .set({ stock: sql`${products.stock} + ${it.qty}`, soldCount: sql`max(0, ${products.soldCount} - ${it.qty})` })
          .where(eq(products.id, it.productId))
          .run();
      }
    }
    tx.insert(orderEvents).values({ orderId: id, status, message }).run();
  });
  const text = statusSms[status];
  if (text) await sendSms(order.phone, `${store.name}: order ${order.number} ${text}. ${trackingUrl(order)}`);
}

export function markPaid(order: Order, ref: string) {
  db.transaction((tx) => {
    tx.update(orders).set({ paymentStatus: "paid", paymentRef: ref, updatedAt: new Date() }).where(eq(orders.id, order.id)).run();
    tx.insert(orderEvents).values({ orderId: order.id, status: "paid", message: `Payment received (${ref})` }).run();
  });
}

export function markFailed(order: Order) {
  db.transaction((tx) => {
    tx.update(orders).set({ paymentStatus: "failed", updatedAt: new Date() }).where(eq(orders.id, order.id)).run();
    tx.insert(orderEvents).values({ orderId: order.id, status: "payment_failed", message: "Payment was not completed" }).run();
  });
}

export function switchToCod(order: Order) {
  db.transaction((tx) => {
    tx.update(orders)
      .set({ paymentMethod: "cod", paymentStatus: "unpaid", updatedAt: new Date() })
      .where(eq(orders.id, order.id))
      .run();
    tx.insert(orderEvents).values({ orderId: order.id, status: "placed", message: "Payment changed to cash on delivery" }).run();
  });
}

export function requestReturn(order: Order, reason: string) {
  db.transaction((tx) => {
    tx.update(orders).set({ returnReason: reason, updatedAt: new Date() }).where(eq(orders.id, order.id)).run();
    tx.insert(orderEvents).values({ orderId: order.id, status: "return_requested", message: reason }).run();
  });
}

export function canRequestReturn(order: Order, events: { status: string; createdAt: Date }[]) {
  if (order.status !== "delivered" || order.returnReason) return false;
  const delivered = events.find((e) => e.status === "delivered");
  const at = delivered?.createdAt ?? order.updatedAt;
  return Date.now() - at.getTime() < delivery.returnDays * 24 * 3600 * 1000;
}
