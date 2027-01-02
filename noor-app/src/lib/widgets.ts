import { Capacitor, registerPlugin } from '@capacitor/core';
import type { AppSettings, PrayerItem } from '../types';
import { clockFor, formatTime, getLang, t, tr, type Lang } from './i18n';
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
  /** The widget writes the numbers itself */
  lang: Lang;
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
  /** "at 12:05 PM" */
  nextTime: string;
  /** "Dhuhr in %s"; %s is the running countdown */
  countdown: string;
  nextAt: number;
  /** When the countdown to the next prayer (or to sunrise, during Fajr) began */
  from: number;
}

export interface WidgetSchedule {
  days: WidgetDay[];
  segments: WidgetSegment[];
  /** Names of the five prayers */
  names: string[];
  /** Shown when the schedule has run out */
  empty: string;
}

/** So that a widget stays right for months when Noor is not opened */
const DAYS = 100;
const SHOWN: Array<PrayerItem['id']> = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];

function midnight(noonish: Date, timeZone?: string): number {
  const [h, m] = clockFor('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', ...(timeZone ? { timeZone } : {}) })
    .format(noonish)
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
    const at = Object.fromEntries(prayers.map(p => [p.id, p.time.getTime()])) as Record<PrayerItem['id'], number>;
    const windows = restrictedWindowsForDay(location, calcMethod, madhab, now, d).filter(w => w.kind === 'forbidden');
    const forbidden = (id: string) => windows.find(w => w.id === id)!;
    const from = (id: string) => t('No salah from {time}', { time: time(forbidden(id).start.getTime()) });

    const day = days.length;
    days.push({
      hijri: formatHijriDate(new Date(at.dhuhr), offset, tz).replace(/ (AH|হিজরি)$/, ''),
      times: SHOWN.map(id => formatTime(new Date(at[id]), tz, true))
    });
    shownAt.push(SHOWN.map(id => at[id]));
    for (const p of prayers) starts.push({ at: at[p.id], name: tr(p.name) });

    events.push(
      { at: midnight(new Date(at.dhuhr), tz), day },
      { at: tahajjudTime(location, calcMethod, madhab, now, d).getTime(), title: t('Tahajjud'), current: 4, warn: '' },
      { at: at.fajr, title: t('Fajr'), current: 0, warn: from('sunrise') },
      { at: forbidden('sunrise').end.getTime(), title: t('Duha'), current: -1, warn: from('zawal') },
      { at: at.dhuhr, title: t('Dhuhr'), current: 1, warn: '' },
      { at: at.asr, title: t('Asr'), current: 2, warn: from('sunset') },
      { at: at.maghrib, title: t('Maghrib'), current: 3, warn: '' },
      { at: at.isha, title: t('Isha'), current: 4, warn: '' },
      ...windows.map(w => ({
        at: w.start.getTime(),
        title: tr(w.title.replace(/ \(.*/, '')),
        current: w.id === 'sunset' ? 2 : -1,
        warn: t('No salah until {time}', { time: time(w.end.getTime()) })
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
      nextTime: t('at {time}', { time: time(next.at) }),
      countdown: t('{name} in %s', { name: next.name }),
      nextAt: next.at,
      from: starts[nextIdx - 1].at
    });
  });
  return {
    days,
    segments,
    names: [t('Fajr'), t('Dhuhr'), t('Asr'), t('Maghrib'), t('Isha')],
    empty: t('Open Noor to show your prayer times')
  };
}

let done = '';
/** Once a day, and when something changed. It was once done on every return to the app, and held back the first picture of the page. */
export async function syncWidgetSchedule(settings: WidgetSettings): Promise<void> {
  const key = JSON.stringify([settings, getLang(), new Date().toDateString()]);
  if (!hasWidgets() || done === key) return;
  await NoorWidgets.setSchedule({ schedule: buildWidgetSchedule(settings, new Date()) });
  done = key;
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
