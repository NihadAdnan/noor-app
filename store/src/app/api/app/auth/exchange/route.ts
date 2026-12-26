import { z } from "zod";
import { exchange, fail, preflight, readJson, reply } from "@/lib/app-auth";

export const OPTIONS = preflight;
const body = z.object({ code: z.string().max(100), verifier: z.string().min(43).max(128) });

/** The app swaps the one-time code from a browser log-in for its session. */
export async function POST(req: Request) {
  const input = body.safeParse(await readJson(req));
  const session = input.success ? await exchange(input.data.code, input.data.verifier) : null;
  return session ? reply(session) : fail("This login has expired. Please try again.");
}
