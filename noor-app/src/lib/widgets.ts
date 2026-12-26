import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AppSettings, PrayerItem } from '../types';
import { formatHijriDate, formatPrayerTime, prayerTimesForDay, effectiveHijriOffset, tahajjudTime } from './prayerUtils';
import { restrictedWindowsForDay } from './restrictedTimes';

/**
 * Android home screen widgets (android/.../widget). They work while Noor is closed, so the app hands
 * them everything beforehand: what to show at each moment of the coming weeks, and the tasbih count.
 */

export interface WidgetTap {
  /** ms: the last of these taps */
  at: number;
  count: number;
}

/** What the tasbih widget needs to count by itself */
export interface WidgetTasbih {
  count: number;
  goal: number;
  label: string;
  step: number | null;
  /** The after-prayer set */
  set: Array<{ label: string; goal: number }>;
}

const NoorWidgets = registerPlugin<{
  setSchedule(options: { schedule: WidgetSchedule }): Promise<void>;
  setTasbih(options: { tasbih: WidgetTasbih }): Promise<void>;
  takeTaps(): Promise<{ taps: WidgetTap[] }>;
}>('NoorWidgets');

export const hasWidgets = () => Capacitor.getPlatform() === 'android';

type WidgetSettings = Pick<AppSettings, 'location' | 'calcMethod' | 'madhab' | 'hijriOffset'>;

interface WidgetDay {
  hijri: string;
  /** Fajr, Dhuhr, Asr, Maghrib, Isha, without am/pm */
  times: string[];
}

/** A stretch of time in which nothing on the widgets changes, except the countdown */
interface WidgetSegment {
  start: number;
  end: number;
  /** Index in days */
  day: number;
  title: string;
  /** One letter per prayer: (p)ast, (o)n now, (c)oming */
  cells: string;
  /** Forbidden time that is happening or comes next */
  warn: string;
  next: string;
  nextTime: string;
  nextAt: number;
  /** When the countdown to the next prayer (or to sunrise, during Fajr) began */
  from: number;
}

export interface WidgetSchedule {
  days: WidgetDay[];
  segments: WidgetSegment[];
}

/** As many as the prayer alerts, so both keep working if the app is not opened for weeks */
const DAYS = 30;
const SHOWN: Array<PrayerItem['id']> = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

function midnight(noonish: Date, timeZone?: string): number {
  const [h, m] = noonish
    .toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(timeZone ? { timeZone } : {}) })
    .split(':')
    .map(Number);
  return noonish.getTime() - (h * 60 + m) * 60_000 - (noonish.getTime() % 60_000);
}

/** The same periods as the prayer list on the Today screen (PrayerDay.tsx). */
export function buildWidgetSchedule({ location, calcMethod, madhab, hijriOffset }: WidgetSettings, now: Date): WidgetSchedule {
  const tz = location.timeZone;
  const time = (ms: number) => formatPrayerTime(new Date(ms), tz);
  const offset = effectiveHijriOffset(hijriOffset, location);

  const days: WidgetDay[] = [];
  /** Everything that changes a widget, in order. A new day keeps the period that is running. */
  const events: Array<{ at: number; day?: number; title?: string; current?: number; warn?: string }> = [];
  const starts: Array<{ at: number; name: string }> = [];
  const shownAt: number[][] = [];

  // From yesterday, because its Isha runs until this morning's Fajr
  for (let d = -1; d <= DAYS; d++) {
    const prayers = prayerTimesForDay(location, calcMethod, madhab, now, d);
    const t = Object.fromEntries(prayers.map(p => [p.id, p.time.getTime()])) as Record<PrayerItem['id'], number>;
    const windows = restrictedWindowsForDay(location, calcMethod, madhab, now, d).filter(w => w.kind === 'forbidden');
    const forbidden = (id: string) => windows.find(w => w.id === id)!;
    const from = (id: string) => `No salah from ${time(forbidden(id).start.getTime())}`;

    const day = days.length;
    days.push({
      hijri: formatHijriDate(new Date(t.dhuhr), offset, tz).replace(/ AH$/, ''),
      times: SHOWN.map(id => time(t[id]).replace(/\s*[ap]\.?m\.?$/i, ''))
    });
    shownAt.push(SHOWN.map(id => t[id]));
    for (const p of prayers) starts.push({ at: t[p.id], name: p.name });

    events.push(
      { at: midnight(new Date(t.dhuhr), tz), day },
      { at: tahajjudTime(location, calcMethod, madhab, now, d).getTime(), title: 'Tahajjud', current: 4, warn: '' },
      { at: t.fajr, title: 'Fajr', current: 0, warn: from('sunrise') },
      { at: forbidden('sunrise').end.getTime(), title: 'Duha', current: -1, warn: from('zawal') },
      { at: t.dhuhr, title: 'Dhuhr', current: 1, warn: '' },
      { at: t.asr, title: 'Asr', current: 2, warn: from('sunset') },
      { at: t.maghrib, title: 'Maghrib', current: 3, warn: '' },
      { at: t.isha, title: 'Isha', current: 4, warn: '' },
      ...windows.map(w => ({
        at: w.start.getTime(),
        title: w.title.replace(/ \(.*/, ''),
        current: w.id === 'sunset' ? 2 : -1,
        warn: `No salah until ${time(w.end.getTime())}`
      }))
    );
  }
  events.sort((a, b) => a.at - b.at);

  const segments: WidgetSegment[] = [];
  let state = { day: 0, title: '', current: -1, warn: '' };
  events.forEach((event, i) => {
    const { at: start, ...change } = event;
    state = { ...state, ...change };
    const end = events[i + 1]?.at;
    if (end === undefined || end <= start || end <= now.getTime()) return;
    const nextIdx = starts.findIndex(s => s.at > start);
    if (nextIdx < 1) return;
    const next = starts[nextIdx];
    segments.push({
      start,
      end,
      day: state.day,
      title: state.title,
      cells: shownAt[state.day].map((at, k) => (k === state.current ? 'o' : at <= start ? 'p' : 'c')).join(''),
      warn: state.warn,
      next: next.name,
      nextTime: time(next.at),
      nextAt: next.at,
      from: starts[nextIdx - 1].at
    });
  });
  return { days, segments };
}

export async function syncWidgetSchedule(settings: WidgetSettings): Promise<void> {
  if (!hasWidgets()) return;
  await NoorWidgets.setSchedule({ schedule: buildWidgetSchedule(settings, new Date()) });
}

export async function showOnTasbihWidget(tasbih: WidgetTasbih): Promise<void> {
  if (!hasWidgets()) return;
  await NoorWidgets.setTasbih({ tasbih });
}

/** Taps made on the widget since the last call. The app adds them to its own count. */
export async function takeWidgetTaps(): Promise<WidgetTap[]> {
  if (!hasWidgets()) return [];
  try {
    return (await NoorWidgets.takeTaps()).taps;
  } catch {
    return [];
  }
}
