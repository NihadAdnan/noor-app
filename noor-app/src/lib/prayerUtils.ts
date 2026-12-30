import { CalculationMethod, Coordinates, HighLatitudeRule, Madhab, PolarCircleResolution, PrayerTimes, Qibla, Rounding } from 'adhan';
import { model as geomagneticModel } from 'geomagnetism';
import { digits, formatDate, formatTime, t } from './i18n';
import type { CalcMethodId, CityLocation, FixedMethodId, MadhabId, PrayerItem } from '../types';

const ZONE_METHODS: Record<string, FixedMethodId> = {
  'Asia/Riyadh': 'UmmAlQura', 'Asia/Dubai': 'Dubai', 'Asia/Kuwait': 'Kuwait', 'Asia/Qatar': 'Qatar',
  'Africa/Cairo': 'Egypt', 'Europe/Istanbul': 'Turkey', 'Asia/Istanbul': 'Turkey',
  ...Object.fromEntries(['Dhaka', 'Karachi', 'Kolkata', 'Calcutta', 'Kabul', 'Colombo', 'Kathmandu', 'Katmandu', 'Thimphu'].map(z => [`Asia/${z}`, 'Karachi'])),
  'Africa/Casablanca': 'Morocco', 'Africa/El_Aaiun': 'Morocco', 'Africa/Tunis': 'Tunisia', 'Asia/Amman': 'Jordan',
  // Algeria's own angles are the same as those of the Muslim World League
  'Africa/Algiers': 'MWL',
  ...Object.fromEntries(['Europe/Lisbon', 'Atlantic/Madeira', 'Atlantic/Azores'].map(z => [z, 'Portugal'])),
  ...Object.fromEntries([
    'Europe/Moscow', 'Europe/Kaliningrad', 'Europe/Samara', 'Europe/Volgograd', 'Europe/Saratov', 'Europe/Astrakhan', 'Europe/Ulyanovsk', 'Europe/Kirov',
    'Asia/Yekaterinburg', 'Asia/Omsk', 'Asia/Novosibirsk', 'Asia/Krasnoyarsk', 'Asia/Irkutsk', 'Asia/Yakutsk', 'Asia/Vladivostok'
  ].map(z => [z, 'Russia'])),
  ...Object.fromEntries(['Kuala_Lumpur', 'Kuching', 'Singapore', 'Brunei', 'Jakarta', 'Pontianak', 'Makassar', 'Jayapura'].map(z => [`Asia/${z}`, 'Singapore']))
};

/** Whether 'Auto' knows what this country itself uses. Elsewhere mosques differ, and a general method is taken. */
export const hasOwnMethod = ({ timeZone }: Pick<CityLocation, 'timeZone'>): boolean => (timeZone ?? deviceTimeZone() ?? '') in ZONE_METHODS;

/** The method in use. 'Auto' is the one of the country's own authority, told from the time zone, so it needs no internet. */
export function methodFor(method: CalcMethodId, { timeZone }: Pick<CityLocation, 'timeZone'>): FixedMethodId {
  if (method !== 'Auto') return method;
  const zone = timeZone ?? deviceTimeZone() ?? '';
  return ZONE_METHODS[zone] ?? (/^(America|US|Canada)\//.test(zone) ? 'ISNA' : 'MWL');
}

/**
 * Methods that the adhan library does not have. The angles are those of api.aladhan.com/v1/methods, which collects them
 * from the authorities: the sun's depth at Fajr and at Isha (or minutes from sunset to Isha), and minutes added to Maghrib.
 */
function byAngles(fajr: number, isha: number | { minutes: number }, maghrib = 0) {
  const params = CalculationMethod.Other();
  params.fajrAngle = fajr;
  if (typeof isha === 'number') params.ishaAngle = isha;
  else params.ishaInterval = isha.minutes;
  params.methodAdjustments.maghrib = maghrib;
  return params;
}

function getMethodParams(method: FixedMethodId) {
  switch (method) {
    case 'Karachi':
      return CalculationMethod.Karachi();
    case 'MWL':
      return CalculationMethod.MuslimWorldLeague();
    case 'ISNA':
      return CalculationMethod.NorthAmerica();
    case 'Egypt':
      return CalculationMethod.Egyptian();
    case 'UmmAlQura':
      return CalculationMethod.UmmAlQura();
    case 'Singapore':
      return CalculationMethod.Singapore();
    case 'Turkey':
      return CalculationMethod.Turkey();
    case 'Dubai':
      return CalculationMethod.Dubai();
    case 'Kuwait':
      return CalculationMethod.Kuwait();
    case 'Qatar':
      return CalculationMethod.Qatar();
    case 'Morocco':
      return byAngles(19, 17);
    case 'Tunisia':
      return byAngles(18, 18);
    case 'Jordan':
      return byAngles(18, 18, 5);
    case 'Russia':
      return byAngles(16, 15);
    case 'Portugal':
      return byAngles(18, { minutes: 77 }, 3);
    case 'France':
      return byAngles(12, 12);
  }
}

/** The phone's own time zone, e.g. "Asia/Dhaka". */
export function deviceTimeZone(): string | undefined {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || undefined;
  } catch {
    return undefined;
  }
}

