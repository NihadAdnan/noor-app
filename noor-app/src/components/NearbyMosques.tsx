import { useEffect, useState } from 'react';
import { ChevronRight, Footprints } from 'lucide-react';
import { t } from '../lib/i18n';
import { fetchNearbyMosques, formatDistance, formatWalkingLabel, mosqueName } from '../lib/mosqueApi';
import type { GpsPosition, MosqueItem } from '../types';

interface NearbyMosquesProps {
  gpsStatus: 'idle' | 'locating' | 'ready' | 'error';
  gpsError: string | null;
  gpsPosition: GpsPosition | null;
  onRetryGps: () => void;
  onOpenMosques: () => void;
}

/** The three nearest mosques, for the Today screen. */
export function NearbyMosques({ gpsStatus, gpsError, gpsPosition, onRetryGps, onOpenMosques }: NearbyMosquesProps) {
  /** null = still looking */
  const [mosques, setMosques] = useState<MosqueItem[] | null>(null);

  useEffect(() => {
    if (gpsStatus !== 'ready' || !gpsPosition) return;
    let active = true;
    // Same request (and cache entry) as the Mosques screen, so opening it costs nothing extra.
    // It waits for the real walking routes: this is far down the page, and the order must not jump.
    fetchNearbyMosques(gpsPosition.lat, gpsPosition.lng, 5, { settled: true })
      .then(({ mosques: list }) => {
        if (active) setMosques(list.slice(0, 3));
      })
      .catch(() => {
        if (active) setMosques([]);
      });
    return () => {
      active = false;
    };
  }, [gpsStatus, gpsPosition]);

  const noGps = gpsStatus === 'idle' || gpsStatus === 'error';
  return (
    <section className="card near" aria-labelledby="near-title">
      <div className="today-head">
        <h2 id="near-title" className="today-title">{t('Nearest mosques')}</h2>
        {!noGps && (
          <button type="button" className="today-link" onClick={onOpenMosques}>
            {t('View top 5')} <ChevronRight size={16} />
          </button>
        )}
      </div>
      {noGps ? (
        <div className="near-empty">
          <p>{gpsError ?? t('Use your location to see the mosques within walking distance.')}</p>
          <button type="button" className="btn btn-soft" onClick={onRetryGps}>
            {gpsStatus === 'error' ? t('Try again') : t('Use my location')}
          </button>
        </div>
      ) : gpsStatus === 'locating' || mosques === null ? (
        <p className="near-empty" role="status">{t('Finding mosques near you…')}</p>
      ) : mosques.length === 0 ? (
        <p className="near-empty">{t('No mosques loaded. Check your internet connection, then open the top 5.')}</p>
      ) : (
        <ol className="near-list">
          {mosques.map(m => (
            <li key={m.id}>
              <div>
                <span className="near-name" dir="auto">{mosqueName(m)}</span>
                <span className="near-walk tabular-nums">
                  {m.isEstimatedWalk
                    ? t('About {distance}, {walk}', { distance: formatDistance(m.walkingDistanceKm ?? m.distanceKm), walk: formatWalkingLabel(m) })
                    : `${formatDistance(m.walkingDistanceKm ?? m.distanceKm)}, ${formatWalkingLabel(m)}`}
                </span>
              </div>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}&travelmode=walking`}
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
      )}
    </section>
  );
}
