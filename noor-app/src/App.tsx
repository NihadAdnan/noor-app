import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Compass,
  Grid2x2,
  Home,
  Library,
  ListChecks,
  LocateFixed,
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
import type { DuaView } from './components/DuasPanel';
import { HadithScreen } from './components/HadithScreen';
import { MoreScreen, type MoreView } from './components/MoreScreen';
import { MosquesScreen } from './components/MosquesScreen';
import { QiblaScreen } from './components/QiblaScreen';
import { QuranScreen } from './components/QuranScreen';
import { LocationSetup } from './components/LocationSetup';
import { ShopScreen } from './components/Shop';
import { TodayScreen } from './components/TodayScreen';
import { TrackerScreen, type TrackerView } from './components/TrackerScreen';
import { PRESET_CITIES } from './data/islamicData';
import { finishBrowserLogin, isLoginReturn, useAccount } from './lib/account';
import { feedback, setFeedback, watchTaps } from './lib/feedback';
import type { HadithView, SavedHadith } from './lib/hadithApi';
import { hasLocation, unsetLocation } from './lib/location';
import { reverseGeocodeArea } from './lib/mosqueApi';
import {
  checkAlertPermission,
  openAlertSettings,
  requestAlertPermission,
  syncPrayerAlerts,
  type AlertPermission,
  type AlertStatus
} from './lib/prayerAlerts';
import { computePrayerSchedule, deviceTimeZone } from './lib/prayerUtils';
import { clearOldQuranCache, getReciter, getSurahAudioUrl } from './lib/quranApi';
import { isSalahAhead, trackerDay, useTracker, type SalahId } from './lib/tracker';
import { useTasbih } from './lib/useTasbih';
import { syncWidgetSchedule } from './lib/widgets';
import type { AlertId, AppSettings, CityLocation, GpsPosition, TabId } from './types';

const SETTINGS_KEY = 'noor_settings_v1';
const BOOKMARKS_KEY = 'noor_bookmarks_v1';
const LAST_READ_KEY = 'noor_last_read_v1';
const HADITH_SAVED_KEY = 'noor_hadith_saved_v1';
const HADITH_LAST_KEY = 'noor_hadith_last_v1';
/** Set once the phone has given us its position: from then on we may ask for it without explaining why */
const GPS_OK_KEY = 'noor_gps_ok_v1';

