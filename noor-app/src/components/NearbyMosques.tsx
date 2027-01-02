import { ChevronRight, Footprints } from 'lucide-react';
import { t } from '../lib/i18n';
import { directionsUrl, mosqueName, mosqueWay } from '../lib/mosqueApi';
import { useMosques } from '../lib/useMosques';
import type { GpsPosition } from '../types';

interface NearbyMosquesProps {
  /** Where to measure from; null = not known exactly */
  place: GpsPosition | null;
  isLocating: boolean;
  /** Opens the question for the location in a popup */
  onFind: () => void;
  onOpenMosques: () => void;
}

/** The three nearest mosques, for the Today screen. */
export function NearbyMosques({ place, isLocating, onFind, onOpenMosques }: NearbyMosquesProps) {
  // The same list as on the Mosques page, so opening that one costs nothing extra
  const { mosques, state } = useMosques(place);
  return (
    <section className="card near" aria-labelledby="near-title">
      <div className="today-head">
        <h2 id="near-title" className="today-title">{t('Nearest mosques')}</h2>
        {mosques.length > 0 && (
          <button type="button" className="today-link" onClick={onOpenMosques}>
            {t('View all {count}', { count: mosques.length })} <ChevronRight size={16} />
          </button>
        )}
      </div>
      {mosques.length > 0 ? (
        <ol className="near-list">
          {mosques.slice(0, 3).map(m => (
            <li key={m.id}>
              <div>
                <span className="near-name" dir="auto">{mosqueName(m)}</span>
                <span className="near-walk tabular-nums">{mosqueWay(m)}</span>
              </div>
              <a
                href={directionsUrl(m)}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-soft"
                aria-label={t('Walking directions to {name}', { name: mosqueName(m) })}
              >
                <Footprints size={16} /> {t('Directions')}
              </a>
            </li>
          ))}
        </ol>
      ) : !place && !isLocating ? (
        <div className="near-empty">
          <p>{t('Noor measures from the exact place where you stand.')}</p>
          <button type="button" className="btn btn-soft" onClick={onFind}>{t('Find mosques near me')}</button>
        </div>
      ) : !place || state === 'loading' ? (
        <p className="near-empty" role="status">{t('Finding mosques near you…')}</p>
      ) : (
        <div className="near-empty">
          <p>{state === 'failed' ? t('The mosques could not be loaded. Check your internet.') : t('The map shows no mosque within 20 km.')}</p>
          <button type="button" className="btn btn-soft" onClick={onOpenMosques}>{t('Open the list')}</button>
        </div>
      )}
    </section>
  );
}
