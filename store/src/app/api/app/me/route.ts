import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { endSession, fail, preflight, publicUser, readJson, reply, sessionUser } from "@/lib/app-auth";

export const OPTIONS = preflight;
const LOGIN = "Please log in again.";

export async function PATCH(req: Request) {
  const user = await sessionUser(req);
  if (!user) return fail(LOGIN, 401);
  const input = z.object({ name: z.string().trim().max(60) }).safeParse(await readJson(req));
  if (!input.success) return fail("Please enter a shorter name.");
  const changed = await db.update(schema.appUsers).set(input.data).where(eq(schema.appUsers.id, user.id)).returning();
  return reply({ user: publicUser(changed[0]) });
}

/** Logs this phone out; with ?account=1 it deletes the account and everything in it. */
export async function DELETE(req: Request) {
  if (new URL(req.url).searchParams.get("account") !== "1") {
    await endSession(req);
    return reply({ ok: true });
  }
  const user = await sessionUser(req);
  if (!user) return fail(LOGIN, 401);
  await db.delete(schema.appUsers).where(eq(schema.appUsers.id, user.id));
  return reply({ ok: true });
}
