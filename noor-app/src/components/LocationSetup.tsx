import { MapPin } from 'lucide-react';
import { t } from '../lib/i18n';

interface LocationSetupProps {
  isLocating: boolean;
  /** Opens the question in a popup */
  onStart: () => void;
  /** What appears here afterwards */
  what: string;
}

/** Shown instead of prayer times until we know where the user is: times for the wrong city are worse than none. */
export function LocationSetup({ isLocating, onStart, what }: LocationSetupProps) {
  return (
    <section className="hero-card location-setup" aria-labelledby="location-setup-title">
      <div className="hero-content">
        <h2 id="location-setup-title">{t('Your place is not set')}</h2>
        <p role="status">{isLocating ? t('Finding your location…') : what}</p>
        <button type="button" className="btn btn-light" onClick={onStart} disabled={isLocating}>
          <MapPin size={17} /> {t('Set my location')}
        </button>
      </div>
    </section>
  );
}
