import { lazy, Suspense } from 'react';
import { ChevronRight, MapPin } from 'lucide-react';
import { DAILY_HADITHS, DAILY_VERSES } from '../data/islamicData';
import type { HadithView } from '../lib/hadithApi';
import { reference, t, tr } from '../lib/i18n';
import { hasLocation } from '../lib/location';
import type { AlertPermission } from '../lib/prayerAlerts';
import { effectiveHijriOffset, formatGregorianDate, formatHijriDate } from '../lib/prayerUtils';
import type { SalahId, Tracker } from '../lib/tracker';
import type { Tasbih } from '../lib/useTasbih';
import type { AlertId, AppSettings, GpsPosition, PrayerItem } from '../types';
import { HifzCard } from './hifz/HifzCard';
import { KhatamRule } from './Khatam';
import { LocationSetup } from './LocationSetup';
import { NearbyMosques } from './NearbyMosques';
import { NowCard } from './NowCard';
import { NightSky } from './NightSky';
import { PrayerDay } from './PrayerDay';
import { ShopStrip } from './Shop';
import { TasbihCard } from './TasbihCard';
import { Guard } from './Guard';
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
  alertsLate: boolean;
  onAllowExact: () => void;
  prayers: PrayerItem[];
  now: Date;
  onToggleAlert: (prayerId: AlertId) => void;
  onAllowAlerts: () => void;
  onOpenSettings: () => void;
  onOpenTasbih: () => void;
  onOpenTracker: () => void;
  onOpenVerse: (surah: number, ayah: number) => void;
  onOpenHifz: () => void;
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
  alertsLate,
  onAllowExact,
  prayers,
  now,
  onToggleAlert,
  onAllowAlerts,
  onOpenSettings,
  onOpenTasbih,
  onOpenTracker,
  onOpenVerse,
  onOpenHifz,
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
      <div className="scene">
        <NightSky />
        <header className="today-top">
          <p>{t('As-salamu alaykum')}</p>
          <h1>{formatHijriDate(now, effectiveHijriOffset(settings.hijriOffset, location), location.timeZone)}</h1>
          <div>
            <p>{formatGregorianDate(now, location.timeZone)}</p>
            {located && (
              <button type="button" className="today-place" onClick={onOpenLocationModal} aria-label={t('Location: {name}. Change it', { name: tr(location.name) })}>
                <MapPin size={16} aria-hidden="true" />
                <span>
                  {tr(location.name)}
                  {location.country !== 'GPS' && `, ${tr(location.country === 'Bangladesh' ? 'BD' : location.country)}`}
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
            reason={t('Prayer times are different in every place. Noor uses your location to work out yours, and to find mosques near you.')}
          />
        )}
      </div>

      <div className={`today-columns${located ? '' : ' no-times'}`}>
        {located && (
          <PrayerDay
            settings={settings}
            prayers={prayers}
            alertPermission={alertPermission}
            alertsLate={alertsLate}
            onAllowExact={onAllowExact}
            onToggleAlert={onToggleAlert}
            onAllowAlerts={onAllowAlerts}
            onOpenSettings={onOpenSettings}
          />
        )}

        <div className="today-daily">
          <TasbihCard tasbih={tasbih} prayers={located ? prayers : []} now={now} onOpen={onOpenTasbih} />
          <HifzCard onOpen={onOpenHifz} />
        </div>

        <div className="reading">
          <section aria-labelledby="verse-title">
            <h2 id="verse-title" className="today-title">{t('Verse of the day')}</h2>
            <p className="reading-arabic" lang="ar" dir="rtl">{verse.arabic}</p>
            {english && <p>“{verse.english}”</p>}
            {bangla && <p lang="bn">“{verse.bangla}”</p>}
            <button type="button" className="today-link" onClick={() => onOpenVerse(verse.surah, verse.ayah)}>
              {reference(verse.reference)} <ChevronRight size={16} />
            </button>
          </section>
          <KhatamRule />
          <section aria-labelledby="hadith-title">
            <h2 id="hadith-title" className="today-title">{t('Hadith of the day')}</h2>
            <p className="reading-arabic is-hadith" lang="ar" dir="rtl">{hadith.arabic}</p>
            {english && <p>“{hadith.text}”</p>}
            {bangla && <p lang="bn">“{hadith.bangla}”</p>}
            <button type="button" className="today-link" onClick={() => onOpenHadith(hadith.view)}>
              {reference(hadith.source)} <ChevronRight size={16} />
            </button>
          </section>
        </div>

        <div className="today-doing">
          <TrackerCard tracker={tracker} isAhead={isAhead} onOpen={onOpenTracker} />
        </div>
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
        <Guard quiet>
          <Suspense fallback={null}>
            <NotificationTester settings={settings} />
          </Suspense>
        </Guard>
      )}
    </div>
  );
}
