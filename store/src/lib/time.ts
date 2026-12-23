/** Time helpers. Business days follow Bangladesh time (UTC+6, no daylight saving). */
const DHAKA_OFFSET_MS = 6 * 3600 * 1000;

export function daysAgo(n: number) {
  return new Date(Date.now() - n * 24 * 3600 * 1000);
}

export function startOfTodayDhaka() {
  const local = Date.now() + DHAKA_OFFSET_MS;
  return new Date(local - (local % (24 * 3600 * 1000)) - DHAKA_OFFSET_MS);
}

export function isLiveNow(c: { active: boolean; startsAt: Date | null; endsAt: Date | null }) {
  const now = Date.now();
  return c.active && (!c.startsAt || +c.startsAt <= now) && (!c.endsAt || +c.endsAt > now);
}
