import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { SALAH_REMINDERS, type SalahReminder } from '../data/salahReminders';
import { APP_VERSION } from './appInfo';
import type { AlertId, AlertSound, AppSettings } from '../types';
import { getLang, isBangla, reference, t, tr, type Lang, type TKey } from './i18n';
import { formatPrayerTime, prayerTimesForDay, tahajjudTime } from './prayerUtils';
import { restrictedWindowsForDay } from './restrictedTimes';

/**
 * Prayer alerts are real scheduled notifications. Each one carries a random verse or hadith about
 * salah and a random picture that suits the time of day.
 * - Android app: system alarms that fire even when Noor is closed (and survive reboots). Our own
 *   plugin (android/.../NoorAlertsPlugin.java) shows them, because LocalNotifications can't show pictures.
 *   LocalNotifications still handles the permissions.
 * - Web/PWA: plain browser notifications that fire only while the page is open.
 *
 * On Android a whole year is set, and set again on the first opening of each day or after a change. So reminders go on
 * when Noor is not opened for a long time; the very last one asks to open it.
 */

export interface NativeAlert {
  id: number;
  /** ms */
  at: number;
  /** ms: the notification removes itself then */
  until?: number;
  channelId: string;
  title: string;
  /** Line under the title */
  text: string;
  /** Line under the title once expanded */
  summary: string;
  /** Written on the picture, with its reference */
  quote: string;
  ref: string;
  /** Drawable name */
  image: string;
}

const NoorAlerts = registerPlugin<{
  replaceAll(options: { alerts: Array<Omit<NativeAlert, 'text' | 'quote' | 'ref'> & { t: number }>; texts: Array<Pick<NativeAlert, 'text' | 'quote' | 'ref'>>; sound: AlertSound; lang: Lang }): Promise<void>;
  show(options: { alert: NativeAlert; sound: AlertSound; lang: Lang }): Promise<void>;
  /** Sets the next alarms again, from the list that is on the phone */
  resume(): Promise<void>;
  openSettings(): Promise<void>;
}>('NoorAlerts');

/** Android ties the sound to a channel; AlertChannels.java makes these. */
function channelFor(id: AlertId, sound: AlertSound): string {
  if (sound !== 'noor') return `alerts-${sound}`;
  if (id === 'tahajjud') return 'tahajjud-noor';
  return id === 'sunrise' || id === 'zawal' || id === 'sunset' ? 'forbidden-noor' : 'prayer-noor';
}

// ids 1000-1999 belong to the alerts of browsers and of older versions, those from 10000 on to the ones of a year
const ID_MIN = 1000;
const ID_MAX = 1999;
const YEAR_ID_MIN = 10_000;
const DAYS_AHEAD = 365;
/** Browsers forget them when the page is closed */
const DAYS_AHEAD_WEB = 7;
/** What was set last, to do it only when something is new */
const DONE_KEY = 'noor_alerts_set_v1';
const TEST_ID = 2001;

export type AlertPermission = 'granted' | 'denied' | 'prompt' | 'unsupported';

export interface AlertStatus {
  permission: AlertPermission;
  /** Android: whether alarms fire on the exact minute (needs "Alarms & reminders" access). */
  exact: boolean;
  scheduled: number;
  native: boolean;
}

const isNative = () => Capacitor.isNativePlatform();

function toAlertPermission(state: string | undefined): AlertPermission {
  if (state === 'granted') return 'granted';
  if (state === 'denied') return 'denied';
  return 'prompt';
}

export async function checkAlertPermission(): Promise<AlertPermission> {
  try {
    const res = await LocalNotifications.checkPermissions();
    return toAlertPermission(res.display);
  } catch {
    return 'unsupported';
  }
}

export async function requestAlertPermission(): Promise<AlertPermission> {
  try {
    const res = await LocalNotifications.requestPermissions();
    return toAlertPermission(res.display);
  } catch {
    return 'unsupported';
  }
}

/** Opens the phone's notification settings for Noor: once refused, only they can turn notifications on. */
export async function openAlertSettings(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    await NoorAlerts.openSettings();
    return true;
  } catch {
    return false;
  }
}

async function hasExactAlarms(): Promise<boolean> {
  if (!isNative()) return true; // not applicable on web
  try {
    const res = await LocalNotifications.checkExactNotificationSetting();
    return res.exact_alarm === 'granted';
  } catch {
    // Older Android versions (< 12) always allow exact alarms
    return true;
  }
}

/** Opens Android's "Alarms & reminders" screen so the user can allow on-time alerts. */
export async function openExactAlarmSettings(): Promise<boolean> {
  if (!isNative()) return true;
  try {
    const res = await LocalNotifications.changeExactNotificationSetting();
    return res.exact_alarm === 'granted';
  } catch {
    return false;
  }
}

