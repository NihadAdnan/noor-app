"use server";

import { z } from "zod";
import { districts } from "@/lib/config";
import { normalizeBdPhone } from "@/lib/format";
import { issueOtp, verifyOtp } from "@/lib/otp";
import { CheckoutError, createOrder, deliveryFee, findCoupon, notifyPlaced, priceCart } from "@/lib/orders";
import { startPayment } from "@/lib/payments";
import { PAYMENT_METHODS } from "@/db/schema";

const lineSchema = z.object({
  productId: z.number().int().positive(),
  size: z.string().max(60).optional(),
  color: z.string().max(60).optional(),
  qty: z.number().int().min(1).max(20),
});
const linesSchema = z.array(lineSchema).max(50);

export async function sendCode(phoneInput: string) {
  const phone = normalizeBdPhone(phoneInput);
  if (!phone) return { ok: false as const, error: "Enter a valid Bangladeshi mobile number, like 01712345678." };
  return issueOtp(phone);
}

/** Server-side prices for the summary, so the customer always sees the real total. */
export async function quote(input: { lines: unknown; district: string; coupon?: string }) {
  const parsed = linesSchema.safeParse(input.lines);
  if (!parsed.success) return { ok: false as const, error: "Your cart could not be read. Please refresh." };
  const { lines, subtotal, problems } = priceCart(parsed.data);
  const c = findCoupon(input.coupon, subtotal);
  const fee = deliveryFee(input.district, subtotal);
  return {
    ok: true as const,
    subtotal,
    discount: c.discount,
    couponError: c.error,
    fee,
    total: subtotal - c.discount + fee,
    problems,
    prices: lines.map((l) => ({ productId: l.product.id, size: l.size, color: l.color, price: l.price })),
  };
}

const orderSchema = z.object({
  phone: z.string(),
  code: z.string().regex(/^\d{4}$/, "Enter the 4-digit code we sent you."),
  name: z.string().trim().min(2, "Please enter your full name.").max(80),
  email: z.union([z.literal(""), z.email("That email address doesn't look right.")]).optional(),
  district: z.string().refine((d) => d in districts, "Please choose a district."),
  area: z.string().trim().min(1, "Please choose an area.").max(60),
  address: z.string().trim().min(6, "Please enter your full address (house, road, area).").max(300),
  note: z.string().trim().max(300).optional(),
  paymentMethod: z.enum(PAYMENT_METHODS),
  coupon: z.string().trim().max(40).optional(),
  lines: linesSchema.min(1, "Your cart is empty."),
});

export async function placeOrder(input: z.input<typeof orderSchema>) {
  const parsed = orderSchema.safeParse(input);
  if (!parsed.success) return { ok: false as const, error: parsed.error.issues[0].message };
  const d = parsed.data;
  const phone = normalizeBdPhone(d.phone);
  if (!phone) return { ok: false as const, error: "Enter a valid Bangladeshi mobile number." };
  if (!districts[d.district].includes(d.area)) return { ok: false as const, error: "Please choose an area." };

  const otp = verifyOtp(phone, d.code);
  if (!otp.ok) return { ok: false as const, error: otp.error, field: "code" as const };

  try {
    const order = createOrder({
      name: d.name,
      phone,
      email: d.email || undefined,
      district: d.district,
      area: d.area,
      address: d.address,
      note: d.note,
      paymentMethod: d.paymentMethod,
      couponCode: d.coupon || undefined,
      lines: d.lines,
    });
    await notifyPlaced(order).catch((e) => console.error("SMS failed", e));
    const redirectTo = await startPayment(order);
    return { ok: true as const, token: order.token, redirectTo };
  } catch (e) {
    if (e instanceof CheckoutError) return { ok: false as const, error: e.message };
    console.error(e);
    return { ok: false as const, error: "Something went wrong placing your order. Please try again." };
  }
}
