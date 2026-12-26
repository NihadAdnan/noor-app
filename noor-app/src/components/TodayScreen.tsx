import { lazy, Suspense } from 'react';
import { ChevronRight, MapPin } from 'lucide-react';
import { DAILY_HADITHS, DAILY_VERSES } from '../data/islamicData';
import type { HadithView } from '../lib/hadithApi';
import { hasLocation } from '../lib/location';
import type { AlertPermission } from '../lib/prayerAlerts';
import { effectiveHijriOffset, formatGregorianDate, formatHijriDate } from '../lib/prayerUtils';
import type { SalahId, Tracker } from '../lib/tracker';
import type { Tasbih } from '../lib/useTasbih';
import type { AlertId, AppSettings, GpsPosition, PrayerItem, TabId } from '../types';
import { KhatamRule } from './Khatam';
import { LocationSetup } from './LocationSetup';
import { NearbyMosques } from './NearbyMosques';
import { NowCard } from './NowCard';
import { PrayerDay } from './PrayerDay';
import { ShopStrip } from './Shop';
import { TasbihCard } from './TasbihCard';
import { TrackerCard } from './TrackerCard';

// TEST ONLY, remove before the public release (with NotificationTester.tsx). Public builds leave it out
// unless they are made with VITE_TEST_TOOLS=1, for a test APK.
const NotificationTester =
  import.meta.env.DEV || import.meta.env.VITE_TEST_TOOLS === '1' ? lazy(() => import('./NotificationTester')) : null;

interface TodayScreenProps {
  /** null = not logged in */
  tracker: Tracker | null;
  isAhead: (id: SalahId) => boolean;
  tasbih: Tasbih;
  settings: AppSettings;
  gpsStatus: 'idle' | 'locating' | 'ready' | 'error';
  gpsError: string | null;
  gpsPosition: GpsPosition | null;
  alertPermission: AlertPermission | null;
  prayers: PrayerItem[];
  now: Date;
  onToggleAlert: (prayerId: AlertId) => void;
  onAllowAlerts: () => void;
  onNavigate: (tab: TabId, sub?: string) => void;
  onOpenVerse: (surah: number, ayah: number) => void;
  onOpenHadith: (view: HadithView) => void;
  onOpenMosques: () => void;
  onOpenShop: () => void;
  onPrayerTime: () => void;
  onOpenLocationModal: () => void;
  onRetryGps: () => void;
}

export function TodayScreen({
  tracker,
  isAhead,
  tasbih,
  settings,
  gpsStatus,
  gpsError,
  gpsPosition,
  alertPermission,
  prayers,
  now,
  onToggleAlert,
  onAllowAlerts,
  onNavigate,
  onOpenVerse,
  onOpenHadith,
  onOpenMosques,
  onOpenShop,
  onPrayerTime,
  onOpenLocationModal,
  onRetryGps
}: TodayScreenProps) {
  const dayIndex = Math.floor(now.getTime() / (1000 * 60 * 60 * 24));
  const verse = DAILY_VERSES[dayIndex % DAILY_VERSES.length];
  const hadith = DAILY_HADITHS[dayIndex % DAILY_HADITHS.length];
  const { location, translationLang } = settings;
  const located = hasLocation(settings);
  const english = translationLang !== 'bn';
  const bangla = translationLang !== 'en';

  return (
    <div className="today">
      <header className="today-top">
        <p>As-salamu alaykum</p>
        <h1>{formatHijriDate(now, effectiveHijriOffset(settings.hijriOffset, location), location.timeZone)}</h1>
        <div>
          <p>{formatGregorianDate(now, location.timeZone)}</p>
          {located && (
            <button type="button" className="today-place" onClick={onOpenLocationModal} aria-label={`Location: ${location.name}. Change it`}>
              <MapPin size={16} aria-hidden="true" />
              <span>
                {location.name}
                {location.country !== 'GPS' && `, ${location.country === 'Bangladesh' ? 'BD' : location.country}`}
              </span>
            </button>
          )}
        </div>
      </header>

      {located ? (
        <NowCard settings={settings} prayers={prayers} onPrayerTime={onPrayerTime} />
      ) : (
        <LocationSetup
          gpsStatus={gpsStatus}
          onUseGps={onRetryGps}
          onChooseCity={onOpenLocationModal}
          reason="Prayer times are different in every place. Noor uses your location to work out yours, and to find mosques near you."
        />
      )}

      <div className={`today-columns${located ? '' : ' no-times'}`}>
        {located && (
          <PrayerDay
            settings={settings}
            prayers={prayers}
            alertPermission={alertPermission}
            onToggleAlert={onToggleAlert}
            onAllowAlerts={onAllowAlerts}
            onOpenSettings={() => onNavigate('more')}
          />
        )}

        <TasbihCard tasbih={tasbih} prayers={located ? prayers : []} now={now} onOpen={() => onNavigate('dhikr', 'tasbih')} />

        <div className="reading">
          <section aria-labelledby="verse-title">
            <h2 id="verse-title" className="today-title">Verse of the day</h2>
            <p className="reading-arabic" lang="ar" dir="rtl">{verse.arabic}</p>
            {english && <p>“{verse.english}”</p>}
            {bangla && <p lang="bn">“{verse.bangla}”</p>}
            <button type="button" className="today-link" onClick={() => onOpenVerse(verse.surah, verse.ayah)}>
              {verse.reference} <ChevronRight size={16} />
            </button>
          </section>
          <KhatamRule />
          <section aria-labelledby="hadith-title">
            <h2 id="hadith-title" className="today-title">Hadith of the day</h2>
            <p className="reading-arabic is-hadith" lang="ar" dir="rtl">{hadith.arabic}</p>
            {english && <p>“{hadith.text}”</p>}
            {bangla && <p lang="bn">“{hadith.bangla}”</p>}
            <button type="button" className="today-link" onClick={() => onOpenHadith(hadith.view)}>
              {hadith.source} <ChevronRight size={16} />
            </button>
          </section>
        </div>

        <TrackerCard tracker={tracker} isAhead={isAhead} onOpen={() => onNavigate('tracker')} />
      </div>

      {located && (
        <NearbyMosques
          gpsStatus={gpsStatus}
          gpsError={gpsError}
          gpsPosition={gpsPosition}
          onRetryGps={onRetryGps}
          onOpenMosques={onOpenMosques}
        />
      )}

      {/* Products from the Barakah store */}
      <ShopStrip onOpenShop={onOpenShop} />

      {NotificationTester && (
        <Suspense fallback={null}>
          <NotificationTester settings={settings} />
        </Suspense>
      )}
    </div>
  );
}