/** Browser alerts, and on Android the ones that older versions set through LocalNotifications. */
async function cancelOurAlerts() {
  const pending = await LocalNotifications.getPending();
  const ours = pending.notifications.filter(n => n.id >= ID_MIN && n.id <= ID_MAX);
  if (ours.length > 0) {
    await LocalNotifications.cancel({ notifications: ours.map(n => ({ id: n.id })) });
  }
}

export type AlertSettings = Pick<AppSettings, 'location' | 'calcMethod' | 'madhab' | 'prayerAlerts' | 'alertSound' | 'translationLang'>;

interface AlertTime {
  id: AlertId;
  at: Date;
  title: string;
  /** What to know about this time */
  info: string;
  /** Forbidden times only: when it is over */
  until?: Date;
}

/** The day's reminders. The order fixes each notification id, so only add new ones at the end. */
function alertsForDay({ location, calcMethod, madhab }: AlertSettings, now: Date, day: number): AlertTime[] {
  const time = (d: Date) => formatPrayerTime(d, location.timeZone);
  const windows = restrictedWindowsForDay(location, calcMethod, madhab, now, day);
  const prayers = prayerTimesForDay(location, calcMethod, madhab, now, day);
  const fajrNext = prayerTimesForDay(location, calcMethod, madhab, now, day + 1)[0].time;
  const forbidden = (id: 'sunrise' | 'zawal' | 'sunset', name: TKey, info: (end: string) => string): AlertTime => {
    const w = windows.find(x => x.id === id)!;
    return { id, at: w.start, until: w.end, title: `${t('No salah until {time}', { time: time(w.end) })} • ${t(name)}`, info: info(time(w.end)) };
  };
  const tahajjud = tahajjudTime(location, calcMethod, madhab, now, day);
  return [
    ...prayers.map((p, i) =>
      p.id === 'sunrise'
        ? forbidden('sunrise', 'Sunrise', () => t('The time for Fajr has ended.'))
        : {
            id: p.id,
            at: p.time,
            title: `${tr(p.name)} • ${p.formatted}`,
            info: t('Time for {name} until {time}', { name: tr(p.name), time: time(prayers[i + 1]?.time ?? fajrNext) })
          }
    ),
    forbidden('zawal', 'Zawal', end => t('Dhuhr begins at {time}.', { time: end })),
    forbidden('sunset', 'Sunset', end =>
      madhab === 'Hanafi' ? t("Today's Asr is still valid if you missed it.") : t('Maghrib begins at {time}.', { time: end })
    ),
    {
      id: 'tahajjud',
      at: tahajjud,
      title: `${t('Tahajjud')} • ${time(tahajjud)}`,
      info: t('Last third of the night, until {time}', { time: time(prayers[0].time) })
    }
  ];
}

function shuffled<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Deals the list out in random order, and shuffles again only when every item has been used. */
function dealer<T>(list: T[]): () => T {
  let deck: T[] = [];
  return () => {
    if (deck.length === 0) deck = shuffled(list);
    return deck.pop()!;
  };
}

/** Picks a verse or hadith for an alert: half of the time one about that very prayer, if there is any. */
function reminderPicker(): (key: string) => SalahReminder {
  const general = dealer(SALAH_REMINDERS.filter(r => !r.when));
  const special = new Map<string, () => SalahReminder>();
  let last: SalahReminder | undefined;
  return key => {
    if (!special.has(key)) {
      const fitting = SALAH_REMINDERS.filter(r => r.when?.some(w => w === key));
      special.set(key, fitting.length > 0 ? dealer(fitting) : general);
    }
    // Tahajjud is voluntary and Jumu'ah has its own verse: those always get their own texts
    const always = key === 'tahajjud' || key === 'friday';
    const next = () => (always || Math.random() < 0.5 ? special.get(key)!() : general());
    let reminder = next();
    if (reminder === last) reminder = next();
    last = reminder;
    return reminder;
  };
}

const IMAGES_PER_TIME = 3;

function toNativeAlert(a: AlertTime, id: number, reminder: SalahReminder, { translationLang: lang, alertSound }: AlertSettings): NativeAlert {
  const quote = lang === 'en' ? reminder.en : reminder.bn;
  // With both languages on, the picture is in Bangla, and the line above it in the language of the app
  const text = lang === 'both' && !isBangla() ? reminder.en : quote;
  return {
    id,
    at: a.at.getTime(),
    until: a.until?.getTime(),
    channelId: channelFor(a.id, alertSound),
    title: a.title,
    text,
    summary: a.info,
    quote,
    ref: reference(reminder.ref),
    image: `alert_${a.id}_${1 + Math.floor(Math.random() * IMAGES_PER_TIME)}`
  };
}

