import "server-only";
import crypto from "node:crypto";
import { and, desc, eq, gt, lt } from "drizzle-orm";
import { db, schema } from "@/db";
import type { AppUser } from "@/db/schema";
import { emailReady, sendEmail } from "./email";
import { oauthReady } from "./oauth";
import { hmac, randomDigits, randomToken, safeEqual } from "./secret";
import { sendSms, smsSandbox } from "./sms";

/*
 * Log-in for the Noor app (only its tracker needs an account).
 * - Email or phone: a 6-digit code, no password.
 * - Google (and, turned off for now, Apple, Facebook and passkeys): in the phone's browser. This site then returns to the app
 *   with a one-time code, which only the app that started the log-in can exchange (PKCE).
 * The app keeps a random session token and sends it as "Authorization: Bearer …".
 */

const { appUsers, appIdentities, appSessions, appCodes, otps } = schema;

const SESSION_MS = 180 * 24 * 60 * 60 * 1000;
const CODE_TTL_MS = 10 * 60 * 1000;
const isDev = process.env.NODE_ENV !== "production";
const sha256 = (v: string) => crypto.createHash("sha256").update(v).digest("base64url");

/**
 * Which ways to log in work on this server. Test codes are never offered in production.
 * Apple, Facebook and passkeys are turned off for now; see "Noor app accounts" in README.md.
 */
export function loginOptions() {
  return {
    google: oauthReady("google"),
    apple: false,
    facebook: false,
    passkey: false,
    email: emailReady() || isDev,
    phone: !smsSandbox() || isDev,
  };
}

/* ------------------------------------------------------------ replies */

const CORS = {
  // Safe with "*": requests carry a token, never cookies
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Access-Control-Allow-Methods": "GET, POST, PATCH, DELETE, OPTIONS",
  "Access-Control-Max-Age": "86400",
  "Cache-Control": "no-store",
};
export const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: CORS });
export const fail = (error: string, status = 400) => reply({ error }, status);
export const preflight = () => new Response(null, { status: 204, headers: CORS });

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return null;
  }
}

/* ------------------------------------------------- limits per address */

const hits = new Map<string, { count: number; until: number }>();
/** Simple guard per server instance, on top of the limits per email or phone. */
export function tooMany(req: Request, what: string, max: number, windowMs = 15 * 60 * 1000) {
  // The hosting proxy adds the real address at the end
  const ip = req.headers.get("x-forwarded-for")?.split(",").at(-1)?.trim() ?? "local";
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.until < now) hits.delete(k);
  const key = `${what}:${ip}`;
  const hit = hits.get(key);
  if (!hit || hit.until < now) {
    hits.set(key, { count: 1, until: now + windowMs });
    return false;
  }
  return ++hit.count > max;
}

/* ------------------------------------------------------ email / phone */

export type Channel = "email" | "phone";

/** Cleaned-up address, or null when it can't be right. */
export function cleanAddress(channel: Channel, raw: string): string | null {
  if (channel === "email") {
    const email = raw.trim().toLowerCase();
    return email.length <= 200 && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) ? email : null;
  }
  const phone = raw.replace(/[^\d]/g, "").replace(/^(00)?88(?=01)/, "");
  return /^01[3-9]\d{8}$/.test(phone) ? phone : null;
}

// Kept apart from the shop's codes, which use the bare phone number
const otpKey = (channel: Channel, to: string) => `app:${channel}:${to}`;

export async function sendLoginCode(channel: Channel, to: string) {
  const key = otpKey(channel, to);
  const since = new Date(Date.now() - 15 * 60 * 1000);
  const recent = await db.select({ id: otps.id }).from(otps).where(and(eq(otps.phone, key), gt(otps.createdAt, since)));
  if (recent.length >= 3) return { ok: false as const, error: "Too many codes requested. Please wait a few minutes." };
  const code = randomDigits(6);
  await db.insert(otps).values({ phone: key, codeHash: hmac(`${key}:${code}`), expiresAt: new Date(Date.now() + CODE_TTL_MS) });
  const message = `${code} is your Noor login code. It works for 10 minutes. If you did not ask for it, ignore this message.`;
  const test = channel === "email" ? !emailReady() : smsSandbox();
  try {
    if (channel === "phone") await sendSms(to, message);
    else if (emailReady()) await sendEmail(to, `${code} is your Noor login code`, message);
  } catch (err) {
    console.error("login code not sent", err);
    return { ok: false as const, error: "We could not send the code. Please try again or use another way to log in." };
  }
  return { ok: true as const, devCode: test && isDev ? code : undefined };
}

export async function checkLoginCode(channel: Channel, to: string, code: string) {
  const key = otpKey(channel, to);
  return db.transaction(async (tx) => {
    // Locked, so that guesses sent at the same moment are all counted
    const row = await tx
      .select()
      .from(otps)
      .where(and(eq(otps.phone, key), gt(otps.expiresAt, new Date())))
      .orderBy(desc(otps.id))
      .limit(1)
      .for("update")
      .then((r) => r[0]);
    if (!row || row.verified) return "This code has expired. Please request a new one.";
    if (row.attempts >= 5) return "Too many wrong tries. Please request a new code.";
    const good = safeEqual(row.codeHash, hmac(`${key}:${code}`));
    await tx.update(otps).set(good ? { verified: true } : { attempts: row.attempts + 1 }).where(eq(otps.id, row.id));
    return good ? null : "That code is not right. Please check it and try again.";
  });
}

/* ------------------------------------------------------------ accounts */

