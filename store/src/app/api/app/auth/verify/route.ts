import { z } from "zod";
import { accountFor, checkLoginCode, cleanAddress, fail, loginOptions, preflight, readJson, reply, startSession, tooMany } from "@/lib/app-auth";

export const OPTIONS = preflight;
const body = z.object({ channel: z.enum(["email", "phone"]), to: z.string().max(200), code: z.string().regex(/^\d{6}$/) });

export async function POST(req: Request) {
  const input = body.safeParse(await readJson(req));
  if (!input.success) return fail("Please enter the 6-digit code.");
  const { channel, code } = input.data;
  const to = cleanAddress(channel, input.data.to);
  if (!to || !loginOptions()[channel]) return fail("Please start again.");
  if (tooMany(req, "verify", 30)) return fail("Too many tries. Please wait a few minutes.", 429);
  const problem = await checkLoginCode(channel, to, code);
  if (problem) return fail(problem);
  return reply(await startSession(await accountFor({ provider: channel, subject: to })));
}