const DEFAULT_SETTINGS: AppSettings = {
  theme: 'light',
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

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export default function App() {
  // On the web a login comes back as a page load; it belongs to the tracker
  const [finishingLogin, setFinishingLogin] = useState(() => isLoginReturn(window.location.href));
  const [tab, setTab] = useState<TabId>(finishingLogin ? 'tracker' : 'today');
  const [dhikrSubTab, setDhikrSubTab] = useState<'tasbih' | 'duas'>('duas');
  const [duaView, setDuaView] = useState<DuaView | null>(null);
  const [showMosques, setShowMosques] = useState(false);
  const [showShop, setShowShop] = useState(false);
  const [moreView, setMoreView] = useState<MoreView | null>(null);
  const [trackerView, setTrackerView] = useState<TrackerView | null>(null);

  const [settings, setSettings] = useState<AppSettings>(() => {
    const saved = loadJson<Partial<AppSettings>>(SETTINGS_KEY, {});
    const merged: AppSettings = { ...DEFAULT_SETTINGS, ...saved };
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
  const [lastRead, setLastRead] = useState<{ surahNumber: number; name: string } | null>(() =>
    loadJson<{ surahNumber: number; name: string } | null>(LAST_READ_KEY, null)
  );
  const [hadithView, setHadithView] = useState<HadithView | null>(null);
  const [savedHadiths, setSavedHadiths] = useState<SavedHadith[]>(() => loadJson<SavedHadith[]>(HADITH_SAVED_KEY, []));
  const [lastHadith, setLastHadith] = useState<HadithView | null>(() => loadJson<HadithView | null>(HADITH_LAST_KEY, null));

  const [now, setNow] = useState(() => new Date());
  const [locationModalOpen, setLocationModalOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [gpsStatus, setGpsStatus] = useState<'idle' | 'locating' | 'ready' | 'error'>('idle');
  const [gpsError, setGpsError] = useState<string | null>(null);
  // The phone's real position (used for nearby mosques even when prayer times use a picked city)
  const [gpsPosition, setGpsPosition] = useState<GpsPosition | null>(null);
  const [alertStatus, setAlertStatus] = useState<AlertStatus | null>(null);
  const [alertPermission, setAlertPermission] = useState<AlertPermission | null>(null);
  const [verseTarget, setVerseTarget] = useState<{ surah: number; ayah: number } | null>(null);
  const settingsRef = useRef(settings);
  useEffect(() => {
    settingsRef.current = settings;
  }, [settings]);

  // Audio player state
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioTrack, setAudioTrack] = useState<{ surahNumber: number; name: string; reciter: string } | null>(null);

  // Surah text is bundled now: free the space older versions used for downloaded surahs
  useEffect(() => {
    clearOldQuranCache();
  }, []);
  const [audioPlaying, setAudioPlaying] = useState(false);
  const [audioProgress, setAudioProgress] = useState(0);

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
          setGpsError('Location/GPS is not supported on this device.');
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
                ? 'Location is blocked for Noor. Allow it in your phone settings to find mosques near you.'
                : 'Could not get your exact GPS location. Turn on GPS/Location and try again.'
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
  }, [located, location, calcMethod, madhab, prayerAlerts, alertSound, translationLang]);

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
  }, [located, location, calcMethod, madhab, hijriOffset]);

  const schedule = useMemo(
    () => computePrayerSchedule(settings.location, settings.calcMethod, settings.madhab, now),
    [settings.location, settings.calcMethod, settings.madhab, now]
  );

  const toastTimer = useRef<number | undefined>(undefined);
  const showToast = (msg: string) => {
    setToast(msg);
    window.clearTimeout(toastTimer.current);
    toastTimer.current = window.setTimeout(() => setToast(null), 2600);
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
    const label = prayerId.charAt(0).toUpperCase() + prayerId.slice(1);
    // Without permission every bell shows as off, so a tap turns that one reminder on
    const allOff = alertPermission !== null && alertPermission !== 'granted';
    const turningOn = allOff || !settings.prayerAlerts[prayerId];
    if (turningOn) {
      const permission = await requestAlertPermission();
      setAlertPermission(permission);
      if (permission === 'unsupported') {
        showToast('This browser cannot show notifications. Install the Noor app for prayer alerts.');
        return;
      }
      if (permission !== 'granted') {
        showToast('Notifications are blocked for Noor. Allow them in your phone settings.');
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
    showToast(`${label} reminder ${turningOn ? 'on' : 'off'}`);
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
      showToast('Reminders are on. Tap a bell to turn one off.');
    } else {
      showToast('Notifications are blocked for Noor. Allow them in your settings.');
    }
  };

  const handleToggleBookmark = (surahNumber: number) => {
    feedback(bookmarks.includes(surahNumber) ? 'unmark' : 'mark');
    setBookmarks(prev => {
      const exists = prev.includes(surahNumber);
      showToast(exists ? 'Removed from bookmarks' : 'Saved to bookmarks');
      return exists ? prev.filter(n => n !== surahNumber) : [...prev, surahNumber];
    });
  };

  const openHadithView = (view: HadithView | null) => {
    setHadithView(view);
    if (view?.chapter !== undefined) setLastHadith({ book: view.book, chapter: view.chapter });
    window.scrollTo({ top: 0 });
  };

  const handleToggleSavedHadith = (item: SavedHadith) => {
    const isSame = (s: SavedHadith) => s.book === item.book && s.key === item.key;
    const exists = savedHadiths.some(isSame);
    feedback(exists ? 'unmark' : 'mark');
    setSavedHadiths(prev => (exists ? prev.filter(s => !isSame(s)) : [item, ...prev]));
    showToast(exists ? 'Removed from saved hadiths' : 'Hadith saved');
  };

  const handleNavigate = (nextTab: TabId, sub?: string) => {
    setShowMosques(false);
    setShowShop(false);
    if (nextTab === 'dhikr') {
      setDhikrSubTab(sub === 'tasbih' ? 'tasbih' : 'duas');
      setDuaView(null);
    }
    if (nextTab === 'hadith') setHadithView(null);
    if (nextTab === 'quran') setVerseTarget(null);
    setTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (nextTab === 'more') setMoreView(null);
    if (nextTab === 'tracker') setTrackerView(null);
  };

  const handleSelectCity = (city: CityLocation) => {
    updateSettings({ location: city, locationMode: 'manual' });
    setLocationModalOpen(false);
    showToast(`Location set to ${city.name}`);
  };

  const handleUseGps = async () => {
    setLocationModalOpen(false);
    const position = await requestFreshGps(true);
    showToast(position ? 'Prayer times now follow your GPS location' : 'Could not access GPS — pick a city instead');
  };

  const backState = useRef({ locationModalOpen, showMosques, showShop, tab, moreView, trackerView, hadithView, duaView });
  useEffect(() => {
    backState.current = { locationModalOpen, showMosques, showShop, tab, moreView, trackerView, hadithView, duaView };
  }, [locationModalOpen, showMosques, showShop, tab, moreView, trackerView, hadithView, duaView]);
  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    const sub = CapApp.addListener('backButton', () => {
      const s = backState.current;
      if (s.locationModalOpen) setLocationModalOpen(false);
      else if (s.showShop) setShowShop(false);
      else if (s.showMosques) setShowMosques(false);
      else if (s.tab === 'more' && s.moreView) setMoreView(null);
      else if (s.tab === 'tracker' && s.trackerView) setTrackerView(null);
      else if (s.tab === 'hadith' && s.hadithView) {
        // Chapter → its book → all books
        setHadithView(s.hadithView.chapter !== undefined ? { book: s.hadithView.book } : null);
        window.scrollTo({ top: 0 });
      }
      else if (s.tab === 'dhikr' && s.duaView) setDuaView(null);
      else if (s.tab !== 'today') setTab('today');
      else void CapApp.exitApp();
    });
    return () => {
      void sub.then(h => h.remove());
    };
  }, []);

  // Opened from a home screen widget (noor://today or noor://tasbih)
  const openFromWidget = useRef(handleNavigate);
  // …or a login that comes back from the browser
  const finishLogin = async (url: string) => {
    handleNavigate('tracker');
    setFinishingLogin(true);
    try {
      await finishBrowserLogin(url);
      feedback('goal');
      showToast('Welcome! You are logged in');
    } catch (err) {
      feedback('error');
      showToast((err as Error).message);
    }
    setFinishingLogin(false);
  };
  const openFromLogin = useRef(finishLogin);
  useEffect(() => {
    openFromWidget.current = handleNavigate;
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
      if (url === 'noor://tasbih') openFromWidget.current('dhikr', 'tasbih');
      else if (url === 'noor://today') openFromWidget.current('today');
      else if (isLoginReturn(url)) void openFromLogin.current(url);
    });
    return () => {
      void sub.then(h => h.remove());
    };
  }, []);

  // Location dialog: Escape closes it
  useEffect(() => {
    if (!locationModalOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLocationModalOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [locationModalOpen]);

  // Audio Playback Handlers
  const handlePlaySurah = (surahNumber: number, surahName: string, reciterId: string = settings.reciter) => {
    setAudioTrack({ surahNumber, name: surahName, reciter: reciterId });
    setAudioProgress(0);
    setAudioPlaying(true);
    const audio = audioRef.current;
    if (audio) {
      audio.src = getSurahAudioUrl(surahNumber, reciterId);
      audio.play().catch(() => {
        setAudioPlaying(false);
        showToast('Audio unavailable offline or blocked by browser');
      });
    }
  };

  const togglePlayPause = () => {
    const audio = audioRef.current;
    if (!audio || !audioTrack) return;
    if (audioPlaying) {
      audio.pause();
      setAudioPlaying(false);
    } else {
      audio.play().then(() => setAudioPlaying(true)).catch(() => {
        showToast('Could not resume playback');
      });
    }
  };

  const closeAudio = () => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.src = '';
    }
    setAudioPlaying(false);
    setAudioTrack(null);
    setAudioProgress(0);
  };

  const navItems: Array<{ id: TabId; label: string; icon: typeof Home }> = [
    { id: 'today', label: 'Today', icon: Home },
    { id: 'quran', label: 'Quran', icon: BookOpen },
    { id: 'hadith', label: 'Hadith', icon: Library },
    { id: 'qibla', label: 'Qibla', icon: Compass },
    { id: 'dhikr', label: 'Duas', icon: Sparkles },
    { id: 'more', label: 'More', icon: Grid2x2 }
  ];
  // The bar on phones has room for six; there the tracker opens from Today and More
  const sidebarItems = navItems.toSpliced(1, 0, { id: 'tracker', label: 'Tracker', icon: ListChecks });
  const bottomTab = tab === 'tracker' ? 'today' : tab;

  return (
    <div className="app-shell">
      {/* Hidden Audio Element */}
      <audio
        ref={audioRef}
        onTimeUpdate={e => {
          const el = e.currentTarget;
          if (el.duration) setAudioProgress((el.currentTime / el.duration) * 100);
        }}
        onEnded={() => setAudioPlaying(false)}
      />

      {/* Desktop Sidebar */}
      <aside className="sidebar">
        <button type="button" className="brand" onClick={() => handleNavigate('today')} aria-label="Noor, go to the home page">
          <img className="brand-mark" src="./icon.svg" alt="" />
          <span>
            <span className="brand-title">Noor</span>
            <span className="brand-sub">Islamic Companion</span>
          </span>
        </button>

        <nav className="sidebar-nav" aria-label="Main navigation">
          {sidebarItems.map(item => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                className={`sidebar-link ${tab === item.id ? 'active' : ''}`}
                onClick={() => handleNavigate(item.id)}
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
            onClick={() => {
              setShowMosques(false);
              setShowShop(true);
              window.scrollTo({ top: 0 });
            }}
          >
            <span>Barakah Shop</span>
            <ShoppingBag size={15} />
          </button>
          <button
            className="btn btn-outline"
            style={{ width: '100%', justifyContent: 'space-between' }}
            onClick={() => updateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })}
          >
            <span>{settings.theme === 'light' ? 'Dark mode' : 'Light mode'}</span>
            {settings.theme === 'light' ? <Moon size={15} /> : <Sun size={15} />}
          </button>
          <div className="text-xs faint" style={{ padding: '0 4px' }}>
            Ad-free • Bangla & English
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-area">
        {/* Mobile Top Bar */}
        <header className="mobile-header">
          <button type="button" className="brand" onClick={() => handleNavigate('today')} aria-label="Noor, go to the home page">
            <img className="brand-mark" src="./icon.svg" alt="" />
            <span className="brand-title">Noor</span>
          </button>
          <div className="row" style={{ gap: 4 }}>
            <button
              className="btn-icon"
              onClick={() => {
                setShowMosques(false);
                setShowShop(true);
                window.scrollTo({ top: 0 });
              }}
              aria-label="Open the Barakah shop"
              style={{ color: 'var(--primary)' }}
            >
              <ShoppingBag size={19} />
            </button>
            <button
              className="btn-icon"
              onClick={() => updateSettings({ theme: settings.theme === 'light' ? 'dark' : 'light' })}
              aria-label="Toggle theme"
            >
              {settings.theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            </button>
          </div>
        </header>

        <main className="main-container">
          {showShop ? (
            <ShopScreen onBack={() => setShowShop(false)} />
          ) : showMosques ? (
            <MosquesScreen
              gpsPosition={gpsPosition}
              gpsStatus={gpsStatus}
              gpsError={gpsError}
              onBack={() => setShowMosques(false)}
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
                  prayers={schedule.prayers}
                  now={now}
                  onToggleAlert={handleToggleAlert}
                  onAllowAlerts={handleAllowAlerts}
                  onNavigate={handleNavigate}
                  onOpenVerse={(surah, ayah) => {
                    setVerseTarget({ surah, ayah });
                    setTab('quran');
                  }}
                  onOpenHadith={view => {
                    setTab('hadith');
                    openHadithView(view);
                  }}
                  onOpenMosques={() => setShowMosques(true)}
                  onOpenShop={() => {
                    setShowShop(true);
                    window.scrollTo({ top: 0 });
                  }}
                  onPrayerTime={refreshNow}
                  onOpenLocationModal={() => setLocationModalOpen(true)}
                  onRetryGps={() => requestFreshGps()}
                />
              )}
              {tab === 'quran' && (
                <QuranScreen
                  openAt={verseTarget}
                  settings={settings}
                  bookmarks={bookmarks}
                  lastRead={lastRead}
                  onToggleBookmark={handleToggleBookmark}
                  onUpdateLastRead={(surahNumber, name) => setLastRead({ surahNumber, name })}
                  onUpdateSettings={updateSettings}
                  onPlaySurah={handlePlaySurah}
                  onChangeReciter={id => {
                    updateSettings({ reciter: id });
                    // Switch the recitation that is playing right now too
                    if (audioTrack) handlePlaySurah(audioTrack.surahNumber, audioTrack.name, id);
                  }}
                />
              )}
              {tab === 'hadith' && (
                <HadithScreen
                  settings={settings}
                  view={hadithView}
                  lastRead={lastHadith}
                  saved={savedHadiths}
                  onViewChange={openHadithView}
                  onToggleSaved={handleToggleSavedHadith}
                  onUpdateSettings={updateSettings}
                  onToast={showToast}
                />
              )}
              {tab === 'qibla' &&
                (located ? (
                  <QiblaScreen settings={settings} onOpenLocationModal={() => setLocationModalOpen(true)} />
                ) : (
                  <div className="stack-lg">
                    <h1 className="page-title">Qibla Compass</h1>
                    <LocationSetup
                      gpsStatus={gpsStatus}
                      onUseGps={() => requestFreshGps()}
                      onChooseCity={() => setLocationModalOpen(true)}
                      reason="The direction of the Kaaba depends on where you stand, so Noor needs your location first."
                    />
                  </div>
                ))}
              {tab === 'dhikr' && (
                <DhikrScreen
                  key={dhikrSubTab}
                  settings={settings}
                  duaView={duaView}
                  onDuaViewChange={view => {
                    setDuaView(view);
                    window.scrollTo({ top: 0 });
                  }}
                  onUpdateSettings={updateSettings}
                  onOpenHadith={view => {
                    setTab('hadith');
                    openHadithView(view);
                  }}
                  initialSubTab={dhikrSubTab}
                  tracker={account ? tracker : null}
                  onLogIn={() => handleNavigate('tracker')}
                  tasbih={tasbih}
                  onToast={showToast}
                />
              )}
              {tab === 'tracker' && (
                <TrackerScreen
                  account={account}
                  tracker={tracker}
                  finishingLogin={finishingLogin}
                  view={trackerView}
                  onViewChange={view => {
                    setTrackerView(view);
                    window.scrollTo({ top: 0 });
                  }}
                  isAhead={isAhead}
                  onOpenTasbih={() => handleNavigate('dhikr', 'tasbih')}
                  onOpenDuas={() => handleNavigate('dhikr')}
                  onToast={showToast}
                />
              )}
              {tab === 'more' && (
                <MoreScreen
                  onOpenTracker={() => handleNavigate('tracker')}
                  settings={settings}
                  view={moreView}
                  onViewChange={view => {
                    setMoreView(view);
                    window.scrollTo({ top: 0 });
                  }}
                  onOpenShop={() => {
                    setShowShop(true);
                    window.scrollTo({ top: 0 });
                  }}
                  alertStatus={alertStatus}
                  onAlertStatusChange={setAlertStatus}
                  onToast={showToast}
                  onUpdateSettings={updateSettings}
                  onOpenLocationModal={() => setLocationModalOpen(true)}
                />
              )}
            </>
          )}
        </main>
      </div>

      {/* Persistent Audio Player Bar */}
      {audioTrack && (
        <div className="audio-bar">
          <button
            className="btn btn-primary"
            style={{ width: 38, height: 38, padding: 0, borderRadius: '50%', flexShrink: 0 }}
            onClick={togglePlayPause}
            aria-label={audioPlaying ? 'Pause recitation' : 'Play recitation'}
          >
            {audioPlaying ? <Pause size={16} /> : <Play size={16} />}
          </button>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="fw-600 text-sm" style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
              Surah {audioTrack.name} • {getReciter(audioTrack.reciter).name}
            </div>
            <input
              type="range"
              className="audio-progress-range"
              min={0}
              max={100}
              step={0.5}
              value={audioProgress}
              aria-label="Recitation position"
              onChange={e => {
                const audio = audioRef.current;
                const ratio = Number(e.target.value) / 100;
                if (audio && audio.duration) audio.currentTime = ratio * audio.duration;
                setAudioProgress(ratio * 100);
              }}
              style={{ ['--fill' as string]: `${audioProgress}%` }}
            />
          </div>
          <button className="btn-icon" onClick={closeAudio} aria-label="Close audio player">
            <X size={18} />
          </button>
        </div>
      )}

      {/* Mobile Bottom Nav */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {navItems.map(item => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`bottom-nav-btn ${bottomTab === item.id ? 'active' : ''}`}
              onClick={() => handleNavigate(item.id)}
            >
              <Icon size={20} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Location Picker Modal */}
      {locationModalOpen && (
        <div className="modal-backdrop" onClick={() => setLocationModalOpen(false)}>
          <div
            className="modal-card stack-md"
            role="dialog"
            aria-modal="true"
            aria-labelledby="location-dialog-title"
            onClick={e => e.stopPropagation()}
          >
            <div className="row-between">
              <h2 id="location-dialog-title" style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>Select Prayer Location</h2>
              <button className="btn-icon" onClick={() => setLocationModalOpen(false)} aria-label="Close" autoFocus>
                <X size={18} />
              </button>
            </div>
            <button
              className={`btn ${located && settings.locationMode === 'gps' ? 'btn-primary' : 'btn-soft'}`}
              style={{ width: '100%' }}
              onClick={handleUseGps}
            >
              <LocateFixed size={15} />{' '}
              {located && settings.locationMode === 'gps' ? 'Following your GPS location' : 'Use Current GPS Location'}
            </button>
            <div className="stack-sm">
              {PRESET_CITIES.map(city => {
                const active =
                  settings.locationMode === 'manual' &&
                  settings.location.name === city.name &&
                  settings.location.country === city.country;
                return (
                  <button
                    key={`${city.name}-${city.country}`}
                    className={`btn ${active ? 'btn-primary' : 'btn-outline'}`}
                    style={{ width: '100%', justifyContent: 'space-between', padding: '11px 14px' }}
                    onClick={() => handleSelectCity(city)}
                  >
                    <span>{city.name}</span>
                    <span style={{ fontSize: 12, opacity: 0.78 }}>{city.country}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      <div role="status">{toast && <div className="toast">{toast}</div>}</div>
    </div>
  );
}
