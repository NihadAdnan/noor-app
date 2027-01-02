import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Grid2x2,
  Home,
  Library,
  ListChecks,
  Loader2,
  Moon,
  Pause,
  Play,
  ShoppingBag,
  Sparkles,
  Sun,
  X
} from 'lucide-react';
import { App as CapApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { AskHost } from './components/AskDialog';
import { DhikrScreen } from './components/DhikrScreen';
import { FastScroll } from './components/FastScroll';
import { HadithScreen } from './components/HadithScreen';
import { MoreScreen } from './components/MoreScreen';
import { MosquesScreen } from './components/MosquesScreen';
import { QiblaScreen } from './components/QiblaScreen';
import { HifzScreen } from './components/hifz/HifzScreen';
import { QuranScreen } from './components/QuranScreen';
import { LocationDialog } from './components/LocationDialog';
import { LocationSetup } from './components/LocationSetup';
import { QiblaIntro } from './components/QiblaIntro';
import { ShopScreen } from './components/Shop';
import type { SavedAyah } from './components/QuranScreen';
import type { Recitation } from './components/SurahReader';
import { TodayScreen } from './components/TodayScreen';
import { TrackerScreen } from './components/TrackerScreen';
import { PRESET_CITIES } from './data/islamicData';
import { finishBrowserLogin, isLoginReturn, useAccount } from './lib/account';
import { feedback, setFeedback, watchTaps } from './lib/feedback';
import type { HadithView, SavedHadith } from './lib/hadithApi';
import { digits, surahName, t, tr, useLang } from './lib/i18n';
import { ask } from './lib/ask';
import { EXACT, hasPhoneSettings, locate, metresBetween, type GpsProblem } from './lib/gps';
import { askForLocation, explainProblem, hasLocation, isUsable, shouldFollow, unsetLocation } from './lib/location';
import { reverseGeocodeArea } from './lib/mosqueApi';
import {
  checkAlertPermission,
  openAlertSettings,
  openExactAlarmSettings,
  requestAlertPermission,
  syncPrayerAlerts,
  type AlertPermission,
  type AlertStatus
} from './lib/prayerAlerts';
import { computePrayerSchedule, deviceTimeZone } from './lib/prayerUtils';
import { ayahSource, onPlaybackCommand, showPlayback, type PlaybackCommand } from './lib/playback';
import { clearOldQuranCache, firstAyah, getAyahAudioUrl, getReciter, surahMeta } from './lib/quranApi';
import { isSalahAhead, trackerDay, useTracker, type SalahId } from './lib/tracker';
import { usePlace } from './lib/usePlace';
import { useTasbih } from './lib/useTasbih';
import { syncWidgetSchedule } from './lib/widgets';
import { SETTINGS_KEY, type AlertId, type AppSettings, type CityLocation, type GpsPosition, type TabId } from './types';
import { PageTitle } from './components/ui';

const BOOKMARKS_KEY = 'noor_bookmarks_v1';
const SAVED_AYAHS_KEY = 'noor_saved_ayahs_v1';
const LAST_READ_KEY = 'noor_last_read_v1';
const HADITH_SAVED_KEY = 'noor_hadith_saved_v1';
const HADITH_LAST_KEY = 'noor_hadith_last_v1';
/** Set once each question was asked by itself; after that only a tap asks again */
const WHERE_KEY = 'noor_where_asked_v1';
const REMINDERS_KEY = 'noor_alert_prompt_closed_v1';
const LATE_KEY = 'noor_late_prompt_closed_v1';
/** Set once the phone has given us its position: from then on we may ask for it without explaining why */
const GPS_OK_KEY = 'noor_gps_ok_v1';
/** When the phone's position was last found */
const GPS_AT_KEY = 'noor_gps_at_v1';

const DEFAULT_SETTINGS: AppSettings = {
  look: 2,
  theme: 'dark',
  location: unsetLocation(PRESET_CITIES[0]),
  locationMode: 'gps',
  hijriOffset: null,
  times: 2,
  calcMethod: 'Auto',
  madhab: 'Hanafi',
  translationLang: 'both',
  reciter: 'alafasy',
  arabicFontSize: 28,
  showTransliteration: true,
  currency: 'BDT',
  prayerAlerts: {
    fajr: true,
    sunrise: true,
    dhuhr: true,
    asr: true,
    maghrib: true,
    isha: true,
    zawal: true,
    sunset: true,
    tahajjud: false
  },
  alertSound: 'noor',
  sounds: true,
  vibration: true
};

interface LastRead {
  surahNumber: number;
  name: string;
  ayah?: number;
}

function loadJson<T>(key: string, fallback: T): T {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
    // Damaged data must never keep the app from opening
    if (saved === null || typeof saved !== 'object' || Array.isArray(saved) !== Array.isArray(fallback)) return fallback;
    return saved as T;
  } catch {
    return fallback;
  }
}

