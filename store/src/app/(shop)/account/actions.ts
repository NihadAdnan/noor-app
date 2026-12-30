"use server";

import { eq, sql } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import {
  checkPasswordHash,
  clearLoginFailures,
  currentCustomer,
  endCustomerSession,
  findCustomerByPhone,
  hashPassword,
  loginLocked,
  noteLoginFailure,
  startCustomerSession,
} from "@/lib/customer-auth";
import { districts } from "@/lib/config";
import { normalizeBdPhone } from "@/lib/format";
import { getT } from "@/lib/i18n-server";
import { issueOtp, verifyOtp } from "@/lib/otp";

const { customers } = schema;
type Result = { ok: true; devCode?: string } | { ok: false; error: string; field?: string };

const passwordSchema = z
  .string()
  .min(6, "Use at least 6 characters for your password.")
  .max(100, "That password is too long.");

/** A refusal in the visitor's language */
async function refuse(error: string, field?: string): Promise<Result> {
  return { ok: false, error: (await getT()).tr(error), field };
}

async function badPhone(): Promise<Result> {
  return refuse("Enter a valid Bangladeshi mobile number, like 01712345678.", "phone");
}

/** Step 1 of sign-up: text a code to prove the number belongs to them. */
export async function sendSignupCode(phoneInput: string): Promise<Result> {
  const phone = normalizeBdPhone(phoneInput);
  if (!phone) return badPhone();
  if (await findCustomerByPhone(phone)) {
    return refuse("This number already has an account. Log in instead.", "phone");
  }
  return issueOtp(phone);
}

const registerSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(80),
  phone: z.string(),
  code: z.string().regex(/^\d{4}$/, "Enter the 4-digit code we sent you."),
  password: passwordSchema,
});

export async function register(input: z.input<typeof registerSchema>): Promise<Result> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    return refuse(issue.message, String(issue.path[0] ?? ""));
  }
  const phone = normalizeBdPhone(parsed.data.phone);
  if (!phone) return badPhone();
  if (await findCustomerByPhone(phone)) return refuse("This number already has an account. Log in instead.");
  const otp = await verifyOtp(phone, parsed.data.code);
  if (!otp.ok) return { ok: false, error: otp.error, field: "code" };

  const customer = await db
    .insert(customers)
    .values({ name: parsed.data.name, phone, passwordHash: await hashPassword(parsed.data.password) })
    .returning()
    .then((r) => r[0]);
  // Orders placed earlier as a guest with this (now verified) number become visible in the account.
  await db.update(schema.orders).set({ customerId: customer.id }).where(eq(schema.orders.phone, phone));
  await startCustomerSession(customer);
  return { ok: true };
}

export async function login(input: { phone: string; password: string }): Promise<Result> {
  const phone = normalizeBdPhone(input.phone ?? "");
  if (!phone) return badPhone();
  if (loginLocked(phone)) {
    return refuse("Too many wrong tries. Please wait 15 minutes or reset your password.");
  }
  const customer = await findCustomerByPhone(phone);
  const good = customer ? await checkPasswordHash(String(input.password ?? ""), customer.passwordHash) : false;
  if (!customer || !good) {
    noteLoginFailure(phone);
    return refuse("That number and password don't match.", "password");
  }
  clearLoginFailures(phone);
  await startCustomerSession(customer);
  return { ok: true };
}

export async function sendResetCode(phoneInput: string): Promise<Result> {
  const phone = normalizeBdPhone(phoneInput);
  if (!phone) return badPhone();
  if (!(await findCustomerByPhone(phone))) {
    return refuse("There's no account with this number. Create one instead.", "phone");
  }
  return issueOtp(phone);
}

export async function resetPassword(input: { phone: string; code: string; password: string }): Promise<Result> {
  const phone = normalizeBdPhone(input.phone ?? "");
  if (!phone) return badPhone();
  const pw = passwordSchema.safeParse(input.password);
  if (!pw.success) return refuse(pw.error.issues[0].message, "password");
  const customer = await findCustomerByPhone(phone);
  if (!customer) return refuse("There's no account with this number.");
  const otp = await verifyOtp(phone, String(input.code ?? "").trim());
  if (!otp.ok) return { ok: false, error: otp.error, field: "code" };
  const updated = await db
    .update(customers)
    .set({ passwordHash: await hashPassword(pw.data), sessionVersion: sql`${customers.sessionVersion} + 1` })
    .where(eq(customers.id, customer.id))
    .returning()
    .then((r) => r[0]);
  clearLoginFailures(phone);
  await startCustomerSession(updated);
  return { ok: true };
}

export async function logout() {
  await endCustomerSession();
}

const profileSchema = z.object({
  name: z.string().trim().min(2, "Please enter your full name.").max(80),
  email: z.union([z.literal(""), z.email("That email address doesn't look right.")]),
  district: z.string().refine((d) => d === "" || d in districts, "Please choose a district."),
  area: z.string().trim().max(60),
  address: z.string().trim().max(300),
});

export async function updateProfile(input: z.input<typeof profileSchema>): Promise<Result> {
  const me = await currentCustomer();
  if (!me) return refuse("Please log in again.");
  const parsed = profileSchema.safeParse(input);
  if (!parsed.success) return refuse(parsed.error.issues[0].message);
  const d = parsed.data;
  if (d.district && d.area && !districts[d.district].includes(d.area)) return refuse("Please choose an area.");
  await db
    .update(customers)
    .set({ name: d.name, email: d.email || null, district: d.district, area: d.area, address: d.address })
    .where(eq(customers.id, me.id));
  return { ok: true };
}