export interface Identity {
  provider: "google" | "apple" | "facebook" | "email" | "phone";
  subject: string;
  name?: string;
  /** Only when the provider says it is verified */
  email?: string;
}

/** The account for this log-in, created the first time. The same verified email leads to the same account. */
export async function accountFor(id: Identity): Promise<AppUser> {
  const links = [{ provider: id.provider as string, subject: id.subject }];
  if (id.email && id.provider !== "email") links.push({ provider: "email", subject: id.email });
  return db.transaction(async (tx) => {
    let user: AppUser | undefined;
    for (const link of links) {
      user ??= await tx
        .select({ user: appUsers })
        .from(appIdentities)
        .innerJoin(appUsers, eq(appUsers.id, appIdentities.userId))
        .where(and(eq(appIdentities.provider, link.provider), eq(appIdentities.subject, link.subject)))
        .then((r) => r[0]?.user);
    }
    const email = id.provider === "email" ? id.subject : id.email;
    if (!user) {
      user = (await tx.insert(appUsers).values({ name: (id.name ?? "").slice(0, 60), email }).returning())[0];
    } else if ((!user.name && id.name) || (!user.email && email)) {
      const change = { name: user.name || (id.name ?? "").slice(0, 60), email: user.email ?? email };
      user = (await tx.update(appUsers).set(change).where(eq(appUsers.id, user.id)).returning())[0];
    }
    await tx.insert(appIdentities).values(links.map((l) => ({ ...l, userId: user!.id }))).onConflictDoNothing();
    return user;
  });
}

export const publicUser = (u: AppUser) => ({ id: u.id, name: u.name, email: u.email });

/* ------------------------------------------------------------ sessions */

export async function startSession(user: AppUser) {
  const token = `noor_${randomToken(32)}`;
  await db.delete(appSessions).where(lt(appSessions.expiresAt, new Date()));
  await db.insert(appSessions).values({ tokenHash: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + SESSION_MS) });
  return { token, user: publicUser(user) };
}

function bearer(req: Request) {
  const [kind, token] = (req.headers.get("authorization") ?? "").split(" ");
  return kind === "Bearer" && token ? sha256(token) : null;
}

export async function sessionUser(req: Request): Promise<AppUser | null> {
  const tokenHash = bearer(req);
  if (!tokenHash) return null;
  const row = await db
    .select({ user: appUsers, expiresAt: appSessions.expiresAt })
    .from(appSessions)
    .innerJoin(appUsers, eq(appUsers.id, appSessions.userId))
    .where(and(eq(appSessions.tokenHash, tokenHash), gt(appSessions.expiresAt, new Date())))
    .then((r) => r[0]);
  if (!row) return null;
  // Someone who keeps using the app stays logged in
  if (row.expiresAt.getTime() - Date.now() < SESSION_MS / 2) {
    await db.update(appSessions).set({ expiresAt: new Date(Date.now() + SESSION_MS) }).where(eq(appSessions.tokenHash, tokenHash));
  }
  return row.user;
}

export async function endSession(req: Request) {
  const tokenHash = bearer(req);
  if (tokenHash) await db.delete(appSessions).where(eq(appSessions.tokenHash, tokenHash));
}

/* ----------------------------------------------------- one-time values */

export async function putOnce(data: Record<string, unknown>, ttlMs = 5 * 60 * 1000) {
  const code = randomToken(24);
  await db.delete(appCodes).where(lt(appCodes.expiresAt, new Date()));
  await db.insert(appCodes).values({ codeHash: sha256(code), data, expiresAt: new Date(Date.now() + ttlMs) });
  return code;
}

export async function takeOnce(code: string): Promise<Record<string, unknown> | null> {
  const row = await db.delete(appCodes).where(eq(appCodes.codeHash, sha256(code))).returning().then((r) => r[0]);
  return row && row.expiresAt > new Date() ? row.data : null;
}

/* --------------------------------------------- browser log-in and back */

/** Where a browser log-in may return to: the Android app, or the web version of Noor. */
const RETURN_URLS = [
  "com.noor.companion://auth",
  ...(process.env.APP_WEB_URLS ?? "https://nihadadnan.github.io/noor-app/").split(",").map((s) => s.trim()).filter(Boolean),
  ...(isDev ? ["http://localhost:5173/"] : []),
];

export interface BrowserLogin {
  /** PKCE: hash of a secret that only the app knows */
  challenge: string;
  returnTo: string;
}

export function readBrowserLogin(params: { get(name: string): string | null }): BrowserLogin | null {
  const challenge = params.get("challenge") ?? "";
  const returnTo = params.get("return") ?? "";
  return /^[\w-]{43}$/.test(challenge) && RETURN_URLS.includes(returnTo) ? { challenge, returnTo } : null;
}

const withParam = (url: string, name: string, value: string) => `${url}?${name}=${encodeURIComponent(value)}`;
export const returnWithError = (login: BrowserLogin, error: string) => withParam(login.returnTo, "auth_error", error);
export async function returnWithUser(login: BrowserLogin, user: AppUser) {
  return withParam(login.returnTo, "auth", await putOnce({ kind: "login", userId: user.id, challenge: login.challenge }));
}

/** Swaps the code from the browser for a session. */
export async function exchange(code: string, verifier: string) {
  const data = await takeOnce(code);
  if (data?.kind !== "login" || !safeEqual(String(data.challenge), sha256(verifier))) return null;
  const user = await db.select().from(appUsers).where(eq(appUsers.id, Number(data.userId))).then((r) => r[0]);
  return user ? startSession(user) : null;
}
