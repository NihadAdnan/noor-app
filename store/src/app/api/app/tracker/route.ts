import { and, eq, gte } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import type { TrackerEntries } from "@/db/schema";
import { fail, preflight, readJson, reply, sessionUser } from "@/lib/app-auth";

export const OPTIONS = preflight;

const { appUsers, trackerDays } = schema;
const HISTORY_DAYS = 100;
const MAX_KEYS = 200;

const day = z.string().regex(/^20\d\d-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/);
const entries = z.record(z.string().regex(/^[a-z0-9:_-]{1,64}$/), z.tuple([z.number().int().min(0).max(1_000_000), z.number().int().min(0)]));
const body = z.object({
  days: z.record(day, entries).default({}),
  prefs: z.object({ value: z.unknown(), at: z.number().int().min(0) }).nullish(),
});

/**
 * Sends the phone's changes and gets back everything: { days, prefs }.
 * Each entry carries the time it was set, and the newest one wins, so phones that were offline can catch up.
 */
export async function POST(req: Request) {
  const user = await sessionUser(req);
  if (!user) return fail("Please log in again.", 401);
  const input = body.safeParse(await readJson(req));
  if (!input.success || Object.keys(input.data.days).length > HISTORY_DAYS || JSON.stringify(input.data.prefs ?? null).length > 20_000) {
    return fail("The tracker could not be saved.");
  }
  // A phone whose clock runs ahead must not win forever
  const latest = Date.now() + 60_000;

  const prefs = await db.transaction(async (tx) => {
    // Two phones of one person take turns
    const me = (await tx.select({ prefs: appUsers.prefs }).from(appUsers).where(eq(appUsers.id, user.id)).for("update"))[0];
    for (const [date, changes] of Object.entries(input.data.days)) {
      const where = and(eq(trackerDays.userId, user.id), eq(trackerDays.day, date));
      const old = (await tx.select().from(trackerDays).where(where))[0]?.entries ?? {};
      const merged: TrackerEntries = { ...old };
      for (const [key, [value, at]] of Object.entries(changes)) {
        if (merged[key] ? at > merged[key][1] : Object.keys(merged).length < MAX_KEYS) merged[key] = [value, Math.min(at, latest)];
      }
      await tx
        .insert(trackerDays)
        .values({ userId: user.id, day: date, entries: merged })
        .onConflictDoUpdate({ target: [trackerDays.userId, trackerDays.day], set: { entries: merged } });
    }
    const sent = input.data.prefs;
    if (!sent || (me.prefs && me.prefs.at >= sent.at)) return me.prefs;
    const next = { value: sent.value, at: Math.min(sent.at, latest) };
    await tx.update(appUsers).set({ prefs: next }).where(eq(appUsers.id, user.id));
    return next;
  });

  const from = new Date(Date.now() - HISTORY_DAYS * 86_400_000).toISOString().slice(0, 10);
  const rows = await db.select().from(trackerDays).where(and(eq(trackerDays.userId, user.id), gte(trackerDays.day, from)));
  return reply({ days: Object.fromEntries(rows.map((r) => [r.day, r.entries])), prefs });
}
