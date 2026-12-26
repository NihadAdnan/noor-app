import { LocateFixed, MapPin } from 'lucide-react';
import { t } from '../lib/i18n';

interface LocationSetupProps {
  gpsStatus: 'idle' | 'locating' | 'ready' | 'error';
  onUseGps: () => void;
  onChooseCity: () => void;
  /** Why this page needs it */
  reason: string;
}

/** Shown instead of prayer times until we know where the user is: times for the wrong city are worse than none. */
export function LocationSetup({ gpsStatus, onUseGps, onChooseCity, reason }: LocationSetupProps) {
  const locating = gpsStatus === 'locating';
  const failed = gpsStatus === 'error';
  const gps = (
    <button type="button" className={`btn ${failed ? 'btn-ghost' : 'btn-light'}`} onClick={onUseGps} disabled={locating}>
      <LocateFixed size={17} /> {locating ? t('Finding your location…') : failed ? t('Try my location again') : t('Use my location')}
    </button>
  );
  const city = (
    <button type="button" className={`btn ${failed ? 'btn-light' : 'btn-ghost'}`} onClick={onChooseCity}>
      <MapPin size={17} /> {t('Choose a city')}
    </button>
  );
  return (
    <section className="hero-card location-setup" aria-labelledby="location-setup-title">
      <div className="hero-content">
        <h2 id="location-setup-title">{t('Where are you?')}</h2>
        <p role="status">
          {failed
            ? t('Noor could not get your location. Choose your city, or allow location for Noor in your phone settings and try again.')
            : reason}
        </p>
        <div className="location-setup-actions">
          {failed ? <>{city}{gps}</> : <>{gps}{city}</>}
        </div>
      </div>
    </section>
  );
}
