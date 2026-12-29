import { useEffect, useMemo, useState } from 'react';
import type { AlertId, AppSettings, PrayerItem } from '../types';
import type { TKey } from './i18n';
import { formatPrayerTime, prayerTimesForDay, tahajjudTime } from './prayerUtils';
import { SUNRISE_MINUTES, SUNSET_MINUTES, ZAWAL_MINUTES } from './restrictedTimes';

/*
 * The day as back-to-back periods: prayers, optional prayers and forbidden times. Shared by the card
 * at the top of the Today screen (what is it now, what is next) and the list of prayer times.
 */

export type PeriodKind = 'prayer' | 'optional' | 'forbidden';
export type PeriodId = AlertId | 'duha';

export interface Period {
  id: PeriodId;
  kind: PeriodKind;
  name: TKey;
  arabic: string;
  /** small text next to the name */
  note?: TKey;
  start: number;
  end: number;
  /** reminder whose bell sits on this row */
  alertId?: AlertId;
  /** shown on the row while it is current */
  hint?: TKey;
}

export interface PrayerDay {
  now: number;
  periods: Period[];
  /** The period we are in. Before Fajr that is last night's Isha or Tahajjud, with last night's times. */
  current: Period | null;
  /** Between midnight and Fajr it is still last night */
  beforeFajr: boolean;
  next: { name: TKey; time: number };
  /** 5:18 am, in the location's time zone */
  fmt: (ms: number) => string;
}

const MIN = 60_000;
const DAY = 24 * 60 * MIN;

/** Ticks once a second on its own, so the rest of the app doesn't re-render every second. */
export function usePrayerDay(settings: AppSettings, prayers: PrayerItem[]): PrayerDay {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const { location, calcMethod, madhab } = settings;
  const { periods, tahajjudToday, fajrTomorrow } = useMemo(() => {
    const from = prayers[0].time;
    const t = Object.fromEntries(prayers.map(p => [p.id, p.time.getTime()])) as Record<PrayerItem['id'], number>;
    const arabic = Object.fromEntries(prayers.map(p => [p.id, p.arabic])) as Record<PrayerItem['id'], string>;
    const fajrTomorrow = prayerTimesForDay(location, calcMethod, madhab, from, 1)[0].time.getTime();
    // Tahajjud of the night before today's Fajr, and of the coming night
    const [tahajjudToday, tahajjudNext] = [0, 1].map(day =>
      tahajjudTime(location, calcMethod, madhab, from, day).getTime()
    );
    const sunriseEnd = t.sunrise + SUNRISE_MINUTES * MIN;
    const zawalStart = t.dhuhr - ZAWAL_MINUTES * MIN;
    const sunsetStart = t.maghrib - SUNSET_MINUTES * MIN;
    const periods: Period[] = [
      { id: 'fajr', kind: 'prayer', name: 'Fajr', arabic: arabic.fajr, start: t.fajr, end: t.sunrise, alertId: 'fajr', hint: 'Nafl makruh after Fajr' },
      { id: 'sunrise', kind: 'forbidden', name: 'Forbidden', arabic: arabic.sunrise, note: 'Sunrise', start: t.sunrise, end: sunriseEnd, alertId: 'sunrise' },
      { id: 'duha', kind: 'optional', name: 'Duha', arabic: 'الضحى', note: 'optional', start: sunriseEnd, end: zawalStart },
      { id: 'zawal', kind: 'forbidden', name: 'Forbidden', arabic: 'الزوال', note: 'Zawal', start: zawalStart, end: t.dhuhr, alertId: 'zawal' },
      { id: 'dhuhr', kind: 'prayer', name: 'Dhuhr', arabic: arabic.dhuhr, start: t.dhuhr, end: t.asr, alertId: 'dhuhr' },
      { id: 'asr', kind: 'prayer', name: 'Asr', arabic: arabic.asr, start: t.asr, end: sunsetStart, alertId: 'asr', hint: 'Nafl makruh after Asr' },
      { id: 'sunset', kind: 'forbidden', name: 'Forbidden', arabic: 'الغروب', note: 'Sunset', start: sunsetStart, end: t.maghrib, alertId: 'sunset', hint: "Today's Asr is still valid if you missed it" },
      { id: 'maghrib', kind: 'prayer', name: 'Maghrib', arabic: arabic.maghrib, start: t.maghrib, end: t.isha, alertId: 'maghrib' },
      { id: 'isha', kind: 'prayer', name: 'Isha', arabic: arabic.isha, start: t.isha, end: fajrTomorrow, alertId: 'isha' },
      { id: 'tahajjud', kind: 'optional', name: 'Tahajjud', arabic: 'التهجد', note: 'optional', start: tahajjudNext, end: fajrTomorrow, alertId: 'tahajjud', hint: 'Last third of the night' }
    ];
    return { periods, tahajjudToday, fajrTomorrow };
  }, [prayers, location, calcMethod, madhab]);

  const fajr = periods[0].start;
  const beforeFajr = now < fajr;
  let current: Period | null;
  if (beforeFajr) {
    // In the far north Isha can begin after midnight
    const [maghrib, isha, tahajjud] = ['maghrib', 'isha', 'tahajjud'].map(id => periods.find(p => p.id === id)!);
    const ishaStart = isha.start - DAY;
    current =
      now >= tahajjudToday
        ? { ...tahajjud, start: tahajjudToday, end: fajr }
        : now >= ishaStart
          ? { ...isha, start: ishaStart, end: fajr }
          : { ...maghrib, start: maghrib.start - DAY, end: ishaStart };
  } else {
    // Tahajjud falls inside Isha's time, so the period that began last is the current one
    current = periods.filter(p => p.start <= now && now < p.end).at(-1) ?? null;
  }
  const coming = periods.find(p => p.kind === 'prayer' && p.start > now);

  return {
    now,
    periods: beforeFajr
      ? periods.map(p =>
          p.id === 'isha'
            ? { ...p, start: p.start - DAY, end: fajr }
            : p.id === 'tahajjud'
              ? { ...p, start: tahajjudToday, end: fajr }
              : p
        )
      : periods,
    current,
    beforeFajr,
    next: coming ? { name: coming.name, time: coming.start } : { name: 'Fajr', time: fajrTomorrow },
    fmt: ms => formatPrayerTime(new Date(ms), location.timeZone)
  };
}
