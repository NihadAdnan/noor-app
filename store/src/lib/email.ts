import "server-only";

/**
 * Email through Brevo's web API (free for 300 emails a day; one confirmed sender address is enough).
 * Set BREVO_API_KEY and EMAIL_FROM. Without them, email log-in is offered only on a development machine.
 */
export const emailReady = () => !!process.env.BREVO_API_KEY && !!process.env.EMAIL_FROM;

export async function sendEmail(to: string, subject: string, text: string) {
  const res = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": process.env.BREVO_API_KEY!, "content-type": "application/json" },
    body: JSON.stringify({ sender: { name: "Noor", email: process.env.EMAIL_FROM }, to: [{ email: to }], subject, textContent: text }),
    signal: AbortSignal.timeout(10_000),
  });
  if (!res.ok) throw new Error(`Brevo answered ${res.status}: ${(await res.text()).slice(0, 200)}`);
}
