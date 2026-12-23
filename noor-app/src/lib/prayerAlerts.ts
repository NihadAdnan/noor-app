import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';
import type { AppSettings } from '../types';
import { prayerTimesForDay } from './prayerUtils';

/**
 * Prayer alerts are real scheduled notifications:
 * - Android app: system alarms that fire even when Noor is closed (and survive reboots).
 * - Web/PWA: browser notifications that fire only while the page is open.
 *
 * We schedule the next DAYS_AHEAD days and re-sync whenever the app is opened,
 * so the window keeps rolling forward.
 */

const CHANNEL_ID = 'prayer-times';
const ID_MIN = 1000; // ids 1000-1999 belong to prayer alerts
const ID_MAX = 1999;
// 30 days x 6 times stays far below Android's 500-alarm limit, and keeps alerts coming
// even if the app is not opened for weeks.
export const DAYS_AHEAD = 30;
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

let channelReady = false;
async function ensureChannel() {
  if (channelReady || Capacitor.getPlatform() !== 'android') return;
  await LocalNotifications.createChannel({
    id: CHANNEL_ID,
    name: 'Prayer times',
    description: 'A reminder when each prayer time begins',
    importance: 5,
    visibility: 1,
    vibration: true,
    lights: true
  });
  channelReady = true;
}

async function cancelOurAlerts() {
  const pending = await LocalNotifications.getPending();
  const ours = pending.notifications.filter(n => n.id >= ID_MIN && n.id <= ID_MAX);
  if (ours.length > 0) {
    await LocalNotifications.cancel({ notifications: ours.map(n => ({ id: n.id })) });
  }
}

type AlertSettings = Pick<AppSettings, 'location' | 'calcMethod' | 'madhab' | 'prayerAlerts'>;

function buildAlerts(settings: AlertSettings, exact: boolean, now: Date): LocalNotificationSchema[] {
  const out: LocalNotificationSchema[] = [];
  const place = settings.location.name;
  for (let day = 0; day < DAYS_AHEAD; day++) {
    const prayers = prayerTimesForDay(settings.location, settings.calcMethod, settings.madhab, now, day);
    prayers.forEach((p, idx) => {
      if (!settings.prayerAlerts[p.id]) return;
      if (p.time.getTime() <= now.getTime() + 30_000) return;
      const isSunrise = p.id === 'sunrise';
      out.push({
        id: ID_MIN + day * 10 + idx,
        title: isSunrise ? `Sunrise • ${p.formatted}` : `${p.name} • ${p.formatted}`,
        body: isSunrise
          ? `The time for Fajr has ended (${place}).`
          : `It's time for ${p.name} prayer (${place}).`,
        schedule: { at: p.time, allowWhileIdle: true },
        channelId: CHANNEL_ID,
        isExactNotification: exact,
        extra: { prayerId: p.id }
      });
    });
  }
  return out;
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
    try {
      await cancelOurAlerts();
    } catch {
      // nothing scheduled yet
    }
    if (permission !== 'granted') return { permission, exact: false, scheduled: 0, native };

    const exact = await hasExactAlarms();
    const notifications = buildAlerts(settings, exact, new Date());
    if (notifications.length > 0) {
      await ensureChannel();
      await LocalNotifications.schedule({ notifications });
    }
    return { permission, exact, scheduled: notifications.length, native };
  };
  const next = queue.then(run, run);
  queue = next.catch(() => undefined);
  return next;
}

/**
 * Schedules one sample alert a few seconds from now through exactly the same path as the real
 * ones (channel, exact-alarm flag), so the user can check sound/vibration on their own phone.
 * Lock the phone after tapping to see it arrive like a real prayer alert.
 */
export async function sendTestAlert(seconds = 5): Promise<AlertPermission> {
  const permission = await checkAlertPermission();
  if (permission !== 'granted') return permission;
  const exact = await hasExactAlarms();
  await ensureChannel();
  await LocalNotifications.schedule({
    notifications: [
      {
        id: TEST_ID,
        title: 'Test alert • Noor',
        body: 'Prayer alerts are working. You will get one like this at each prayer time you switched on.',
        schedule: { at: new Date(Date.now() + seconds * 1000), allowWhileIdle: true },
        channelId: CHANNEL_ID,
        isExactNotification: exact
      }
    ]
  });
  return permission;
}