/** Calendar date (year, month 0-11, day) of `date` as seen in `timeZone`. */
export function zonedYmd(date: Date, timeZone?: string): { y: number; m: number; d: number } {
  if (!timeZone) return { y: date.getFullYear(), m: date.getMonth(), d: date.getDate() };
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric'
    }).formatToParts(date);
    const get = (type: string) => Number(parts.find(p => p.type === type)?.value);
    return { y: get('year'), m: get('month') - 1, d: get('day') };
  } catch {
    return { y: date.getFullYear(), m: date.getMonth(), d: date.getDate() };
  }
}

const PRAYER_META: Array<{ id: PrayerItem['id']; name: string; arabic: string }> = [
  { id: 'fajr', name: 'Fajr', arabic: 'الفجر' },
  { id: 'sunrise', name: 'Sunrise', arabic: 'الشروق' },
  { id: 'dhuhr', name: 'Dhuhr', arabic: 'الظهر' },
  { id: 'asr', name: 'Asr', arabic: 'العصر' },
  { id: 'maghrib', name: 'Maghrib', arabic: 'المغرب' },
  { id: 'isha', name: 'Isha', arabic: 'العشاء' }
];

export function formatPrayerTime(d: Date, timeZone?: string): string {
  return formatTime(d, timeZone);
}

const MINUTE = 60_000;
/**
 * The sums are right to within 4 seconds, and 11 for Asr. That much is added, so that a time is never shown before it has
 * really begun. The edges of a district need nothing more: they were measured on the official timetable itself.
 */
const SURE = 4000;
const SURE_ASR = 11_000;
/** A prayer begins with the first full minute after its time has come */
const begins = (d: Date, sure = SURE) => new Date(Math.ceil((d.getTime() + sure) / MINUTE) * MINUTE);
/** What ends (the time to eat, the time for Fajr) ends with the last full minute before */
const ends = (d: Date, sure = SURE) => new Date(Math.floor((d.getTime() - sure) / MINUTE) * MINUTE);

/** The moments of one day as the sun makes them, to the second, at one longitude */
function sunTimes(location: CityLocation, lng: number, chosen: CalcMethodId, madhab: MadhabId, from: Date, dayOffset: number): PrayerTimes {
  const method = methodFor(chosen, location);
  const params = getMethodParams(method);
  params.rounding = Rounding.None;
  params.madhab = madhab === 'Hanafi' ? Madhab.Hanafi : Madhab.Shafi;
  // Far from the equator the summer sky never gets dark enough for the usual angles; Fajr and Isha are then a share of the night
  if (Math.abs(location.lat) > 48) params.highLatitudeRule = HighLatitudeRule.TwilightAngle;
  // Where the sun does not rise or set at all, the nearest place where it does is followed
  params.polarCircleResolution = PolarCircleResolution.AqrabBalad;
  const { y, m, d } = zonedYmd(from, location.timeZone);
  // Umm al-Qura: Isha is 90 minutes after Maghrib, and 120 in Ramadan
  if (method === 'UmmAlQura' && getHijriParts(new Date(Date.UTC(y, m, d + dayOffset, 12)), 0, 'UTC')?.month === 9) {
    params.adjustments.isha = 30;
  }
  // adhan reads only the year/month/day of this Date
  return new PrayerTimes(new Coordinates(location.lat, lng), new Date(y, m, d + dayOffset), params);
}

/**
 * Prayer times for the location's calendar day that is `dayOffset` days after the day
 * containing `from` (both judged in the location's own time zone, not the phone's).
 *
 * The minutes follow the rule of the Islamic Foundation Bangladesh (see data/districts.ts): what begins is
 * rounded up and what ends is rounded down, so nothing is early or late. With GPS that is for the very
 * spot; for a whole district the times are right from its eastern to its western end.
 */
export function prayerTimesForDay(
  location: CityLocation,
  method: CalcMethodId,
  madhab: MadhabId,
  from: Date,
  dayOffset = 0
): Array<Omit<PrayerItem, 'status'>> {
  const at = (lng: number) => sunTimes(location, lng, method, madhab, from, dayOffset);
  const { edges } = location;
  const west = at(edges?.dusk ?? location.lng);
  const sure = edges ? 0 : SURE;
  const times: Record<PrayerItem['id'], Date> = {
    fajr: begins((edges ? at(edges.dawn) : west).fajr, sure),
    sunrise: ends((edges ? at(edges.east) : west).sunrise, sure),
    dhuhr: begins(west.dhuhr),
    asr: begins(west.asr, SURE_ASR),
    maghrib: begins(west.maghrib, sure),
    isha: begins(west.isha, sure)
  };
  return PRAYER_META.map(p => ({
    ...p,
    time: times[p.id],
    formatted: formatPrayerTime(times[p.id], location.timeZone)
  }));
}

