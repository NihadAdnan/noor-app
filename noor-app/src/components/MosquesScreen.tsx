import { useEffect, useRef } from 'react';
import { ExternalLink, Footprints, LocateFixed, MapPin, RefreshCw } from 'lucide-react';
import { digits, t } from '../lib/i18n';
import { directionsUrl, formatDistance, mosqueName, mosqueWay } from '../lib/mosqueApi';
import { useMosques } from '../lib/useMosques';
import type { GpsPosition } from '../types';
import { Skeleton, PageTitle } from './ui';

interface MosquesScreenProps {
  /** Where to measure from; null = not known exactly. accuracy 0 = a place the user picked by name. */
  place: GpsPosition | null;
  isLocating: boolean;
  onBack: () => void;
  /** Finds the phone; asks and explains in popups */
  onFind: () => Promise<unknown>;
  onChooseArea: () => void;
}

export function MosquesScreen({ place, isLocating, onBack, onFind, onChooseArea }: MosquesScreenProps) {
  const { mosques, from, state, reload } = useMosques(place);
  const isBusy = isLocating || (!!place && state === 'loading');

  // This page is of no use without the location, so it asks at once
  const start = useRef({ place, isLocating, onFind });
  useEffect(() => {
    const { place: known, isLocating: isSearching, onFind: find } = start.current;
    if (!known && !isSearching) void find();
    start.current.isLocating = true;
  }, []);

  const mapUrl = place ? `https://www.google.com/maps/search/mosque/@${place.lat},${place.lng},16z` : 'https://www.google.com/maps/search/mosque/';
  const onGoogle = (
    <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-outline" style={{ textDecoration: 'none' }}>
      <ExternalLink size={16} /> {t('View all on Google Maps')}
    </a>
  );

  const sub = isLocating
    ? t('Finding your location…')
    : !place
      ? t('Measured from the exact place where you stand')
      : place.accuracy === 0
        ? t('Measured from the place you chose')
        : t('Measured from where you are, right to about {distance}', { distance: formatDistance(place.accuracy / 1000) });

  return (
    <div className="stack-md">
      <PageTitle
        title={mosques.length > 1 ? t('{count} nearest mosques', { count: mosques.length }) : t('Nearest mosques')}
        sub={sub}
        onBack={onBack}
        action={
          <button
            type="button"
            className="btn btn-outline btn-back"
            onClick={() => {
              if (place) reload();
              void onFind();
            }}
            disabled={isBusy}
            aria-label={t('Refresh nearby mosques')}
          >
            <RefreshCw size={18} className={isBusy ? 'spin' : ''} />
          </button>
        }
      />

      {from === 'saved' && <p className="notice">{t('You are offline. This list was saved earlier.')}</p>}
      {from === 'partial' && <p className="notice">{t('The main map service did not answer, so a nearer mosque may be missing. Refresh in a moment.')}</p>}

      {isBusy && mosques.length === 0 ? (
        <Skeleton rows={6} height={92} />
      ) : mosques.length > 0 ? (
        <>
          <ol className="card mosque-list">
            {mosques.map((m, idx) => (
              <li key={m.id}>
                <span className="mosque-rank tabular-nums" aria-hidden="true">{digits(idx + 1)}</span>
                <div className="mosque-text">
                  <h2 dir="auto">{mosqueName(m)}</h2>
                  {m.address && <p>{m.address}</p>}
                  <p className="mosque-walk tabular-nums">
                    {mosqueWay(m)}
                    {' '}{idx === 0 && <span className="mosque-nearest">{t('Nearest')}</span>}
                  </p>
                </div>
                <a
                  href={directionsUrl(m)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-soft"
                  aria-label={t('Walking directions to {name}', { name: mosqueName(m) })}
                >
                  <Footprints size={16} aria-hidden="true" /> {t('Directions')}
                </a>
              </li>
            ))}
          </ol>
          <div className="mosque-more">
            {onGoogle}
            <p>{t('Distances are in a straight line. The mosques come from OpenStreetMap, where a new or small one can be missing.')}</p>
          </div>
        </>
      ) : (
        <div className="card mosque-none">
          <p>
            {!place
              ? t('Noor measures from the exact place where you stand.')
              : state === 'failed'
                ? t('The mosques could not be loaded. Check your internet.')
                : t('The map shows no mosque within 20 km.')}
          </p>
          <div>
            {place ? (
              <button type="button" className="btn btn-primary" onClick={reload}><RefreshCw size={16} /> {t('Try again')}</button>
            ) : (
              <>
                <button type="button" className="btn btn-primary" onClick={() => void onFind()}><LocateFixed size={16} /> {t('Use my location')}</button>
                <button type="button" className="btn btn-soft" onClick={onChooseArea}><MapPin size={16} /> {t('Choose my area')}</button>
              </>
            )}
            {onGoogle}
          </div>
        </div>
      )}
    </div>
  );
}
