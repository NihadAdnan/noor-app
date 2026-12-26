import type { CalcMethodId, CityLocation, MadhabId } from '../types';
import { formatTimeRange } from './i18n';
import { prayerTimesForDay } from './prayerUtils';

/*
 * Times when salah is forbidden or disliked (makruh).
 *
 * Forbidden for every prayer (hadith of 'Uqbah ibn 'Amir, Sahih Muslim 831: "when the sun rises
 * until it is fully up, when it stands at its height at midday until it passes the meridian, and
 * when it begins to set until it has set"):
 *   - sunrise           sunrise -> about 15 min later
 *   - zawal (midday)    a few minutes before Dhuhr begins
 *   - sunset            about 15 min before Maghrib -> Maghrib
 *     (Hanafi: that same day's Asr, if not yet prayed, is still valid then, though late)
 *
 * Makruh for voluntary (nafl) prayers only, after praying the fard of Fajr / Asr
 * (Sahih al-Bukhari 586). Missed fard (qada) may still be prayed in these two periods.
 *   - after Fajr        Fajr -> sunrise
 *   - after Asr         Asr  -> the forbidden sunset period
 *
 * The minute margins are the common approximations used in South Asian timetables.
 */

export const SUNRISE_MINUTES = 15;
export const ZAWAL_MINUTES = 7;
export const SUNSET_MINUTES = 15;

export type RestrictionKind = 'forbidden' | 'makruh';

export interface RestrictedWindow {
  id: 'afterFajr' | 'sunrise' | 'zawal' | 'afterAsr' | 'sunset';
  kind: RestrictionKind;
  title: string;
  detail: string;
  start: Date;
  end: Date;
  /** "6:12 – 6:27 AM" in the location's time zone */
  range: string;
}

const MIN = 60_000;

function rangeLabel(start: Date, end: Date, timeZone?: string): string {
  return formatTimeRange(start.getTime(), end.getTime(), timeZone);
}

export function restrictedWindowsForDay(
  location: CityLocation,
  method: CalcMethodId,
  madhab: MadhabId,
  from: Date,
  dayOffset = 0
): RestrictedWindow[] {
  const t = Object.fromEntries(
    prayerTimesForDay(location, method, madhab, from, dayOffset).map(p => [p.id, p.time])
  ) as Record<'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha', Date>;
  const tz = location.timeZone;
  const sunriseEnd = new Date(t.sunrise.getTime() + SUNRISE_MINUTES * MIN);
  const zawalStart = new Date(t.dhuhr.getTime() - ZAWAL_MINUTES * MIN);
  const sunsetStart = new Date(t.maghrib.getTime() - SUNSET_MINUTES * MIN);
  const hanafi = madhab === 'Hanafi';

  const windows: Array<Omit<RestrictedWindow, 'range'>> = [
    {
      id: 'afterFajr',
      kind: 'makruh',
      title: 'After Fajr',
      detail: 'Nafl is makruh once you have prayed Fajr. Fajr itself and missed (qada) prayers are fine.',
      start: t.fajr,
      end: t.sunrise
    },
    {
      id: 'sunrise',
      kind: 'forbidden',
      title: 'Sunrise',
      detail: 'No salah while the sun is rising.',
      start: t.sunrise,
      end: sunriseEnd
    },
    {
      id: 'zawal',
      kind: 'forbidden',
      title: 'Zawal (midday)',
      detail: 'No salah while the sun is at its height. Dhuhr begins right after.',
      start: zawalStart,
      end: t.dhuhr
    },
    {
      id: 'afterAsr',
      kind: 'makruh',
      title: 'After Asr',
      detail: 'Nafl is makruh once you have prayed Asr. Asr itself and missed (qada) prayers are fine.',
      start: t.asr,
      end: sunsetStart
    },
    {
      id: 'sunset',
      kind: 'forbidden',
      title: 'Sunset',
      detail: hanafi
        ? "No salah while the sun is setting — except today's Asr if you have not prayed it yet (valid, but late)."
        : 'No salah while the sun is setting.',
      start: sunsetStart,
      end: t.maghrib
    }
  ];
  return windows
    .filter(w => w.end.getTime() > w.start.getTime())
    .map(w => ({ ...w, range: rangeLabel(w.start, w.end, tz) }));
}

export interface RestrictionStatus {
  /** Window we are inside right now, if any */
  current: RestrictedWindow | null;
  /** The next window to start (may be tomorrow's) */
  next: RestrictedWindow;
  /** Today's windows, in order */
  today: RestrictedWindow[];
}

export function restrictionStatus(
  location: CityLocation,
  method: CalcMethodId,
  madhab: MadhabId,
  now: Date = new Date()
): RestrictionStatus {
  const today = restrictedWindowsForDay(location, method, madhab, now);
  const tomorrow = restrictedWindowsForDay(location, method, madhab, now, 1);
  const ms = now.getTime();
  const current = today.find(w => w.start.getTime() <= ms && ms < w.end.getTime()) ?? null;
  const next = [...today, ...tomorrow].find(w => w.start.getTime() > ms) ?? tomorrow[0];
  return { current, next, today };
}