async function buildAlerts(settings: AlertSettings, now: Date, days: number, firstId: number): Promise<NativeAlert[]> {
  const out: NativeAlert[] = [];
  const pick = reminderPicker();
  for (let day = 0; day < days; day++) {
    // A year is much to work out: the page must stay quick meanwhile
    if (day % 10 === 9) await new Promise(resolve => window.setTimeout(resolve));
    // In order of time, so that no two alerts in a row get the same text
    const today = alertsForDay(settings, now, day)
      .map((a, idx) => ({ a, id: firstId + day * 10 + idx }))
      .sort((x, y) => x.a.at.getTime() - y.a.at.getTime());
    for (const { a, id } of today) {
      if (!settings.prayerAlerts[a.id]) continue;
      if (a.at.getTime() <= now.getTime() + 30_000) continue;
      const friday =
        a.id === 'dhuhr' &&
        a.at.toLocaleDateString('en-US', { weekday: 'short', timeZone: settings.location.timeZone }) === 'Fri';
      out.push(toNativeAlert(a, id, pick(friday ? 'friday' : a.id), settings));
    }
  }
  return out;
}

/** Verses and hadiths come back many times in a year, so each is sent once */
function packed(alerts: NativeAlert[]) {
  const texts: Array<Pick<NativeAlert, 'text' | 'quote' | 'ref'>> = [];
  const known = new Map<string, number>();
  return {
    alerts: alerts.map(({ text, quote, ref, ...rest }) => {
      const key = `${ref}\n${quote}\n${text}`;
      if (!known.has(key)) known.set(key, texts.push({ text, quote, ref }) - 1);
      return { ...rest, t: known.get(key)! };
    }),
    texts
  };
}

/** Browser version of an alert: text only. */
function toWebNotification(a: NativeAlert) {
  return { id: a.id, title: a.title, body: `${a.text}\n${a.ref}`, schedule: { at: new Date(a.at) } };
}

let queue: Promise<unknown> = Promise.resolve();

/**
 * Replaces all scheduled prayer alerts with ones that match the current settings.
 * Never shows a permission prompt itself: call requestAlertPermission() from a tap first.
 */
export function syncPrayerAlerts(settings: AlertSettings): Promise<AlertStatus> {
  const run = async (): Promise<AlertStatus> => {
    const native = isNative();
    const permission = await checkAlertPermission();
    if (permission === 'unsupported') return { permission, exact: false, scheduled: 0, native };
    const isExact = native && permission === 'granted' && (await hasExactAlarms());
    const key = JSON.stringify([settings, getLang(), isExact, new Date().toDateString(), APP_VERSION]);
    if (native && permission === 'granted' && localStorage.getItem(DONE_KEY) === key) {
      // Android forgets the alarms when Noor is stopped by force
      await NoorAlerts.resume().catch(() => undefined);
      return { permission, exact: isExact, scheduled: 1, native };
    }
    try {
      await cancelOurAlerts();
    } catch {
      // nothing scheduled yet
    }
    if (permission !== 'granted') return { permission, exact: false, scheduled: 0, native };

    const exact = await hasExactAlarms();
    const alerts = await buildAlerts(settings, new Date(), native ? DAYS_AHEAD : DAYS_AHEAD_WEB, native ? YEAR_ID_MIN : ID_MIN);
    if (native) {
      const last = alerts.at(-1);
      if (last) last.summary = t('This is the last reminder. Open Noor once, and they go on.');
      await NoorAlerts.replaceAll({ ...packed(alerts), sound: settings.alertSound, lang: getLang() });
      try { localStorage.setItem(DONE_KEY, key); } catch { /* it is only done once more */ }
    } else if (alerts.length > 0) {
      await LocalNotifications.schedule({ notifications: alerts.map(toWebNotification) });
    }
    return { permission, exact, scheduled: alerts.length, native };
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

/**
 * Schedules one sample alert a few seconds from now through exactly the same path as the real
 * ones, so the user can check the look, sound and vibration on their own phone.
 * Lock the phone after tapping to see it arrive like a real prayer alert.
 */
export async function sendTestAlert(settings: AlertSettings, seconds = 5): Promise<AlertPermission> {
  const permission = await checkAlertPermission();
  if (permission !== 'granted') return permission;
  await showAlert(sampleAlert(settings), settings.alertSound, seconds);
  return permission;
}

/** An alert as it will really look: for the given time, or else for the next prayer. */
export function sampleAlert(settings: AlertSettings, id?: AlertId): NativeAlert {
  const now = new Date();
  const coming = [0, 1]
    .flatMap(day => alertsForDay(settings, now, day))
    .filter(a => a.at > now && (id ? a.id === id : !a.until && a.id !== 'tahajjud'))
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];
  return toNativeAlert({ ...coming, until: undefined }, TEST_ID, reminderPicker()(coming.id), settings);
}

/** Shows one alert after a few seconds, without touching the scheduled ones. */
export async function showAlert(sample: NativeAlert, sound: AlertSound, seconds: number): Promise<void> {
  const alert = { ...sample, at: Date.now() + seconds * 1000, title: `${t('Test')} • ${sample.title}` };
  if (isNative()) {
    await NoorAlerts.show({ alert, sound, lang: getLang() });
  } else {
    await LocalNotifications.schedule({ notifications: [toWebNotification(alert)] });
  }
}
