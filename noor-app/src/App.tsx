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
import { DhikrScreen } from './components/DhikrScreen';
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
import { hasLocation, unsetLocation } from './lib/location';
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
/** Set once the phone has given us its position: from then on we may ask for it without explaining why */
const GPS_OK_KEY = 'noor_gps_ok_v1';

const DEFAULT_SETTINGS: AppSettings = {
  look: 2,
  theme: 'dark',
  location: unsetLocation(PRESET_CITIES[0]),
  locationMode: 'gps',
  hijriOffset: null,
  calcMethod: 'Karachi',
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
    if (!merged.location.timeZone) {
      const matched = PRESET_CITIES.find(
        c => c.name === merged.location.name && c.country === merged.location.country
      );
      if (matched?.timeZone) {
        merged.location = { ...merged.location, timeZone: matched.timeZone };
      }
    }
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
  const [gpsFailedInModal, setGpsFailedInModal] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ready' | 'error'>('idle');
  const [gpsError, setGpsError] = useState<string | null>(null);
  // The phone's real position (used for nearby mosques even when prayer times use a picked city)
  const [gpsPosition, setGpsPosition] = useState<GpsPosition | null>(null);
  const [alertStatus, setAlertStatus] = useState<AlertStatus | null>(null);
  const [alertPermission, setAlertPermission] = useState<AlertPermission | null>(null);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // The area name that GPS found is looked up again when the language changes
  const lang = useLang();
  const namedIn = useRef(lang);
  useEffect(() => {
    if (namedIn.current === lang) return;
    namedIn.current = lang;
    const { lat, lng, country } = settingsRef.current.location;
    if (country !== 'GPS') return;
    void reverseGeocodeArea(lat, lng).then(label => {
      if (!label) return;
      setSettings(prev =>
        prev.location.country === 'GPS' && prev.location.lat === lat && prev.location.lng === lng
          ? { ...prev, location: { ...prev.location, name: label } }
          : prev
      );
    });
  }, [lang]);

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

  /**
   * Gets a fresh GPS fix. The prayer location follows it only in 'gps' mode
   * (or when applyToPrayerLocation is true); a city the user picked is left alone.
   */
  const requestFreshGps = useCallback(
    (applyToPrayerLocation?: boolean): Promise<GpsPosition | null> => {
      return new Promise(resolve => {
        if (!('geolocation' in navigator)) {
          setGpsStatus('error');
          setGpsError(t('Location/GPS is not supported on this device.'));
          resolve(null);
          return;
        }
        setGpsStatus('locating');
        setGpsError(null);
        navigator.geolocation.getCurrentPosition(
          pos => {
            const lat = Number(pos.coords.latitude.toFixed(5));
            const lng = Number(pos.coords.longitude.toFixed(5));
            const position = { lat, lng };
            setGpsPosition(position);
            setGpsStatus('ready');
            setGpsError(null);
            try { localStorage.setItem(GPS_OK_KEY, '1'); } catch { /* ignore */ }

            const apply = applyToPrayerLocation ?? settingsRef.current.locationMode === 'gps';
            if (apply) {
              const city: CityLocation = {
                name: 'Current Location',
                country: 'GPS',
                lat,
                lng,
                // GPS gives the phone's position, so the phone's time zone is the local one
                timeZone: deviceTimeZone()
              };
              setSettings(prev => ({ ...prev, locationMode: 'gps', location: city }));
              // Resolve a readable area name (e.g. Mirpur, Dhaka)
              reverseGeocodeArea(lat, lng).then(label => {
                if (!label) return;
                setSettings(prev => {
                  if (prev.locationMode !== 'gps' || prev.location.lat !== lat || prev.location.lng !== lng) {
                    return prev;
                  }
                  return { ...prev, location: { ...prev.location, name: label } };
                });
              });
            }
            resolve(position);
          },
          err => {
            setGpsStatus('error');
            setGpsError(
              err.code === 1
                ? t('Location is blocked for Noor. Allow it in your phone settings to find mosques near you.')
                : t('Could not get your exact GPS location. Turn on GPS/Location and try again.')
            );
            resolve(null);
          },
          { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 }
        );
      });
    },
    []
  );

  // The first request waits for a tap, so the phone never asks for the location before Noor has said why
  useEffect(() => {
    if (settingsRef.current.location.country === 'GPS' || localStorage.getItem(GPS_OK_KEY)) requestFreshGps();
  }, [requestFreshGps]);

  // Keep scheduled prayer alerts in step with the settings, and roll the 7-day window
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
    if (turningOn) {
      const permission = await requestAlertPermission();
      setAlertPermission(permission);
      if (permission === 'unsupported') {
        showToast(t('This browser cannot show notifications. Install the Noor app for prayer alerts.'));
        return;
      }
      if (permission !== 'granted') {
        showToast(t('Notifications are blocked for Noor. Allow them in your phone settings.'));
        return;
      }
    }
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

  /** The "Turn on" button above the prayer times */
  const handleAllowAlerts = async () => {
    if (alertPermission === 'denied' && (await openAlertSettings())) return;
    const permission = await requestAlertPermission();
    setAlertPermission(permission);
    if (permission === 'granted') {
      // A new object, so the alerts are scheduled now
      setSettings(prev => ({ ...prev, prayerAlerts: { ...prev.prayerAlerts } }));
      feedback('mark');
      showToast(t('Reminders are on. Tap a bell to turn one off.'));
    } else {
      showToast(t('Notifications are blocked for Noor. Allow them in your settings.'));
    }
  };

  const handleAllowExact = async () => {
    // Coming back from the phone's settings also sets every reminder again, now to the minute
    const exact = await openExactAlarmSettings();
    setAlertStatus(status => status && { ...status, exact });
    showToast(exact ? t('Alerts will arrive on the exact minute') : t('Alerts may arrive up to an hour late'));
  };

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

  const openLocationModal = () => {
    setGpsFailedInModal(false);
    setLocationModalOpen(true);
  };

  const handleSelectCity = (city: CityLocation) => {
    updateSettings({ location: city, locationMode: 'manual' });
    setLocationModalOpen(false);
    showToast(t('Location set to {name}', { name: tr(city.name) }));
  };

  const handleUseGps = async () => {
    setGpsFailedInModal(false);
    // The list of cities stays open in case it does not work
    const position = await requestFreshGps(true);
    if (!position) {
      setGpsFailedInModal(true);
      return;
    }
    setLocationModalOpen(false);
    showToast(t('Prayer times now follow your location'));
  };

  const phoneBack = useRef(() => {});
  useEffect(() => {
    phoneBack.current = () => {
      // An open dialog closes first, the same way as with the Escape key
      const dialog = document.querySelector('dialog[open]');
      if (dialog) dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
      else if (atHome) void CapApp.exitApp();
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
    window.history.replaceState(null, '', origin + pathname);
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

  /** Recites from this ayah to the end of the surah */
  const playFrom = (surahNumber: number, name: string, ayah: number, reciter = settings.reciter, following = false) => {
    const audio = audioRef.current;
    if (!audio) return;
    setAudioTrack({ surahNumber, name, reciter, ayah });
    audio.src = getAyahAudioUrl(surahNumber, ayah, reciter);
    startAudio(audio, following);
    if (ayah < (surahMeta(surahNumber)?.numberOfAyahs ?? 0)) {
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
    audio.src = getAyahAudioUrl(surahNumber, first, reciter);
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
    open({ tab: 'more' });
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
        <button type="button" className="brand" onClick={() => openTab('today')} aria-label={t('Noor, go to the home page')}>
          <img className="brand-mark" src="./icon.svg" alt="" />
          <span>
            <span className="brand-title">{t('Noor')}</span>
            <span className="brand-sub">{t('Islamic Companion')}</span>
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
          <button type="button" className="brand" onClick={() => openTab('today')} aria-label={t('Noor, go to the home page')}>
            <img className="brand-mark" src="./icon.svg" alt="" />
            <span className="brand-title">{t('Noor')}</span>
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
              gpsPosition={gpsPosition}
              gpsStatus={gpsStatus}
              gpsError={gpsError}
              onBack={back}
              onRequestFreshGps={() => requestFreshGps()}
            />
          ) : (
            <>
              {tab === 'today' && (
                <TodayScreen
                  tracker={account ? tracker : null}
                  isAhead={isAhead}
                  tasbih={tasbih}
                  settings={settings}
                  gpsStatus={gpsStatus}
                  gpsError={gpsError}
                  gpsPosition={gpsPosition}
                  alertPermission={alertPermission}
                  alertsLate={!!alertStatus?.native && !alertStatus.exact}
                  onAllowExact={() => void handleAllowExact()}
                  prayers={schedule.prayers}
                  now={now}
                  onToggleAlert={handleToggleAlert}
                  onAllowAlerts={handleAllowAlerts}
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
                  onRetryGps={() => requestFreshGps()}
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
                  listPage={place.listPage}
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
                  <QiblaScreen settings={settings} onOpenLocationModal={openLocationModal} />
                ) : (
                  <div className="stack-md">
                    <PageTitle title={t('Qibla Compass')} />
                    <LocationSetup
                      gpsStatus={gpsStatus}
                      onUseGps={() => requestFreshGps()}
                      onChooseCity={openLocationModal}
                      reason={t('The direction of the Kaaba depends on where you stand, so Noor needs your location first.')}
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
                  tracker={account ? tracker : null}
                  onLogIn={() => open({ tab: 'tracker' })}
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
                  onAlertStatusChange={setAlertStatus}
                  onToast={showToast}
                  onUpdateSettings={updateSettings}
                  onOpenLocationModal={openLocationModal}
                />
              )}
            </>
          )}
        </main>
      </div>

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
            <div className="fw-600 text-sm" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              {t('Surah {name}', { name: surahName({ number: audioTrack.surahNumber, englishName: audioTrack.name }) })} {digits(audioAyah)}/{digits(audioTotal)} • {tr(getReciter(audioTrack.reciter).name)}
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
          gpsStatus={gpsStatus}
          failed={gpsFailedInModal}
          onUseGps={() => void handleUseGps()}
          onSelectCity={handleSelectCity}
          onClose={() => setLocationModalOpen(false)}
        />
      )}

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
