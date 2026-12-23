import { CalculationMethod, Coordinates, Madhab, PrayerTimes, Qibla } from 'adhan';
import type { CalcMethodId, CityLocation, MadhabId, PrayerItem } from '../types';

function getMethodParams(method: CalcMethodId) {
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
  }
}

export function computePrayerSchedule(
  location: CityLocation,
  method: CalcMethodId,
  madhab: MadhabId,
  now: Date = new Date()
): { prayers: PrayerItem[]; nextPrayer: PrayerItem; countdownSeconds: number } {
  const coords = new Coordinates(location.lat, location.lng);
  const params = getMethodParams(method);
  params.madhab = madhab === 'Hanafi' ? Madhab.Hanafi : Madhab.Shafi;

  const pt = new PrayerTimes(coords, now, params);

  const fmt = (d: Date) =>
    d.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      ...(location.timeZone ? { timeZone: location.timeZone } : {})
    });

  const base: Omit<PrayerItem, 'status'>[] = [
    { id: 'fajr', name: 'Fajr', arabic: 'الفجر', time: pt.fajr, formatted: fmt(pt.fajr) },
    { id: 'sunrise', name: 'Sunrise', arabic: 'الشروق', time: pt.sunrise, formatted: fmt(pt.sunrise) },
    { id: 'dhuhr', name: 'Dhuhr', arabic: 'الظهر', time: pt.dhuhr, formatted: fmt(pt.dhuhr) },
    { id: 'asr', name: 'Asr', arabic: 'العصر', time: pt.asr, formatted: fmt(pt.asr) },
    { id: 'maghrib', name: 'Maghrib', arabic: 'المغرب', time: pt.maghrib, formatted: fmt(pt.maghrib) },
    { id: 'isha', name: 'Isha', arabic: 'العشاء', time: pt.isha, formatted: fmt(pt.isha) }
  ];

  const nextIdx = base.findIndex(p => p.time.getTime() > now.getTime());

  let prayers: PrayerItem[];
  let nextPrayer: PrayerItem;
  let countdownSeconds: number;

  if (nextIdx === -1) {
    // Past Isha -> next prayer is tomorrow's Fajr
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const tomorrowPt = new PrayerTimes(coords, tomorrow, params);
    prayers = base.map(p => ({ ...p, status: 'done' as const }));
    nextPrayer = {
      id: 'fajr',
      name: 'Fajr (Tomorrow)',
      arabic: 'الفجر',
      time: tomorrowPt.fajr,
      formatted: fmt(tomorrowPt.fajr),
      status: 'next'
    };
    countdownSeconds = Math.max(0, Math.floor((tomorrowPt.fajr.getTime() - now.getTime()) / 1000));
  } else {
    prayers = base.map((p, idx) => ({
      ...p,
      status: idx < nextIdx ? 'done' : idx === nextIdx ? 'next' : 'upcoming'
    }));
    nextPrayer = prayers[nextIdx];
    countdownSeconds = Math.max(0, Math.floor((nextPrayer.time.getTime() - now.getTime()) / 1000));
  }

  return { prayers, nextPrayer, countdownSeconds };
}

export function formatCountdown(secs: number): string {
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

export function getQiblaBearing(location: CityLocation): number {
  const coords = new Coordinates(location.lat, location.lng);
  return Qibla(coords);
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

export function getBearingLabel(deg: number): string {
  const dirs = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
  const idx = Math.round(((deg % 360) + 360) % 360 / 22.5) % 16;
  return dirs[idx];
}

export function formatHijriDate(date: Date = new Date()): string {
  try {
    return new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    }).format(date);
  } catch {
    return 'Hijri Calendar';
  }
}

export function formatGregorianDate(date: Date = new Date()): string {
  return date.toLocaleDateString('en-US', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}
