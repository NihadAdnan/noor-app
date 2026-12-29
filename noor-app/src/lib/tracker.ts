import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CUSTOM_ICON, DEFAULT_TRACKERS, TRACKERS, type TrackerDef } from '../data/trackers';
import type { AppSettings } from '../types';
import { api, ApiError, type Account } from './account';
import type { TKey } from './i18n';
import { prayerTimesForDay, zonedYmd } from './prayerUtils';

/*
 * Daily tracker of salah and good deeds. Every day has its own page of entries, so a new day starts
 * empty and older days stay. Changes are saved on the phone at once and sent to the account when there
 * is a connection.
 */

/** [value, when it was set in ms]. The newest one wins when two phones differ. */
type Entry = [number, number];
type Days = Record<string, Record<string, Entry>>;

export const SALAH = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'] as const;
export type SalahId = (typeof SALAH)[number];
/** How a prayer was prayed; 0 = not marked */
export const PRAYED = { onTime: 1, jamaah: 2, late: 3 } as const;

export interface CustomTracker {
  id: string;
  name: string;
  goal: number;
}
export interface TrackerPrefs {
  enabled: string[];
  goals: Record<string, number>;
  custom: CustomTracker[];
}

interface Saved {
  days: Days;
  prefs: { value: TrackerPrefs; at: number } | null;
  /** Changes the server has not confirmed: day → keys */
  unsent: Record<string, string[]>;
  prefsUnsent: boolean;
}

export type SyncState = 'saving' | 'saved' | 'offline';

const HISTORY_DAYS = 100;
const cacheKey = (userId: number) => `noor_tracker_v1_${userId}`;

/* --------------------------------------------------------------- days */

