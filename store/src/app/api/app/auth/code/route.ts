import { z } from "zod";
import { cleanAddress, fail, loginOptions, preflight, readJson, reply, sendLoginCode, tooMany } from "@/lib/app-auth";

export const OPTIONS = preflight;
const body = z.object({ channel: z.enum(["email", "phone"]), to: z.string().max(200) });

/** Sends a log-in code by email or SMS. */
export async function POST(req: Request) {
  const input = body.safeParse(await readJson(req));
  if (!input.success) return fail("Please enter your email or mobile number.");
  const { channel } = input.data;
  if (!loginOptions()[channel]) return fail("This way to log in is not available yet.", 503);
  const to = cleanAddress(channel, input.data.to);
  if (!to) return fail(channel === "email" ? "Please check the email address." : "Please enter a Bangladeshi mobile number, like 01712345678.");
  if (tooMany(req, "code", 10)) return fail("Too many codes requested. Please wait a few minutes.", 429);
  const sent = await sendLoginCode(channel, to);
  return sent.ok ? reply({ to, devCode: sent.devCode }) : fail(sent.error, 429);
}