/** The last minute to eat before a fast: dawn itself, with the seconds left out */
export function sahriEnds(location: CityLocation, method: CalcMethodId, madhab: MadhabId, from: Date, dayOffset = 0): Date {
  return ends(sunTimes(location, location.edges?.east ?? location.lng, method, madhab, from, dayOffset).fajr, location.edges ? 0 : SURE);
}

/**
 * Start of the last third of the night that ends with Fajr of the given day: the best time for
 * Tahajjud (Sahih al-Bukhari 1145). The night runs from Maghrib to Fajr.
 */
export function tahajjudTime(
  location: CityLocation,
  method: CalcMethodId,
  madhab: MadhabId,
  from: Date,
  dayOffset = 0
): Date {
  const at = (id: PrayerItem['id'], offset: number) =>
    prayerTimesForDay(location, method, madhab, from, offset).find(p => p.id === id)!.time.getTime();
  const fajr = at('fajr', dayOffset);
  return new Date(fajr - (fajr - at('maghrib', dayOffset - 1)) / 3);
}

export function computePrayerSchedule(
  location: CityLocation,
  method: CalcMethodId,
  madhab: MadhabId,
  now: Date = new Date()
): { prayers: PrayerItem[]; nextPrayer: PrayerItem; countdownSeconds: number } {
  const base = prayerTimesForDay(location, method, madhab, now);
  const nextIdx = base.findIndex(p => p.time.getTime() > now.getTime());

  let prayers: PrayerItem[];
  let nextPrayer: PrayerItem;

  if (nextIdx === -1) {
    // Past Isha -> next prayer is tomorrow's Fajr
    const tomorrowFajr = prayerTimesForDay(location, method, madhab, now, 1)[0];
    prayers = base.map(p => ({ ...p, status: 'done' as const }));
    nextPrayer = { ...tomorrowFajr, name: 'Fajr (Tomorrow)', status: 'next' };
  } else {
    prayers = base.map((p, idx) => ({
      ...p,
      status: idx < nextIdx ? 'done' : idx === nextIdx ? 'next' : 'upcoming'
    }));
    nextPrayer = prayers[nextIdx];
  }

  const countdownSeconds = Math.max(0, Math.floor((nextPrayer.time.getTime() - now.getTime()) / 1000));
  return { prayers, nextPrayer, countdownSeconds };
}

export function formatCountdown(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  return `${m}m ${String(s).padStart(2, '0')}s`;
}

/** Qibla bearing in degrees from TRUE north. */
export function getQiblaBearing(location: CityLocation): number {
  const coords = new Coordinates(location.lat, location.lng);
  return Qibla(coords);
}

/**
 * Magnetic declination (degrees, east positive) from the World Magnetic Model.
 * A compass reads magnetic north; add this to get true north.
 */
export function getMagneticDeclination(location: CityLocation, date: Date = new Date()): number {
  try {
    const decl = geomagneticModel(date, { allowOutOfBoundsModel: true }).point([location.lat, location.lng]).decl;
    return Number.isFinite(decl) ? decl : 0;
  } catch {
    return 0;
  }
}

export function getDistanceToMakkahKm(location: CityLocation): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const makkahLat = 21.4225;
  const makkahLng = 39.8262;
  const R = 6371;
  const dLat = toRad(makkahLat - location.lat);
  const dLng = toRad(makkahLng - location.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(location.lat)) *
      Math.cos(toRad(makkahLat)) *
      Math.sin(dLng / 2) ** 2;
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function getBearingLabel(deg: number) {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'] as const;
  const idx = Math.round(((deg % 360) + 360) % 360 / 22.5) % 16;
  return dirs[idx];
}

// ---------------------------------------------------------------------------
// Hijri calendar
// ---------------------------------------------------------------------------

export const HIJRI_MONTHS = [
  'Muharram',
  'Safar',
  'Rabi al-Awwal',
  'Rabi al-Thani',
  'Jumada al-Ula',
  'Jumada al-Thani',
  'Rajab',
  "Sha'ban",
  'Ramadan',
  'Shawwal',
  "Dhu al-Qi'dah",
  'Dhu al-Hijjah'
] as const;

/**
 * Bangladesh follows local moon sighting, which usually puts it one day behind
 * the Saudi Umm al-Qura calendar. null means "automatic".
 */