export function addDays(day: string, n: number): string {
  const d = new Date(`${day}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const weekday = (day: string) => new Date(`${day}T12:00:00Z`).getUTCDay();

const SALAH_NAMES: Record<SalahId, TKey> = { fajr: 'Fajr', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha' };
export const salahName = (id: SalahId, day: string): TKey => (id === 'dhuhr' && weekday(day) === 5 ? "Jumu'ah" : SALAH_NAMES[id]);

/** A day lasts from Fajr to Fajr, so Isha and Tahajjud after midnight still belong to the evening before. */
export function trackerDay({ location, calcMethod, madhab }: Pick<AppSettings, 'location' | 'calcMethod' | 'madhab'>, now: Date): string {
  const { y, m, d } = zonedYmd(now, location.timeZone);
  const date = `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
  return now < prayerTimesForDay(location, calcMethod, madhab, now)[0].time ? addDays(date, -1) : date;
}

/** Whether a prayer of the current tracker day has not begun yet */
export function isSalahAhead(settings: Pick<AppSettings, 'location' | 'calcMethod' | 'madhab'>, today: string, id: SalahId, now: Date): boolean {
  const { location, calcMethod, madhab } = settings;
  // After midnight the tracker is still on the day before, and all of its prayers have begun
  if (Number(today.slice(8)) !== zonedYmd(now, location.timeZone).d) return false;
  const time = prayerTimesForDay(location, calcMethod, madhab, now).find(p => p.id === id)?.time;
  return !!time && now < time;
}

/* -------------------------------------------------------------- prefs */

const DEFAULT_PREFS: TrackerPrefs = { enabled: DEFAULT_TRACKERS, goals: {}, custom: [] };

/** Prefs come from the server, so nothing about their shape is taken for granted */
function readPrefs(value: unknown): TrackerPrefs {
  const v = (value ?? {}) as Partial<TrackerPrefs>;
  const goodGoal = (n: unknown): n is number => typeof n === 'number' && n >= 1 && n <= 100_000;
  if (!Array.isArray(v.enabled)) return DEFAULT_PREFS;
  return {
    enabled: v.enabled.filter(id => typeof id === 'string'),
    goals: Object.fromEntries(Object.entries(v.goals ?? {}).filter(([, n]) => goodGoal(n))),
    custom: (Array.isArray(v.custom) ? v.custom : []).filter(
      c => c && typeof c.id === 'string' && typeof c.name === 'string' && goodGoal(c.goal)
    )
  };
}

/** Every tracker there is, with the person's own goals */
export function allTrackers(prefs: TrackerPrefs): TrackerDef[] {
  return [
    ...TRACKERS.map(t => ({ ...t, goal: prefs.goals[t.id] ?? t.goal })),
    ...prefs.custom.map(c => ({ ...c, icon: CUSTOM_ICON, unit: c.goal > 1 ? 'times' : undefined, custom: true }))
  ];
}

/* --------------------------------------------------------------- hook */

function load(userId: number): Saved {
  const empty: Saved = { days: {}, prefs: null, unsent: {}, prefsUnsent: false };
  try {
    const saved = { ...empty, ...(JSON.parse(localStorage.getItem(cacheKey(userId)) ?? '{}') as Partial<Saved>) };
    return saved.days && saved.unsent ? saved : empty;
  } catch {
    return empty;
  }
}

function merge(local: Saved, sent: Saved, server: { days: Days; prefs: Saved['prefs'] }, oldest: string): Saved {
  const days: Days = {};
  for (const day of new Set([...Object.keys(local.days), ...Object.keys(server.days)])) {
    if (day < oldest) continue;
    days[day] = { ...server.days[day] };
    for (const [key, entry] of Object.entries(local.days[day] ?? {})) {
      if (!days[day][key] || entry[1] > days[day][key][1]) days[day][key] = entry;
    }
  }
  // Still unsent: whatever was changed while the request was on its way
  const unsent: Saved['unsent'] = {};
  for (const [day, keys] of Object.entries(local.unsent)) {
    const left = keys.filter(k => !sent.unsent[day]?.includes(k) || local.days[day]?.[k]?.[1] !== sent.days[day]?.[k]?.[1]);
    if (left.length > 0) unsent[day] = left;
  }
  const changedSince = local.prefs?.at !== sent.prefs?.at;
  const newerPrefs = server.prefs && (!local.prefs || server.prefs.at > local.prefs.at) ? server.prefs : local.prefs;
  return { days, unsent, prefs: newerPrefs, prefsUnsent: local.prefsUnsent && changedSince };
}

export function useTracker(account: Account | null, today: string) {
  const userId = account?.user.id ?? null;
  const [state, setState] = useState<{ userId: number | null; saved: Saved }>(() => ({ userId, saved: load(userId ?? 0) }));
  // Another account: start from its own data
  if (state.userId !== userId) setState({ userId, saved: load(userId ?? 0) });
  const { saved } = state;
  const [sync, setSync] = useState<SyncState>('saved');

  const latest = useRef(state);
  useEffect(() => {
    latest.current = state;
    if (state.userId === null) return;
    try { localStorage.setItem(cacheKey(state.userId), JSON.stringify(state.saved)); } catch { /* ignore */ }
  }, [state]);

  const running = useRef<Promise<boolean> | null>(null);
  /** Sends what is new and fetches the rest. Returns false when it did not work. */
  const syncNow = useCallback((): Promise<boolean> => {
    const run = async (): Promise<boolean> => {
      const { userId: user, saved: sent } = latest.current;
      if (user === null) return true;
      setSync('saving');
      const days = Object.fromEntries(
        Object.entries(sent.unsent).map(([day, keys]) => [day, Object.fromEntries(keys.map(k => [k, sent.days[day][k]]))])
      );
      try {
        const server = await api<{ days: Days; prefs: Saved['prefs'] }>('POST', 'tracker', {
          days,
          prefs: sent.prefsUnsent ? sent.prefs : undefined
        });
        setState(prev => (prev.userId === user ? { ...prev, saved: merge(prev.saved, sent, server, addDays(today, -HISTORY_DAYS)) } : prev));
        setSync('saved');
        return true;
      } catch (err) {
        setSync(err instanceof ApiError && err.status === 401 ? 'saved' : 'offline');
        return false;
      }
    };
    // One at a time; a second call waits for the first
    const next = (running.current ?? Promise.resolve(true)).then(run);
    running.current = next;
    return next;
  }, [today]);

  // When opened, when coming back to the app, and when the connection returns
  useEffect(() => {
    if (userId === null) return;
    const wake = () => {
      if (document.visibilityState === 'visible') void syncNow();
    };
    wake();
    document.addEventListener('visibilitychange', wake);
    window.addEventListener('online', wake);
    return () => {
      document.removeEventListener('visibilitychange', wake);
      window.removeEventListener('online', wake);
    };
  }, [userId, syncNow]);

  // Shortly after a change
  const pending = saved.prefsUnsent || Object.keys(saved.unsent).length > 0;
  useEffect(() => {
    if (!pending || userId === null) return;
    const timer = window.setTimeout(() => void syncNow(), 1200);
    return () => window.clearTimeout(timer);
  }, [saved.days, saved.prefs, pending, userId, syncNow]);

  const change = useCallback((day: string, key: string, next: (value: number) => number) => {
    setState(prev => {
      const old = prev.saved.days[day]?.[key] ?? [0, 0];
      const value = Math.min(1_000_000, Math.max(0, Math.round(next(old[0]))));
      if (value === old[0] || prev.userId === null) return prev;
      const entries = { ...prev.saved.days[day], [key]: [value, Math.max(Date.now(), old[1] + 1)] as Entry };
      const keys = new Set([...(prev.saved.unsent[day] ?? []), key]);
      return {
        ...prev,
        saved: { ...prev.saved, days: { ...prev.saved.days, [day]: entries }, unsent: { ...prev.saved.unsent, [day]: [...keys] } }
      };
    });
  }, []);

  const prefs = useMemo(() => readPrefs(saved.prefs?.value), [saved.prefs]);
  const setPrefs = (value: TrackerPrefs) =>
    setState(prev => ({
      ...prev,
      saved: { ...prev.saved, prefs: { value, at: Math.max(Date.now(), (prev.saved.prefs?.at ?? 0) + 1) }, prefsUnsent: true }
    }));

  const view = useMemo(() => {
    const get = (day: string, key: string) => saved.days[day]?.[key]?.[0] ?? 0;
    const duasOn = (day: string) =>
      Object.entries(saved.days[day] ?? {})
        .filter(([key, [n]]) => key.startsWith('dua:') && n > 0)
        .map(([key, [n]]) => ({ id: key.slice(4), count: n }));
    const valueOf = (day: string, t: TrackerDef) =>
      t.source === 'duas' ? duasOn(day).reduce((sum, d) => sum + d.count, 0) : get(day, t.id);
    const trackersOn = (day: string) => {
      const all = allTrackers(prefs);
      return prefs.enabled
        .map(id => all.find(t => t.id === id))
        .filter((t): t is TrackerDef => !!t && (!t.fridayOnly || weekday(day) === 5));
    };
    const isExcused = (day: string) => get(day, 'excused') > 0;
    const prayed = (day: string) => SALAH.filter(id => get(day, `salah:${id}`) > 0).length;
    const deedsDone = (day: string) => trackersOn(day).filter(t => valueOf(day, t) >= t.goal).length;
    /** 0–1: every prayer and every good deed counts the same */
    const score = (day: string) => {
      const parts = trackersOn(day).map(t => Math.min(1, valueOf(day, t) / t.goal));
      if (!isExcused(day)) parts.push(...SALAH.map(id => (get(day, `salah:${id}`) > 0 ? 1 : 0)));
      return parts.length > 0 ? parts.reduce((a, b) => a + b, 0) / parts.length : 0;
    };
    /** Days in a row with all five prayers. Excused days neither count nor break it, nor does an unfinished today. */
    const streak = () => {
      let n = prayed(today) === 5 ? 1 : 0;
      for (let i = 1; i <= HISTORY_DAYS; i++) {
        const day = addDays(today, -i);
        if (prayed(day) === 5) n++;
        else if (!isExcused(day)) break;
      }
      return n;
    };
    return {
      today, prefs, get, valueOf, duasOn, trackersOn, isExcused, prayed, deedsDone, score, streak,
      isEmpty: (day: string) => Object.values(saved.days[day] ?? {}).every(([n]) => n === 0)
    };
  }, [saved.days, prefs, today]);

  /** Forgets the copy on this phone, after logging out */
  const forget = () => {
    try { localStorage.removeItem(cacheKey(userId ?? 0)); } catch { /* ignore */ }
  };

  return { ...view, sync, forget, syncNow, change, setPrefs };
}

export type Tracker = ReturnType<typeof useTracker>;
