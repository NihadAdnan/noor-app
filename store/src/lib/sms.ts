import "server-only";

/**
 * Sends an SMS. In sandbox mode it is not sent: a development machine writes it to its log, the live site writes nothing (phone numbers
 * and codes do not belong in a log). See src/lib/services.ts for what the shop shows without SMS.
 * To go live, add your SMS gateway call (e.g. a local BD gateway's HTTP API) below
 * and set SMS_MODE=live.
 */
export async function sendSms(phone: string, message: string) {
  if (process.env.SMS_MODE !== "live") {
    if (process.env.NODE_ENV !== "production") console.log(`[sms:sandbox] to ${phone}: ${message}`);
    return { ok: true as const, sandbox: true };
  }
  // TODO(live): call your SMS provider here and return { ok: true } on success.
  throw new Error("SMS_MODE=live but no SMS provider is configured in src/lib/sms.ts");
}

export const smsSandbox = () => process.env.SMS_MODE !== "live";
