import type { AppSettings, CityLocation, GpsPosition } from '../types';
import { ask, type Question } from './ask';
import { hasPhoneSettings, metresBetween, openPhoneSettings, type GpsProblem } from './gps';
import { formatDistance } from './mosqueApi';
import { t } from './i18n';
import { deviceTimeZone } from './prayerUtils';

/** Placeholder until the user allows GPS or picks a city. Its coordinates must never be shown as prayer times. */
export function unsetLocation(fallback: CityLocation): CityLocation {
  return { ...fallback, name: 'Not set', country: '', timeZone: deviceTimeZone() ?? fallback.timeZone };
}

/** Whether we know where the user is: a GPS fix (now or earlier) or a city they picked. */
export function hasLocation({ location, locationMode }: Pick<AppSettings, 'location' | 'locationMode'>): boolean {
  return locationMode === 'manual' || location.country === 'GPS';
}

/** A position that could be this far off is of no use, not even for prayer times (10 km = up to half a minute) */
const TOO_ROUGH = 10_000;

export const isUsable = (fix: GpsPosition): boolean => fix.accuracy <= TOO_ROUGH;

/** Whether the new position should take the place of the known one */
export function shouldFollow(known: CityLocation | null, fix: GpsPosition): boolean {
  if (!isUsable(fix)) return false;
  // Older versions did not keep how exact it was
  if (!known || known.country !== 'GPS' || !known.accuracy) return true;
  // The person may still be at the known place, and that one was more exact
  return fix.accuracy < known.accuracy || metresBetween(known, fix) > fix.accuracy;
}

/** Why Noor needs the location, in a popup. 'yes' = use it, 'other' = choose the area by hand. */
export const askForLocation = (why: string) =>
  ask({
    icon: 'location',
    title: t('Where are you?'),
    text: why,
    points: [t('Your phone will ask you too. Choose “Precise” and “While using the app”.'), t('Noor keeps it on your phone. Only the map service is asked for the area name and the mosques.')],
    yes: t('Use my location'),
    other: t('Choose my area'),
    no: t('Not now')
  });

/** Says in a popup why the location was not found, with the button that solves it. 'yes' = try again, 'other' = choose by hand. */
export async function explainProblem(problem: GpsProblem, accuracy: number | undefined): Promise<'yes' | 'other' | 'settings' | 'no'> {
  const common = { icon: 'location', other: t('Choose my area'), no: t('Not now') } as const;
  const inPhone = hasPhoneSettings();
  const questions: Record<GpsProblem, { q: Question; page?: 'app' | 'location' }> = {
    blocked: {
      q: {
        ...common,
        title: t('Location is not allowed'),
        text: inPhone
          ? t('Open the settings of Noor, tap Permissions, then Location, and choose “Allow only while using the app”.')
          : t('Your browser blocks the location for this page. Allow it with the icon beside the address, then try again.'),
        yes: inPhone ? t('Open settings') : t('Try again')
      },
      page: 'app'
    },
    approximate: {
      q: {
        ...common,
        title: t('Only an approximate location'),
        text: t('Your phone gives Noor a place that can be some kilometres wrong. In Permissions, then Location, switch on “Use precise location”.'),
        yes: t('Open settings')
      },
      page: 'app'
    },
    off: {
      q: { ...common, title: t('Location is switched off'), text: t('Switch on location on your phone, then come back to Noor.'), yes: t('Switch it on') },
      page: 'location'
    },
    rough: {
      q: {
        ...common,
        title: t('Your place is not exact yet'),
        text: t('Your phone only knows it to within about {distance}. Go near a window or outside, and try again.', { distance: formatDistance((accuracy ?? 1000) / 1000) }),
        yes: t('Try again')
      }
    },
    none: {
      q: { ...common, title: t('Your location was not found'), text: t('Go near a window or outside, and try again. You can also choose your area by hand.'), yes: t('Try again') }
    },
    unsupported: {
      q: { ...common, title: t('Your location was not found'), text: t('This device cannot tell its location. Choose your area by hand.'), yes: t('Choose my area'), other: undefined }
    }
  };
  const { q, page } = questions[problem];
  const said = await ask(q);
  if (said !== 'yes') return said;
  if (problem === 'unsupported') return 'other';
  if (page && inPhone) {
    await openPhoneSettings(page).catch(() => undefined);
    return 'settings';
  }
  return 'yes';
}