export default function App() {
  // On the web a login comes back as a page load; it belongs to the tracker
  const [finishingLogin, setFinishingLogin] = useState(() => isLoginReturn(window.location.href));
  const { place, atHome, from, open, replace, keep, openTab, back } = usePlace(finishingLogin ? 'tracker' : 'today');
  const { tab, overlay } = place;

  const [settings, setSettings] = useState<AppSettings>(() => {
    const stored = loadJson<Partial<AppSettings>>(SETTINGS_KEY, {});
    // A setting of another kind than expected counts as not set
    const saved = Object.fromEntries(
      Object.entries(stored).filter(([key, value]) => {
        const usual = DEFAULT_SETTINGS[key as keyof AppSettings];
        return value !== null && (usual === null || usual === undefined || typeof value === typeof usual);
      })
    ) as Partial<AppSettings>;
    if (saved.location && !(Number.isFinite(saved.location.lat) && Number.isFinite(saved.location.lng))) delete saved.location;
    const merged: AppSettings = { ...DEFAULT_SETTINGS, ...saved };
    if (saved.look !== 2) {
      // The new design is dark first: everyone sees it so once, and can go back to light
      merged.look = 2;
      merged.theme = 'dark';
    }
    if (saved.prayerAlerts && saved.prayerAlerts.zawal === undefined) {
      // Older versions had no forbidden-time alerts: switch them on once, unless all alerts were off
      const on = Object.values(saved.prayerAlerts).some(Boolean);
      merged.prayerAlerts = { ...saved.prayerAlerts, sunrise: on, zawal: on, sunset: on, tahajjud: false };
    }
    if (saved.times !== 2) {
      // Karachi was the only choice of older versions for everyone; now the method follows the country
      merged.times = 2;
      if (merged.calcMethod === 'Karachi') merged.calcMethod = 'Auto';
    }
    if (!saved.locationMode) {
      // Older versions had no mode: a saved preset city means the user picked it by hand
      merged.locationMode = saved.location && saved.location.country !== 'GPS' ? 'manual' : 'gps';
    }
    if (!hasLocation(merged)) {
      // Older versions quietly showed Dhaka's times when GPS was refused
      merged.location = unsetLocation(PRESET_CITIES[0]);
    }
    if (merged.locationMode === 'gps' && !merged.location.timeZone) {
      merged.location = { ...merged.location, timeZone: deviceTimeZone() };
    }
    // A place from the list is taken from it again: its position or time zone may have been corrected since
    const listed = merged.locationMode === 'manual' && !merged.location.isSpot && PRESET_CITIES.find(c => c.name === merged.location.name && c.country === merged.location.country);
    if (listed) merged.location = listed;
    return merged;
  });
  const [bookmarks, setBookmarks] = useState<number[]>(() =>
    loadJson<number[]>(BOOKMARKS_KEY, [])
  );
  const [savedAyahs, setSavedAyahs] = useState<SavedAyah[]>(() => loadJson<SavedAyah[]>(SAVED_AYAHS_KEY, []));
  const [lastRead, setLastRead] = useState<LastRead | null>(() => loadJson<LastRead | null>(LAST_READ_KEY, null));
  const [savedHadiths, setSavedHadiths] = useState<SavedHadith[]>(() => loadJson<SavedHadith[]>(HADITH_SAVED_KEY, []));
  const [lastHadith, setLastHadith] = useState<HadithView | null>(() => loadJson<HadithView | null>(HADITH_LAST_KEY, null));

  const [now, setNow] = useState(() => new Date());
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ready' | 'error'>('idle');
  // The phone's real position (used for nearby mosques even when prayer times use a picked city)
  // It begins with the last exact one of today, so that nothing waits for the phone; the phone then corrects it
  const [gpsPosition, setGpsPosition] = useState<GpsPosition | null>(() => {
    const { lat, lng, country, accuracy } = settings.location;
    const isToday = Date.now() - Number(localStorage.getItem(GPS_AT_KEY) ?? 0) < 12 * 3_600_000;
    return country === 'GPS' && accuracy && accuracy <= EXACT && isToday ? { lat, lng, accuracy } : null;
  });
  /** Set when the prayer times follow the phone, but Noor could not check where it is */
  const [unsure, setUnsure] = useState<GpsProblem | null>(null);
  const [alertStatus, setAlertStatus] = useState<AlertStatus | null>(null);
  const [alertPermission, setAlertPermission] = useState<AlertPermission | null>(null);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  /** Looks up what people call the place where GPS found the phone */
  const nameTheSpot = useCallback(async ({ lat, lng, country, accuracy = 0 }: CityLocation) => {
    if (country !== 'GPS') return;
    const name = await reverseGeocodeArea({ lat, lng, accuracy });
    if (!name) return;
    setSettings(prev =>
      prev.location.country === 'GPS' && prev.location.lat === lat && prev.location.lng === lng && prev.location.name !== name
        ? { ...prev, location: { ...prev.location, name } }
        : prev
    );
  }, []);

  // The area name that GPS found is looked up again when the language changes
  const lang = useLang();
  const namedIn = useRef(lang);
  useEffect(() => {
    if (namedIn.current === lang) return;
    namedIn.current = lang;
    void nameTheSpot(settingsRef.current.location);
  }, [lang, nameTheSpot]);

  // Audio player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const nextAudio = useRef<HTMLAudioElement | null>(null);
  const [audioTrack, setAudioTrack] = useState<{ surahNumber: number; name: string; reciter: string; ayah: number } | null>(null);
  /** The ayah under the finger while the slider moves */
  const [seek, setSeek] = useState<number | null>(null);
  const seekTimer = useRef<number | undefined>(undefined);

  // Surah text is bundled now: free the space older versions used for downloaded surahs
  useEffect(() => {
    clearOldQuranCache();
  }, []);
  const [recitation, setRecitation] = useState<Recitation>('paused');

  // Sync theme attribute
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', settings.theme);
  }, [settings.theme]);

  useEffect(() => {
    setFeedback({ sounds: settings.sounds, vibration: settings.vibration });
  }, [settings.sounds, settings.vibration]);
  useEffect(watchTaps, []);

  // Persist state
  useEffect(() => {
    try { localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)); } catch { /* ignore */ }
  }, [settings]);

  useEffect(() => {
    try { localStorage.setItem(BOOKMARKS_KEY, JSON.stringify(bookmarks)); } catch { /* ignore */ }
  }, [bookmarks]);

  useEffect(() => {
    try { localStorage.setItem(SAVED_AYAHS_KEY, JSON.stringify(savedAyahs)); } catch { /* ignore */ }
  }, [savedAyahs]);

  useEffect(() => {
    try { localStorage.setItem(LAST_READ_KEY, JSON.stringify(lastRead)); } catch { /* ignore */ }
  }, [lastRead]);

  useEffect(() => {
    try { localStorage.setItem(HADITH_SAVED_KEY, JSON.stringify(savedHadiths)); } catch { /* ignore */ }
  }, [savedHadiths]);

  useEffect(() => {
    try { localStorage.setItem(HADITH_LAST_KEY, JSON.stringify(lastHadith)); } catch { /* ignore */ }
  }, [lastHadith]);

  // Prayer status only needs a coarse clock: the countdown component ticks every second by itself
  // and calls refreshNow() when a prayer time arrives.
  const refreshNow = useCallback(() => setNow(new Date()), []);
  useEffect(() => {
    const timer = window.setInterval(refreshNow, 30000);
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshNow();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
  }, [refreshNow]);

  /** Rises when the user picks a place by hand, so that a search still going on cannot replace it */
  const pickedByHand = useRef(0);
  const lastSearch = useRef(0);
  const cameFromSettings = useRef(false);

  /**
   * Finds the phone. The prayer times follow it only in 'gps' mode (or with apply); a place the user picked is left alone.
   * asked: after a tap, so the phone may ask for permission and problems are explained in a popup. Otherwise it stays quiet.
   * Returns whether the prayer times follow the phone now.
   */
  const findMe = useCallback(
    async (asked: boolean, { apply, forTimes }: { apply?: boolean; forTimes?: boolean } = {}): Promise<boolean> => {
      for (;;) {
        const { location: before, locationMode } = settingsRef.current;
        const follow = apply ?? locationMode === 'gps';
        const picked = pickedByHand.current;
        let known = follow && before.country === 'GPS' ? before : null;
        const moveTo = (fix: GpsPosition) => {
          if (!follow || picked !== pickedByHand.current || !shouldFollow(known, fix)) return;
          const isHere = !!known?.accuracy && metresBetween(known, fix) < 150;
          // GPS gives the phone's position, so the phone's time zone is the local one
          const place: CityLocation = { name: isHere ? known!.name : 'Current Location', country: 'GPS', ...fix, timeZone: deviceTimeZone() };
          known = place;
          setSettings(prev => ({ ...prev, locationMode: 'gps', location: place }));
        };

        setGpsStatus('locating');
        let isShown = false;
        const { position, problem } = await locate(asked, fix => {
          if (fix.accuracy > 1000) return;
          // The first good one is shown at once, the best one at the end
          if (!isShown) {
            isShown = true;
            moveTo(fix);
          }
          if (fix.accuracy > EXACT) return;
          // Exact enough for the mosques: nobody has to wait while it becomes more exact still
          setGpsPosition(before => (before && metresBetween(before, fix) < 15 ? before : fix));
          setGpsStatus('ready');
        });
        lastSearch.current = Date.now();
        if (position) {
          moveTo(position);
          try { localStorage.setItem(GPS_OK_KEY, '1'); } catch { /* ignore */ }
        }
        const isChecked = !!position && isUsable(position);
        if (isChecked) try { localStorage.setItem(GPS_AT_KEY, String(Date.now())); } catch { /* ignore */ }
        const isRecent = Date.now() - Number(localStorage.getItem(GPS_AT_KEY) ?? 0) < 2 * 3_600_000;
        // Not found indoors is no news, as long as it was found a short time ago
        setUnsure(isChecked || (isRecent && problem !== 'blocked' && problem !== 'off') ? null : problem ?? 'none');
        const place = known as CityLocation | null;
        if (place) void nameTheSpot(place);
        // Indoors the phone may know the place less exactly than a moment ago, while it is still there
        const here =
          position && position.accuracy <= EXACT
            ? position
            : position && place?.accuracy && place.accuracy <= EXACT
              ? { lat: place.lat, lng: place.lng, accuracy: place.accuracy }
              : null;
        setGpsPosition(before => (before && here && metresBetween(before, here) < 15 && before.accuracy <= here.accuracy * 2 ? before : here));
        setGpsStatus(here ? 'ready' : 'error');
        if (!asked || (here && !problem)) return place !== null;
        // Some hundred metres do not change prayer times
        if (forTimes && place && problem === 'rough') return place !== null;

        const said = await explainProblem(problem ?? 'none', position?.accuracy);
        if (said === 'yes') continue;
        if (said === 'other') setLocationModalOpen(true);
        if (said === 'settings') cameFromSettings.current = true;
        return place !== null;
      }
    },
    [nameTheSpot]
  );

  /** From a tap: the first time Noor says why it needs the location, before the phone asks */
  const askAndFind = useCallback(
    async (why: string, options: { apply?: boolean; forTimes?: boolean } = {}) => {
      if (!localStorage.getItem(GPS_OK_KEY)) {
        const said = await askForLocation(why);
        if (said === 'other') setLocationModalOpen(true);
        if (said !== 'yes') return false;
      }
      return findMe(true, options);
    },
    [findMe]
  );

  // On opening, and on coming back after a while: the person may have travelled
  useEffect(() => {
    const canAskPhone = () => settingsRef.current.location.country === 'GPS' || localStorage.getItem(GPS_OK_KEY) !== null;
    if (canAskPhone()) void findMe(false);
    const onVisible = () => {
      if (document.visibilityState !== 'visible') return;
      const isOld = canAskPhone() && Date.now() - lastSearch.current > 3 * 60_000;
      if (cameFromSettings.current || isOld) {
        cameFromSettings.current = false;
        lastSearch.current = Date.now();
        void findMe(false);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [findMe]);

  // Keep scheduled prayer alerts in step with the settings, and roll the year of alerts
  // forward whenever the app comes back to the foreground.
  const { location, calcMethod, madhab, prayerAlerts, alertSound, translationLang } = settings;
  const located = hasLocation(settings);
  useEffect(() => {
    let cancelled = false;
    const sync = () => {
      void checkAlertPermission().then(permission => {
        if (!cancelled) setAlertPermission(permission);
      });
      // No alerts for a place we only guessed
      if (!located) return;
      syncPrayerAlerts({ location, calcMethod, madhab, prayerAlerts, alertSound, translationLang })
        .then(status => {
          if (!cancelled) setAlertStatus(status);
        })
        .catch(() => undefined);
    };
    const timer = window.setTimeout(sync, 600);
    const onVisible = () => {
      if (document.visibilityState === 'visible') sync();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
    };
    // The texts are written when the alerts are set, so a new language needs new alerts
  }, [located, location, calcMethod, madhab, prayerAlerts, alertSound, translationLang, lang]);

  // The home screen widgets need no notification permission, so they are updated separately
  const { hijriOffset } = settings;
  useEffect(() => {
    const sync = () => {
      if (document.visibilityState !== 'visible' || !located) return;
      syncWidgetSchedule({ location, calcMethod, madhab, hijriOffset }).catch(() => undefined);
    };
    const timer = window.setTimeout(sync, 600);
    document.addEventListener('visibilitychange', sync);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
    };
  }, [located, location, calcMethod, madhab, hijriOffset, lang]);

  const schedule = useMemo(
    () => computePrayerSchedule(settings.location, settings.calcMethod, settings.madhab, now),
    [settings.location, settings.calcMethod, settings.madhab, now]
  );

  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    // Long enough to read it
    toastTimer.current = window.setTimeout(() => setToast(null), Math.max(2600, msg.length * 65));
  };
  useEffect(() => () => window.clearTimeout(toastTimer.current), []);

  const account = useAccount();
  const today = useMemo(() => trackerDay({ location, calcMethod, madhab }, now), [location, calcMethod, madhab, now]);
  const tracker = useTracker(account, today);
  const isAhead = (id: SalahId) => located && isSalahAhead(settings, today, id, now);

  // Every tasbih counts for the day it was made on
  const tasbih = useTasbih(showToast, (at, count) =>
    tracker.change(trackerDay(settings, new Date(at)), 'dhikr', n => n + count)
  );

  const updateSettings = (partial: Partial<AppSettings>) => {
    setSettings(prev => ({ ...prev, ...partial }));
  };

  const handleToggleAlert = async (prayerId: AlertId) => {
    const label = tr(prayerId.charAt(0).toUpperCase() + prayerId.slice(1));
    // Without permission every bell shows as off, so a tap turns that one reminder on
    const allOff = alertPermission !== null && alertPermission !== 'granted';
    const turningOn = allOff || !settings.prayerAlerts[prayerId];
    if (turningOn && (await allowReminders()) !== 'granted') return;
    setSettings(prev => ({
      ...prev,
      prayerAlerts: {
        ...(allOff ? Object.fromEntries(Object.keys(prev.prayerAlerts).map(id => [id, false])) : prev.prayerAlerts),
        [prayerId]: turningOn
      }
    }));
    feedback(turningOn ? 'mark' : 'unmark');
    showToast(turningOn ? t('{label} reminder on', { label }) : t('{label} reminder off', { label }));
  };

  /** Asks in a popup, then the phone's own question or its settings */
  const allowReminders = async (): Promise<AlertPermission> => {
    const before = await checkAlertPermission();
    if (before === 'granted') return before;
    if (before === 'unsupported') {
      showToast(t('Prayer reminders only work in the Noor app for Android phones. This browser cannot show them.'));
      return before;
    }
    const isRefused = before === 'denied';
    const said = await ask({
      icon: 'reminders',
      title: t('Prayer reminders'),
      text: isRefused
        ? t('Notifications are blocked for Noor. Allow them in your phone settings.')
        : t('Noor can tell you when each prayer begins. Your phone will ask you to allow notifications.'),
      points: isRefused ? undefined : [t('Turn any reminder off with its bell on the Today page.')],
      yes: isRefused && hasPhoneSettings() ? t('Open settings') : t('Turn on'),
      no: t('Not now')
    });
    if (said !== 'yes') return before;
    if (isRefused && (await openAlertSettings())) return before;
    const permission = await requestAlertPermission();
    setAlertPermission(permission);
    if (permission !== 'granted') showToast(t('Notifications are blocked for Noor. Allow them in your phone settings.'));
    // A new object, so the alerts are scheduled now
    else setSettings(prev => ({ ...prev, prayerAlerts: { ...prev.prayerAlerts } }));
    return permission;
  };
  const handleAllowAlerts = async () => {
    if ((await allowReminders()) !== 'granted') return;
    feedback('mark');
    showToast(t('Reminders are on. Tap a bell to turn one off.'));
  };

  const handleAllowExact = async () => {
    const said = await ask({
      icon: 'clock',
      title: t('Reminders on the minute'),
      text: t('Your phone can hold reminders back for up to an hour. Allow alarms for Noor, and they come on the minute.'),
      yes: t('Open settings'),
      no: t('Not now')
    });
    if (said !== 'yes') return;
    // Coming back from the phone's settings also sets every reminder again, now to the minute
    const exact = await openExactAlarmSettings();
    setAlertStatus(status => status && { ...status, exact });
    showToast(exact ? t('Alerts will arrive on the exact minute') : t('Alerts may arrive up to an hour late'));
  };

  // Questions Noor asks by itself: each only once, one after the other, and only when its answer matters now
  const questions = useRef({ where: () => {}, reminders: () => {}, late: () => {} });
  useEffect(() => {
    questions.current = {
      where: () => void askAndFind(t('Prayer times are different in every place. Noor uses your location to work out yours, and to find mosques near you.'), { apply: true, forTimes: true }),
      reminders: () => void handleAllowAlerts(),
      late: () => void handleAllowExact()
    };
  });
  const wantsAlerts = Object.values(prayerAlerts).some(Boolean);
  const isLate = !!alertStatus?.native && !alertStatus.exact;
  useEffect(() => {
    // Never in the middle of reading or listening: only on the first page
    if (tab !== 'today' || overlay || audioTrack) return;
    if (finishingLogin || locationModalOpen || gpsStatus === 'locating' || alertPermission === null) return;
    const next = !located
      ? (['where', WHERE_KEY] as const)
      : wantsAlerts && (alertPermission === 'prompt' || alertPermission === 'denied')
        ? (['reminders', REMINDERS_KEY] as const)
        : wantsAlerts && isLate && alertPermission === 'granted'
          ? (['late', LATE_KEY] as const)
          : null;
    if (!next || localStorage.getItem(next[1])) return;
    const timer = window.setTimeout(() => {
      try { localStorage.setItem(next[1], '1'); } catch { /* ignore */ }
      questions.current[next[0]]();
    }, 900);
    return () => window.clearTimeout(timer);
  }, [tab, overlay, audioTrack, finishingLogin, locationModalOpen, gpsStatus, alertPermission, located, wantsAlerts, isLate]);

  const handleToggleBookmark = (surahNumber: number) => {
    feedback(bookmarks.includes(surahNumber) ? 'unmark' : 'mark');
    setBookmarks(prev => {
      const exists = prev.includes(surahNumber);
      showToast(exists ? t('Removed from bookmarks') : t('Saved to bookmarks'));
      return exists ? prev.filter(n => n !== surahNumber) : [...prev, surahNumber];
    });
  };

  const handleToggleAyah = (surah: number, ayah: number) => {
    const isSame = (s: SavedAyah) => s.surah === surah && s.ayah === ayah;
    const exists = savedAyahs.some(isSame);
    feedback(exists ? 'unmark' : 'mark');
    setSavedAyahs(prev => (exists ? prev.filter(s => !isSame(s)) : [{ surah, ayah }, ...prev]));
    showToast(exists ? t('Removed from saved ayahs') : t('Ayah saved'));
  };

  const noteHadithPlace = (view: HadithView) => {
    // A look at one hadith does not move the reader's own place
    if (view.chapter !== undefined && !view.target) setLastHadith({ book: view.book, chapter: view.chapter });
  };
  const openHadith = (view: HadithView) => {
    open({ tab: 'hadith', hadithView: view });
    noteHadithPlace(view);
  };

  const handleToggleSavedHadith = (item: SavedHadith) => {
    const isSame = (s: SavedHadith) => s.book === item.book && s.key === item.key;
    const exists = savedHadiths.some(isSame);
    feedback(exists ? 'unmark' : 'mark');
    setSavedHadiths(prev => (exists ? prev.filter(s => !isSame(s)) : [item, ...prev]));
    showToast(exists ? t('Removed from saved hadiths') : t('Hadith saved'));
  };

  const openLocationModal = () => setLocationModalOpen(true);

  const handleSelectCity = (city: CityLocation) => {
    pickedByHand.current++;
    updateSettings({ location: city, locationMode: 'manual' });
    setLocationModalOpen(false);
    showToast(t('Location set to {name}', { name: tr(city.name) }));
  };

  const handleUseGps = async (why?: string) => {
    // The list of places stays open in case it does not work
    const isFollowing = await askAndFind(why ?? t('Prayer times are different in every place. Noor uses your location to work out yours, and to find mosques near you.'), { apply: true, forTimes: true });
    if (!isFollowing) return;
    setLocationModalOpen(false);
    showToast(t('Prayer times now follow your location'));
  };

  /** Mosques are measured from the phone; without it, from a place the user searched for by name */
  const mosquePlace = useMemo(
    () => gpsPosition ?? (location.isSpot && settings.locationMode === 'manual' ? { lat: location.lat, lng: location.lng, accuracy: 0 } : null),
    [gpsPosition, location, settings.locationMode]
  );
  const findMosquesHere = () => askAndFind(t('Noor measures how far each mosque is from the place where you stand, so it needs your exact location.'));

  const phoneBack = useRef(() => {});
  useEffect(() => {
    phoneBack.current = () => {
      // An open dialog closes first, the same way as with the Escape key
      const dialog = [...document.querySelectorAll('dialog[open]')].at(-1);
      if (dialog) dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
      // Only put aside, not closed: it is there at once when it is opened again
      else if (atHome) void CapApp.minimizeApp();
      else back();
    };
  });
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const sub = CapApp.addListener('backButton', () => phoneBack.current());
    return () => {
      void sub.then(h => h.remove());
    };
  }, []);

  // Opened from a home screen widget (noor://today or noor://tasbih)
  // …or a login that comes back from the browser
  const finishLogin = async (url: string) => {
    openTab('tracker');
    setFinishingLogin(true);
    try {
      await finishBrowserLogin(url);
      feedback('goal');
      showToast(t('Welcome! You are logged in'));
    } catch (err) {
      feedback('error');
      showToast((err as Error).message);
    }
    setFinishingLogin(false);
  };
  const openFromLogin = useRef(finishLogin);
  useEffect(() => {
    openFromLogin.current = finishLogin;
  });
  useEffect(() => {
    const { href, origin, pathname } = window.location;
    if (!isLoginReturn(href)) return;
    // The code works only once, so a reload must not send it again
    window.history.replaceState(window.history.state, '', origin + pathname);
    void openFromLogin.current(href);
  }, []);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const sub = CapApp.addListener('appUrlOpen', ({ url }) => {
      setLocationModalOpen(false);
      if (url === 'noor://tasbih') openTab('dhikr', { dhikrTab: 'tasbih' });
      else if (url === 'noor://today') openTab('today');
      else if (isLoginReturn(url)) void openFromLogin.current(url);
    });
    return () => {
      void sub.then(h => h.remove());
    };
  }, [openTab]);

  // Recitation. What the player reports is what the buttons show, also when the phone pauses it for a call.
  const startAudio = (audio: HTMLAudioElement, following = false) => {
    if (!following) setRecitation('loading');
    // After a problem the file must be asked for again
    if (audio.error) audio.load();
    audio.play().catch((err: unknown) => {
      // Another recitation was started meanwhile
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setRecitation('paused');
      showToast(t('The recitation could not be played. Check your internet connection.'));
    });
  };

  const sourceNo = useRef(0);
  /** Puts an ayah into the player, then goes on. A saved one is read from the phone first. */
  const setSource = (audio: HTMLAudioElement, surahNumber: number, ayah: number, reciter: string, then: () => void) => {
    const mine = ++sourceNo.current;
    const put = (src: string) => {
      // Another ayah was chosen meanwhile
      if (mine !== sourceNo.current) return;
      audio.src = src;
      then();
    };
    const src = ayahSource(surahNumber, ayah, reciter);
    if (typeof src === 'string') put(src);
    else void src.then(put, () => put(getAyahAudioUrl(surahNumber, ayah, reciter)));
  };

  /** Recites from this ayah to the end of the surah */
  const playFrom = (surahNumber: number, name: string, ayah: number, reciter = settings.reciter, following = false) => {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioTrack({ surahNumber, name, reciter, ayah });
    setSource(audio, surahNumber, ayah, reciter, () => startAudio(audio, following));
    if (navigator.onLine && ayah < (surahMeta(surahNumber)?.numberOfAyahs ?? 0)) {
      // The next ayah is fetched now, so there is no pause before it
      const next = new Audio();
      next.preload = 'auto';
      next.src = getAyahAudioUrl(surahNumber, ayah + 1, reciter);
      nextAudio.current = next;
    }
  };

  const handleAyahEnded = () => {
    const audio = audioRef.current;
    if (!audio || !audioTrack) return;
    const { surahNumber, name, reciter, ayah } = audioTrack;
    if (ayah < (surahMeta(surahNumber)?.numberOfAyahs ?? 0)) {
      playFrom(surahNumber, name, ayah + 1, reciter, true);
      return;
    }
    // Ready to start again
    setRecitation('paused');
    const first = firstAyah(surahNumber);
    setAudioTrack({ ...audioTrack, ayah: first });
    setSource(audio, surahNumber, first, reciter, () => {});
  };

  const seekTo = (ayah: number) => {
    setSeek(ayah);
    window.clearTimeout(seekTimer.current);
    // Once the slider rests
    seekTimer.current = window.setTimeout(() => {
      setSeek(null);
      if (audioTrack) playFrom(audioTrack.surahNumber, audioTrack.name, ayah, audioTrack.reciter);
    }, 350);
  };

  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio || !audioTrack) return;
    if (recitation === 'paused') startAudio(audio);
    else audio.pause();
  };

  const closeAudio = () => {
    const audio = audioRef.current;
    sourceNo.current++;
    if (audio) {
      audio.pause();
      audio.src = '';
    }
    window.clearTimeout(seekTimer.current);
    setSeek(null);
    nextAudio.current = null;
    setRecitation('paused');
    setAudioTrack(null);
  };

  // The same recitation on the lock screen
  const playing = recitation !== 'paused';
  useEffect(() => {
    if (!audioTrack) return showPlayback(null);
    const { surahNumber, name, reciter, ayah } = audioTrack;
    const count = surahMeta(surahNumber)?.numberOfAyahs ?? 1;
    showPlayback({
      title: `${t('Surah {name}', { name: surahName({ number: surahNumber, englishName: name }) })} ${digits(Math.max(1, ayah))}/${digits(count)}`,
      reciter: tr(getReciter(reciter).name),
      playing
    });
  }, [audioTrack, playing, lang]);
  const command = useRef<(what: PlaybackCommand) => void>(() => {});
  useEffect(() => {
    command.current = what => {
      if (!audioTrack) return;
      if (what === 'stop') return closeAudio();
      if (what === 'play' || what === 'pause') {
        if ((what === 'play') === (recitation === 'paused')) togglePlayPause();
        return;
      }
      const { surahNumber, name, reciter, ayah } = audioTrack;
      const next = ayah + (what === 'next' ? 1 : -1);
      if (next >= firstAyah(surahNumber) && next <= (surahMeta(surahNumber)?.numberOfAyahs ?? 0)) playFrom(surahNumber, name, next, reciter);
    };
  });
  useEffect(() => onPlaybackCommand(what => command.current(what)), []);

  const audioTotal = audioTrack ? (surahMeta(audioTrack.surahNumber)?.numberOfAyahs ?? 1) : 1;
  const audioAyah = seek ?? Math.max(1, audioTrack?.ayah ?? 1);

  const navItems: Array<{ id: TabId; label: string; icon: typeof Home }> = [
    { id: 'today', label: t('Today'), icon: Home },
    { id: 'quran', label: t('Quran'), icon: BookOpen },
    { id: 'hadith', label: t('Hadith'), icon: Library },
    { id: 'qibla', label: t('Qibla'), icon: Compass },
    { id: 'dhikr', label: t('Duas'), icon: Sparkles },
    { id: 'more', label: t('More'), icon: Grid2x2 }
  ];
  // The bar on phones has room for six; there the tracker opens from Today and More
  const sidebarItems = navItems.toSpliced(1, 0, { id: 'tracker', label: t('Tracker'), icon: ListChecks });
  // The shop opens from More, the mosques from Today
  const shownTab: TabId = overlay === 'shop' ? 'more' : overlay === 'mosques' ? 'today' : tab;
  const bottomTab = shownTab === 'tracker' ? (from && from !== 'tracker' ? from : 'today') : shownTab;
  const toggleTheme = () => updateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' });
  const openPrayerSettings = () => {
    open({ tab: 'more', moreView: 'settings' });
    // After the page has been drawn and moved to its top
    window.setTimeout(() => document.getElementById('prayer-settings')?.scrollIntoView({ block: 'start' }), 60);
  };
  const openHifz = () => {
    // The lessons have their own recitation
    closeAudio();
    open({ tab: 'quran', hifz: { page: 'home' } });
  };
  const openShop = () => {
    if (overlay !== 'shop') open({ overlay: 'shop' });
  };

  return (
    <div className={`app-shell${audioTrack ? ' has-audio' : ''}`}>
      <a className="skip-link" href="#page">{t('Skip to the content')}</a>
      {/* Hidden Audio Element */}
      <audio
        ref={audioRef}
        onPlaying={() => setRecitation('playing')}
        onWaiting={() => setRecitation('loading')}
        onPause={e => {
          // At the end of an ayah the next one follows
          if (!e.currentTarget.ended) setRecitation('paused');
        }}
        onError={() => setRecitation('paused')}
        onEnded={handleAyahEnded}
      />

      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <button type="button" className="brand" onClick={() => openTab('today')}>
          <img className="brand-mark" src="./icon.svg" alt="" />
          <span>
            <span className="brand-title">{t('Noor')}</span>
            <span className="brand-sub">{t('Islamic Companion')}</span>
            <span className="sr-only">{t('Go to the home page')}</span>
          </span>
        </button>

        <nav className="sidebar-nav" aria-label={t('Main navigation')}>
          {sidebarItems.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`sidebar-link ${shownTab === item.id ? 'active' : ''}`}
                aria-current={shownTab === item.id ? 'page' : undefined}
                onClick={() => openTab(item.id)}
              >
                <Icon size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="sidebar-footer">
          <button
            className="btn btn-primary"
            style={{ width: '100%', justifyContent: 'space-between' }}
            onClick={openShop}
          >
            <span>{t('Barakah Shop')}</span>
            <ShoppingBag size={15} />
          </button>
          <button
            className="btn btn-outline"
            style={{ width: '100%', justifyContent: 'space-between' }}
            onClick={toggleTheme}
          >
            <span>{settings.theme === 'light' ? t('Dark mode') : t('Light mode')}</span>
            {settings.theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
          <div className="text-xs faint" style={{ padding: '0 4px' }}>
            {t('No outside ads • Bangla & English')}
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-area">
        {/* Mobile Top Bar */}
        <header className="mobile-header">
          <button type="button" className="brand" onClick={() => openTab('today')}>
            <img className="brand-mark" src="./icon.svg" alt="" />
            <span className="brand-title">{t('Noor')}</span>
            <span className="sr-only">{t('Go to the home page')}</span>
          </button>
          <div className="row" style={{ gap: 4 }}>
            <button
              className="btn-icon"
              onClick={openShop}
              aria-label={t('Open the Barakah shop')}
            >
              <ShoppingBag size={19} />
            </button>
            <button
              className="btn-icon"
              onClick={toggleTheme}
              aria-label={settings.theme === 'light' ? t('Dark mode') : t('Light mode')}
            >
              {settings.theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>
        </header>

        {/* A new key draws every page again, in the new language */}
        <main className="main-container" id="page" tabIndex={-1} key={lang}>
          {overlay === 'shop' ? (
            <ShopScreen onBack={back} />
          ) : overlay === 'mosques' ? (
            <MosquesScreen
              place={mosquePlace}
              isLocating={gpsStatus === 'locating'}
              onBack={back}
              onFind={findMosquesHere}
              onChooseArea={openLocationModal}
            />
          ) : (
            <>
              {tab === 'today' && (
                <TodayScreen
                  tracker={tracker}
                  isAhead={isAhead}
                  tasbih={tasbih}
                  settings={settings}
                  isLocating={gpsStatus === 'locating'}
                  isUnsure={settings.locationMode === 'gps' && located && unsure !== null}
                  mosquePlace={mosquePlace}
                  alertPermission={alertPermission}
                  prayers={schedule.prayers}
                  now={now}
                  onToggleAlert={handleToggleAlert}
                  onOpenSettings={openPrayerSettings}
                  onOpenTasbih={() => open({ tab: 'dhikr', dhikrTab: 'tasbih' })}
                  onOpenTracker={() => open({ tab: 'tracker' })}
                  onOpenVerse={(surah, ayah) => open({ tab: 'quran', surah: { number: surah, ayah, peek: true } })}
                  onOpenHifz={openHifz}
                  onOpenHadith={openHadith}
                  onOpenMosques={() => open({ overlay: 'mosques' })}
                  onOpenShop={openShop}
                  onPrayerTime={refreshNow}
                  onOpenLocationModal={openLocationModal}
                  onUseLocation={() => void handleUseGps()}
                  onFindMosques={() => void findMosquesHere()}
                />
              )}
              {tab === 'quran' && place.hifz && (
                <HifzScreen
                  view={place.hifz}
                  onOpen={hifz => open({ hifz })}
                  onReplace={hifz => replace({ hifz })}
                  onBack={back}
                  onToast={showToast}
                />
              )}
              {tab === 'quran' && !place.hifz && (
                <QuranScreen
                  onOpenHifz={openHifz}
                  reading={place.surah}
                  onOpen={surah => open({ surah })}
                  onReplace={surah => replace({ surah })}
                  onBack={back}
                  recitation={audioTrack && { surah: audioTrack.surahNumber, ayah: audioTrack.ayah, state: recitation }}
                  savedAyahs={savedAyahs}
                  onToggleAyah={handleToggleAyah}
                  onToast={showToast}
                  settings={settings}
                  bookmarks={bookmarks}
                  lastRead={lastRead}
                  onToggleBookmark={handleToggleBookmark}
                  onUpdateLastRead={(surahNumber, name, ayah) => setLastRead({ surahNumber, name, ayah })}
                  onUpdateSettings={updateSettings}
                  onPlaySurah={(number, name) => (audioTrack?.surahNumber === number ? togglePlayPause() : playFrom(number, name, firstAyah(number)))}
                  onQuiet={() => audioRef.current?.pause()}
                  onPlayAyah={(number, name, ayah) => (audioTrack?.surahNumber === number && audioTrack.ayah === ayah ? togglePlayPause() : playFrom(number, name, ayah))}
                  onChangeReciter={id => {
                    updateSettings({ reciter: id });
                    // Switch the recitation that is playing right now too
                    if (audioTrack) playFrom(audioTrack.surahNumber, audioTrack.name, audioTrack.ayah, id);
                  }}
                />
              )}
              {tab === 'hadith' && (
                <HadithScreen
                  settings={settings}
                  view={place.hadithView}
                  search={place.search}
                  filter={place.hadithFilter}
                  topic={place.hadithTopic}
                  tab={place.hadithTab}
                  onOpenTopic={topic => open({ hadithView: null, hadithTopic: topic })}
                  onReplaceTopic={topic => replace({ hadithTopic: topic })}
                  onKeep={keep}
                  onBack={back}
                  lastRead={lastHadith}
                  saved={savedHadiths}
                  onOpen={openHadith}
                  onReplace={view => {
                    replace({ hadithView: view });
                    noteHadithPlace(view);
                  }}
                  onToggleSaved={handleToggleSavedHadith}
                  onUpdateSettings={updateSettings}
                  onToast={showToast}
                />
              )}
              {tab === 'qibla' &&
                (located ? (
                  <QiblaScreen settings={settings} onOpenLocationModal={openLocationModal} onOpenHadith={openHadith} />
                ) : (
                  <div className="stack-md">
                    <PageTitle title={t('Qibla Compass')} />
                    <LocationSetup
                      isLocating={gpsStatus === 'locating'}
                      onStart={() => void handleUseGps(t('The direction of the Kaaba depends on where you stand, so Noor needs your location first.'))}
                      what={t('The direction of the Kaaba appears here once Noor knows where you are.')}
                    />
                    <QiblaIntro lang={settings.translationLang} onSelectCity={handleSelectCity} />
                  </div>
                ))}
              {tab === 'dhikr' && (
                <DhikrScreen
                  settings={settings}
                  tab={place.dhikrTab}
                  onTabChange={dhikrTab => keep({ dhikrTab })}
                  duaView={place.duaView}
                  onDuaViewChange={view => (view ? open({ duaView: view }) : back())}
                  search={place.search}
                  onSearch={search => keep({ search })}
                  onUpdateSettings={updateSettings}
                  onOpenHadith={openHadith}
                  tracker={tracker}
                  tasbih={tasbih}
                  onToast={showToast}
                />
              )}
              {tab === 'tracker' && (
                <TrackerScreen
                  onBack={from ? back : undefined}
                  account={account}
                  tracker={tracker}
                  finishingLogin={finishingLogin}
                  view={place.trackerView}
                  onViewChange={view => (view ? open({ trackerView: view }) : back())}
                  isAhead={isAhead}
                  onOpenTasbih={() => open({ tab: 'dhikr', dhikrTab: 'tasbih' })}
                  onOpenDuas={() => open({ tab: 'dhikr', dhikrTab: 'duas' })}
                  onToast={showToast}
                />
              )}
              {tab === 'more' && (
                <MoreScreen
                  onOpenTracker={() => open({ tab: 'tracker' })}
                  settings={settings}
                  view={place.moreView}
                  onViewChange={view => (view ? open({ moreView: view }) : back())}
                  onOpenShop={openShop}
                  alertStatus={alertStatus}
                  onAllowAlerts={() => void handleAllowAlerts()}
                  onAllowExact={() => void handleAllowExact()}
                  onToast={showToast}
                  onUpdateSettings={updateSettings}
                  onOpenLocationModal={openLocationModal}
                />
              )}
            </>
          )}
        </main>
      </div>
      <FastScroll />

      {/* The recitation and the menu stand on the same dock, so one can never cover the other */}
      <div className="dock">
      {audioTrack && (
        <div className="audio-bar">
          <button
            className="btn btn-primary"
            style={{ width: 44, height: 44, padding: 0, borderRadius: '50%', flexShrink: 0 }}
            onClick={togglePlayPause}
            aria-label={recitation === 'paused' ? t('Play recitation') : t('Pause recitation')}
            aria-busy={recitation === 'loading'}
          >
            {recitation === 'loading' ? <Loader2 size={18} className="spin" /> : recitation === 'playing' ? <Pause size={18} /> : <Play size={18} />}
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="audio-name">
              <strong>{t('Surah {name}', { name: surahName({ number: audioTrack.surahNumber, englishName: audioTrack.name }) })} {digits(audioAyah)}/{digits(audioTotal)}</strong>
              <span>{tr(getReciter(audioTrack.reciter).name)}</span>
            </div>
            <input
              type="range"
              className="audio-progress-range"
              min={1}
              max={audioTotal}
              value={audioAyah}
              aria-label={t('Recitation position')}
              aria-valuetext={t('Ayah {ayah} of {count}', { ayah: audioAyah, count: audioTotal })}
              onChange={e => seekTo(Number(e.target.value))}
              style={{ ['--fill' as string]: `${((audioAyah - 1) / Math.max(1, audioTotal - 1)) * 100}%` }}
            />
          </div>
          <button className="btn-icon" onClick={closeAudio} aria-label={t('Close audio player')}>
            <X size={18} />
          </button>
        </div>
      )}
      <nav className="bottom-nav" aria-label={t('Mobile navigation')}>
        {navItems.map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`bottom-nav-btn ${bottomTab === item.id ? 'active' : ''}`}
              aria-current={bottomTab === item.id ? 'page' : undefined}
                onClick={() => openTab(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>
      </div>

      {/* Location Picker Modal */}
      {locationModalOpen && (
        <LocationDialog
          settings={settings}
          isLocating={gpsStatus === 'locating'}
          onUseGps={() => void handleUseGps()}
          onSelectCity={handleSelectCity}
          onClose={() => setLocationModalOpen(false)}
        />
      )}

      <AskHost />

      {/* Toast Notification */}
      {/* A popover, so that it also shows on top of an open dialog */}
      <div role="status">
        {toast && (
          <div key={toast} className="toast" popover="manual" ref={e => { if (e?.isConnected && 'popover' in e && !e.matches(':popover-open')) e.showPopover(); }}>{toast}</div>
        )}
      </div>
    </div>
  );
}
