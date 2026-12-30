import "server-only";
import { and, desc, eq, gt } from "drizzle-orm";
import { db, schema } from "@/db";
import { hmac, randomDigits, safeEqual } from "./secret";
import { getT } from "./i18n-server";
import { showsTestCodes, smsWorks } from "./services";
import { sendSms } from "./sms";
import { store } from "./config";

const { otps } = schema;
const TTL_MS = 10 * 60 * 1000;
const MAX_SENDS_PER_WINDOW = 3;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_ATTEMPTS = 5;

export async function issueOtp(phone: string) {
  const { t } = await getT();
  if (!smsWorks()) return { ok: false as const, error: t("SMS codes are not available yet.") };
  const since = new Date(Date.now() - WINDOW_MS);
  const recent = await db
    .select()
    .from(otps)
    .where(and(eq(otps.phone, phone), gt(otps.createdAt, since)));
  if (recent.length >= MAX_SENDS_PER_WINDOW) {
    return { ok: false as const, error: t("Too many codes requested. Please wait a few minutes and try again.") };
  }
  const code = randomDigits(4);
  await db.insert(otps)
    .values({ phone, codeHash: hmac(`${phone}:${code}`), expiresAt: new Date(Date.now() + TTL_MS) });
  await sendSms(phone, `${code} is your ${store.name} verification code. It expires in 10 minutes.`);
  // Only a development machine returns the code, to try the checkout without SMS
  return { ok: true as const, devCode: showsTestCodes() ? code : undefined };
}

/** Checks the latest unexpired code for this phone. Marks it used on success. */
export async function verifyOtp(phone: string, code: string) {
  const { t } = await getT();
  if (!smsWorks()) return { ok: false as const, error: t("SMS codes are not available yet.") };
  return db.transaction(async (tx) => {
    // Locked, so that guesses sent at the same moment are all counted
    const row = await tx
      .select()
      .from(otps)
      .where(and(eq(otps.phone, phone), gt(otps.expiresAt, new Date())))
      .orderBy(desc(otps.id))
      .limit(1)
      .for("update")
      .then((r) => r[0]);
    if (!row || row.verified) return { ok: false as const, error: t("Your code has expired. Please request a new one.") };
    if (row.attempts >= MAX_ATTEMPTS) return { ok: false as const, error: t("Too many wrong tries. Please request a new code.") };
    const good = safeEqual(row.codeHash, hmac(`${phone}:${code.trim()}`));
    await tx.update(otps)
      .set(good ? { verified: true } : { attempts: row.attempts + 1 })
      .where(eq(otps.id, row.id));
    return good ? { ok: true as const } : { ok: false as const, error: t("That code is not right. Please check the SMS and try again.") };
  });
}
