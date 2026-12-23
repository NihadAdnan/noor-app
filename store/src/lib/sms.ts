import "server-only";

/**
 * Sends an SMS. In sandbox mode the message is only written to the server log.
 * To go live, add your SMS gateway call (e.g. a local BD gateway's HTTP API) below
 * and set SMS_MODE=live.
 */
export async function sendSms(phone: string, message: string) {
  if (process.env.SMS_MODE !== "live") {
    console.log(`[sms:sandbox] to ${phone}: ${message}`);
    return { ok: true as const, sandbox: true };
  }
  // TODO(live): call your SMS provider here and return { ok: true } on success.
  throw new Error("SMS_MODE=live but no SMS provider is configured in src/lib/sms.ts");
}

export const smsSandbox = () => process.env.SMS_MODE !== "live";
