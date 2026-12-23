import "server-only";
import crypto from "node:crypto";
import { promisify } from "node:util";
import { eq } from "drizzle-orm";
import { cookies } from "next/headers";
import { db, schema } from "@/db";
import type { Customer } from "@/db/schema";
import { hmac, safeEqual } from "./secret";

/*
 * Shopper accounts.
 * - Sign-up: name + mobile number + password; the number is proved with an SMS code.
 * - Log-in: mobile number + password (no SMS cost per log-in).
 * - Forgot password: SMS code, then a new password.
 * The session is a signed cookie: customer id + session version + expiry.
 * Bumping customers.session_version logs that customer out everywhere.
 */

const { customers } = schema;
const COOKIE = "bk_customer";
const MAX_AGE_S = 60 * 60 * 24 * 60; // 60 days
const scrypt = promisify(crypto.scrypt) as (pw: string, salt: Buffer, len: number) => Promise<Buffer>;

export async function hashPassword(password: string) {
  const salt = crypto.randomBytes(16);
  const key = await scrypt(password, salt, 32);
  return `scrypt$${salt.toString("base64url")}$${key.toString("base64url")}`;
}

export async function checkPasswordHash(password: string, stored: string) {
  const [kind, saltB64, keyB64] = stored.split("$");
  if (kind !== "scrypt" || !saltB64 || !keyB64) return false;
  const key = await scrypt(password, Buffer.from(saltB64, "base64url"), 32);
  const expected = Buffer.from(keyB64, "base64url");
  return key.length === expected.length && crypto.timingSafeEqual(key, expected);
}

function sign(payload: string) {
  return `${payload}.${hmac(`customer:${payload}`)}`;
}

export async function startCustomerSession(customer: Pick<Customer, "id" | "sessionVersion">) {
  const exp = Math.floor(Date.now() / 1000) + MAX_AGE_S;
  (await cookies()).set(COOKIE, sign(`${customer.id}:${customer.sessionVersion}:${exp}`), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: MAX_AGE_S,
  });
}

export async function endCustomerSession() {
  (await cookies()).delete(COOKIE);
}

/** The logged-in shopper, or null. Safe to call from any server component or action. */
export async function currentCustomer(): Promise<Customer | null> {
  const value = (await cookies()).get(COOKIE)?.value;
  if (!value) return null;
  const dot = value.lastIndexOf(".");
  if (dot < 0) return null;
  const payload = value.slice(0, dot);
  if (!safeEqual(value, sign(payload))) return null;
  const [id, version, exp] = payload.split(":").map(Number);
  if (!id || !exp || exp < Date.now() / 1000) return null;
  const c = await db.select().from(customers).where(eq(customers.id, id)).then((r) => r[0]);
  if (!c || c.sessionVersion !== version) return null;
  return c;
}

export async function findCustomerByPhone(phone: string) {
  return (await db.select().from(customers).where(eq(customers.phone, phone)).then((r) => r[0])) ?? null;
}

// --- simple brute-force guard for password log-ins (per phone, per server instance) ---
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILS = 6;
const LOCK_MS = 15 * 60 * 1000;

export function loginLocked(phone: string) {
  const f = failures.get(phone);
  return !!f && f.count >= MAX_FAILS && f.until > Date.now();
}

export function noteLoginFailure(phone: string) {
  const f = failures.get(phone);
  const fresh = !f || f.until < Date.now();
  failures.set(phone, { count: fresh ? 1 : f!.count + 1, until: Date.now() + LOCK_MS });
}

export function clearLoginFailures(phone: string) {
  failures.delete(phone);
}
