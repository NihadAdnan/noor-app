import type { AppSettings, CityLocation } from '../types';
import { deviceTimeZone } from './prayerUtils';

/** Placeholder until the user allows GPS or picks a city. Its coordinates must never be shown as prayer times. */
export function unsetLocation(fallback: CityLocation): CityLocation {
  return { ...fallback, name: 'Not set', country: '', timeZone: deviceTimeZone() ?? fallback.timeZone };
}

/** Whether we know where the user is: a GPS fix (now or earlier) or a city they picked. */
export function hasLocation({ location, locationMode }: Pick<AppSettings, 'location' | 'locationMode'>): boolean {
  return locationMode === 'manual' || location.country === 'GPS';
}