export function effectiveHijriOffset(setting: number | null, location: CityLocation): number {
  if (setting !== null && Number.isFinite(setting)) return setting;
  const tz = location.timeZone ?? deviceTimeZone();
  return location.country === 'Bangladesh' || tz === 'Asia/Dhaka' ? -1 : 0;
}

const DAY_MS = 24 * 60 * 60 * 1000;

/** Hijri day/month(1-12)/year for `date`, shifted by `offsetDays`. */
export function getHijriParts(
  date: Date,
  offsetDays = 0,
  timeZone?: string
): { day: number; month: number; year: number } | null {
  try {
    const parts = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura-nu-latn', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
      ...(timeZone ? { timeZone } : {})
    }).formatToParts(new Date(date.getTime() + offsetDays * DAY_MS));
    const get = (type: string) => parseInt(parts.find(p => p.type === type)?.value ?? '', 10);
    const out = { day: get('day'), month: get('month'), year: get('year') };
    return Number.isFinite(out.day) && Number.isFinite(out.month) && Number.isFinite(out.year) ? out : null;
  } catch {
    return null;
  }
}

export function formatHijriDate(date: Date = new Date(), offsetDays = 0, timeZone?: string): string {
  const h = getHijriParts(date, offsetDays, timeZone);
  if (!h) return t('Hijri Calendar');
  return t('{day} {month} {year} AH', { day: h.day, month: t(HIJRI_MONTHS[h.month - 1]), year: h.year });
}

export function formatGregorianDate(date: Date = new Date(), timeZone?: string): string {
  return formatDate(date, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone });
}

export interface IslamicEventDef {
  name: string;
  month: number; // 1-12
  day: number;
  /** Observed at night, which begins at Maghrib the evening before */
  night?: boolean;
  note?: string;
}

export interface UpcomingIslamicEvent {
  name: string;
  hijri: string;
  date: Date;
  daysAway: number;
  night?: boolean;
  /** When it begins: the evening before for nights, otherwise the same as date / daysAway */
  starts: Date;
  startsIn: number;
}

/** Next occurrence of each event, worked out from the Hijri calendar (no hard-coded years). */
export function getUpcomingIslamicEvents(
  events: IslamicEventDef[],
  from: Date,
  offsetDays = 0,
  timeZone?: string
): UpcomingIslamicEvent[] {
  const found = new Map<string, UpcomingIslamicEvent>();
  for (let i = 0; i <= 360 && found.size < events.length; i++) {
    const date = new Date(from.getTime() + i * DAY_MS);
    const h = getHijriParts(date, offsetDays, timeZone);
    if (!h) break;
    for (const ev of events) {
      if (!found.has(ev.name) && h.month === ev.month && h.day === ev.day) {
        found.set(ev.name, {
          name: ev.name,
          hijri: `${digits(ev.day)} ${t(HIJRI_MONTHS[ev.month - 1])} ${digits(h.year)}`,
          date,
          daysAway: i,
          night: ev.night,
          starts: ev.night ? new Date(date.getTime() - DAY_MS) : date,
          startsIn: ev.night ? i - 1 : i
        });
      }
    }
  }
  return [...found.values()].sort((a, b) => a.daysAway - b.daysAway);
}

/** The calendar day of `date` in `timeZone`, as noon UTC: safe for day arithmetic (no DST jumps). */
export function civilDay(date: Date, timeZone?: string): Date {
  const parts = new Intl.DateTimeFormat('en-US', {
    day: 'numeric',
    month: 'numeric',
    year: 'numeric',
    ...(timeZone ? { timeZone } : {})
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value);
  return new Date(Date.UTC(get('year'), get('month') - 1, get('day'), 12));
}

export interface HijriMonthDay {
  date: Date;
  day: number;
  month: number;
  year: number;
}

/** All days of the Hijri month `index` months from the one containing `today` (a civilDay). */
export function getHijriMonth(today: Date, index: number, offsetDays = 0): HijriMonthDay[] {
  const at = (time: number) => getHijriParts(new Date(time), offsetDays, 'UTC');
  const current = at(today.getTime());
  if (!current) return [];
  let start = today.getTime() - (current.day - 1) * DAY_MS;
  for (let i = 0; i < Math.abs(index); i++) {
    if (index > 0) {
      // Months have 29 or 30 days
      start += (at(start + 29 * DAY_MS)?.day === 1 ? 29 : 30) * DAY_MS;
    } else {
      start -= (at(start - DAY_MS)?.day ?? 30) * DAY_MS;
    }
  }
  const days: HijriMonthDay[] = [];
  const month = at(start)?.month;
  for (let time = start; days.length < 30; time += DAY_MS) {
    const h = at(time);
    if (!h || h.month !== month) break;
    days.push({ date: new Date(time), ...h });
  }
  return days;
}
