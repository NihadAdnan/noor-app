import { useEffect, useRef, useState, type ComponentProps } from 'react';
import { ChevronRight, MapPin, MapPinOff } from 'lucide-react';
import { DAILY_HADITHS, DAILY_VERSES } from '../data/islamicData';
import type { HadithView } from '../lib/hadithApi';
import { reference, t, tr } from '../lib/i18n';
import { hasLocation } from '../lib/location';
import type { AlertPermission } from '../lib/prayerAlerts';
import { effectiveHijriOffset, formatGregorianDate, formatHijriDate } from '../lib/prayerUtils';
import { skyAt, usePrayerDay, type Sky } from '../lib/prayerDay';
import type { SalahId, Tracker } from '../lib/tracker';
import type { Tasbih } from '../lib/useTasbih';
import type { AlertId, AppSettings, GpsPosition, PrayerItem } from '../types';
import { HifzCard } from './hifz/HifzCard';
import { KhatamRule } from './Khatam';
import { LocationSetup } from './LocationSetup';
import { NearbyMosques } from './NearbyMosques';
import { PrayerDay } from './PrayerDay';
import { ShopStrip } from './Shop';
import { TasbihPill } from './TasbihPill';
import { TrackerCard } from './TrackerCard';

const SKIES: Sky[] = ['dawn', 'day', 'gold', 'dusk', 'night'];

type DayProps = Omit<ComponentProps<typeof PrayerDay>, 'day' | 'onLook'> & { onPrayerTime: () => void };

/** The sky, and what ticks every second, apart from the rest of the page */
function DayNow({ onPrayerTime, ...rest }: DayProps) {
  const { settings, prayers } = rest;
  const day = usePrayerDay(settings, prayers);
  const [looked, setLooked] = useState<number | null>(null);

  // A new period has begun: the schedule is made again
  const id = day.current?.id;
  const shown = useRef(id);
  useEffect(() => {
    if (shown.current === id) return;
    shown.current = id;
    onPrayerTime();
  }, [id, onPrayerTime]);

  const sky = skyAt(day.now, prayers);
  const other = looked === null ? sky : skyAt(looked, prayers);
  return (
    <>
      <div className="scene-art" data-sky={sky} aria-hidden="true" />
      {/* The sky of the hour that is looked at comes slowly over the one of now */}
      {SKIES.map(name => <div key={name} className={`scene-art is-other${name === other && name !== sky ? ' is-here' : ''}`} data-sky={name} aria-hidden="true" />)}
      <PrayerDay day={day} {...rest} onLook={setLooked} />
    </>
  );
}

interface TodayScreenProps {
  tracker: Tracker;
  isAhead: (id: SalahId) => boolean;
  tasbih: Tasbih;
  settings: AppSettings;
  isLocating: boolean;
  /** The phone could not be found again, so the times may be for a place that was left */
  isUnsure: boolean;
  /** Where the mosques are measured from */
  mosquePlace: GpsPosition | null;
  alertPermission: AlertPermission | null;
  prayers: PrayerItem[];
  now: Date;
  onToggleAlert: (prayerId: AlertId) => void;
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
  onUseLocation: () => void;
  onFindMosques: () => void;
}

export function TodayScreen({
  tracker,
  isAhead,
  tasbih,
  settings,
  isLocating,
  isUnsure,
  mosquePlace,
  alertPermission,
  prayers,
  now,
  onToggleAlert,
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
  onUseLocation,
  onFindMosques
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
      <div className={`scene${located ? '' : ' no-times'}`}>
        {!located && <div className="scene-art" data-sky={skyAt(now.getTime(), null)} aria-hidden="true" />}
        <header className="today-top">
          <div className="today-hello">
            <p>{t('As-salamu alaykum')}</p>
            <TasbihPill tasbih={tasbih} prayers={located ? prayers : []} now={now} onOpen={onOpenTasbih} />
          </div>
          <h1>{formatHijriDate(now, effectiveHijriOffset(settings.hijriOffset, location), location.timeZone)}</h1>
          <div className="today-where">
            <p>{formatGregorianDate(now, location.timeZone)}</p>
            {located && (
              <button type="button" className="today-place" onClick={onOpenLocationModal}>
                <MapPin size={16} aria-hidden="true" />
                <span>
                  {tr(location.name)}
                  {location.country !== 'GPS' && `, ${tr(location.country === 'Bangladesh' ? 'BD' : location.country)}`}
                  <span className="sr-only">. {t('Change location')}</span>
                </span>
              </button>
            )}
          </div>
        </header>

        {isUnsure && !isLocating && (
          <div className="place-unsure" role="status">
            <MapPinOff size={20} aria-hidden="true" />
            <p>{t('Noor could not check where you are now. These times are for {name}.', { name: location.name === 'Current Location' ? t('the last place it found') : tr(location.name) })}</p>
            <button type="button" className="btn btn-soft" onClick={onUseLocation}>{t('Check again')}</button>
          </div>
        )}
        {located ? (
          <DayNow
            settings={settings}
            prayers={prayers}
            alertPermission={alertPermission}
            onToggleAlert={onToggleAlert}
            onOpenSettings={onOpenSettings}
            onPrayerTime={onPrayerTime}
          />
        ) : (
          <LocationSetup
            isLocating={isLocating}
            onStart={onUseLocation}
            what={t('Your prayer times appear here once Noor knows where you are.')}
          />
        )}
      </div>

      <div className="today-columns">
        <div className="today-doing">
          <TrackerCard tracker={tracker} isAhead={isAhead} onOpen={onOpenTracker} />
          <HifzCard onOpen={onOpenHifz} />
          {located && (
            <NearbyMosques place={mosquePlace} isLocating={isLocating} onFind={onFindMosques} onOpenMosques={onOpenMosques} />
          )}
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
      </div>

      {/* Products from the Barakah store */}
      <ShopStrip onOpenShop={onOpenShop} />

    </div>
  );
}
