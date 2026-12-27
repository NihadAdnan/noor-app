import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Footprints, RefreshCw } from 'lucide-react';
import { digits, isBangla, t } from '../lib/i18n';
import { fetchNearbyMosques, formatDistance, formatWalkingLabel, mosqueName } from '../lib/mosqueApi';
import type { GpsPosition, MosqueItem } from '../types';
import { MosqueArtwork } from './MosqueArtwork';
import { PageTop } from './PageTop';
import { Skeleton } from './ui';

interface MosquesScreenProps {
  gpsStatus: 'idle' | 'locating' | 'ready' | 'error';
  gpsError: string | null;
  gpsPosition: GpsPosition | null;
  onBack: () => void;
  onRequestFreshGps: () => Promise<GpsPosition | null>;
}

const MAX_MOSQUES = 5;

export function MosquesScreen({
  gpsStatus,
  gpsError,
  gpsPosition,
  onBack,
  onRequestFreshGps
}: MosquesScreenProps) {
  const [mosques, setMosques] = useState<MosqueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [activeCoords, setActiveCoords] = useState<{ lat: number; lng: number } | null>(null);

  const requestId = useRef(0);
  const shownFor = useRef<{ lat: number; lng: number } | null>(null);

  const loadForCoords = useCallback(async (lat: number, lng: number, force = false) => {
    const id = ++requestId.current;
    setLoading(true);
    setError(null);
    setActiveCoords({ lat, lng });
    try {
      const res = await fetchNearbyMosques(lat, lng, MAX_MOSQUES, {
        force,
        // Real walking distances (or a refreshed old list) arrive a moment later
        onUpdate: list => {
          if (requestId.current === id && list.length > 0) setMosques(list.slice(0, MAX_MOSQUES));
        }
      });
      if (requestId.current !== id) return;
      setMosques(res.mosques.slice(0, MAX_MOSQUES));
      setFromCache(res.fromCache);
      shownFor.current = { lat, lng };
    } catch (err) {
      if (requestId.current !== id) return;
      setError(err instanceof Error ? err.message : t('Unable to fetch nearby mosques.'));
    } finally {
      if (requestId.current === id) setLoading(false);
    }
  }, []);

  const refreshWithFreshGps = useCallback(
    async (force: boolean) => {
      setError(null);
      const fresh = await onRequestFreshGps();
      if (!fresh) {
        if (!shownFor.current) setMosques([]);
        return;
      }
      const prev = shownFor.current;
      // Same ~100 m spot and nothing forced: the list on screen is already right
      if (!force && prev && Math.abs(prev.lat - fresh.lat) < 0.001 && Math.abs(prev.lng - fresh.lng) < 0.001) return;
      await loadForCoords(fresh.lat, fresh.lng, force);
    },
    [onRequestFreshGps, loadForCoords]
  );

  // Show mosques for the position we already know right away (usually from the cache), while a
  // fresh GPS fix is taken in the background; the list only reloads if the phone has moved.
  // The Refresh button skips the cache.
  useEffect(() => {
    if (gpsPosition) loadForCoords(gpsPosition.lat, gpsPosition.lng);
    refreshWithFreshGps(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const hasList = mosques.length > 0;
  const isBusy = loading || gpsStatus === 'locating';
  const displayCoords = activeCoords ?? gpsPosition;
  const googleMapsSearchUrl = displayCoords
    ? `https://www.google.com/maps/search/mosque/@${displayCoords.lat},${displayCoords.lng},15z`
    : 'https://www.google.com/maps/search/mosque/';

  const subtitle =
    gpsStatus === 'locating' && !hasList
      ? t('Finding your location…')
      : gpsStatus === 'error'
        ? t('Your location is not known yet')
        : t('Walking distance from where you are');

  return (
    <div className="stack-md">
      <PageTop
        art="mosques"
        title={t('5 Nearest Mosques')}
        sub={subtitle}
        onBack={onBack}
        action={
          <button className="btn btn-outline btn-back" onClick={() => refreshWithFreshGps(true)} disabled={isBusy} aria-label={t('Refresh nearby mosques')}>
            <RefreshCw size={18} className={isBusy ? 'spin' : ''} />
          </button>
        }
      />

      {fromCache && !isBusy && (
        <p className="notice">{t('You are offline. This list was saved earlier.')}</p>
      )}

      {isBusy && !hasList ? (
        <Skeleton rows={4} height={230} className="grid-2" />
      ) : gpsStatus === 'error' && !hasList ? (
        <div className="card stack-sm" style={{ padding: 28, textAlign: 'center', alignItems: 'center' }}>
          <div className="text-sm" style={{ color: 'var(--danger)' }}>
            {gpsError || t('Noor could not get your location. Turn on location on your phone and try again.')}
          </div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
            <button className="btn btn-primary" onClick={() => refreshWithFreshGps(true)}>
              <RefreshCw size={14} /> {t('Try again')}
            </button>
            <a
              href={googleMapsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-soft"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> {t('Open Google Maps')}
            </a>
          </div>
        </div>
      ) : error && !hasList ? (
        <div className="card stack-sm" style={{ padding: 28, textAlign: 'center', alignItems: 'center' }}>
          <div className="text-sm" style={{ color: 'var(--danger)' }}>{error}</div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
            <button className="btn btn-primary" onClick={() => refreshWithFreshGps(true)}>
              <RefreshCw size={14} /> {t('Try again')}
            </button>
            <a
              href={googleMapsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-soft"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> {t('Open Google Maps')}
            </a>
          </div>
        </div>
      ) : mosques.length === 0 ? (
        <div className="card stack-sm" style={{ padding: 32, textAlign: 'center', alignItems: 'center' }}>
          <div className="muted text-sm">{t('No nearby mosques found right now.')}</div>
          <a
            href={googleMapsSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
            style={{ textDecoration: 'none', marginTop: 4 }}
          >
            <ExternalLink size={14} /> {t('Search in Google Maps')}
          </a>
        </div>
      ) : (
        <div className="stack-md">
          <div className="grid-2" style={{ gap: 16 }}>
            {mosques.map((m, idx) => {
              const walkKm = m.walkingDistanceKm ?? m.distanceKm;
              return (
                <article
                  key={m.id}
                  className={`card mosque-card mosque-card-delay-${idx % 5}`}
                  style={{ display: 'flex', flexDirection: 'column' }}
                >
                  <div style={{ position: 'relative' }}>
                    <MosqueArtwork index={idx} name={m.name} imageUrl={m.imageUrl} />
                    <span
                      className="tabular-nums"
                      style={{
                        position: 'absolute',
                        top: 10,
                        left: 10,
                        padding: '4px 10px',
                        borderRadius: 999,
                        fontSize: 11,
                        fontWeight: 700,
                        background: idx === 0 ? 'rgba(65, 78, 158, 0.94)' : 'rgba(14, 17, 32, 0.72)',
                        color: '#FFFFFF',
                        border: '1px solid rgba(255,255,255,0.22)'
                      }}
                    >
                      {idx === 0 ? (
                        <span className="nearest-beacon">
                          <span className="nearest-beacon-dot" />
                          {t('Nearest')}
                        </span>
                      ) : (
                        digits(idx + 1)
                      )}
                    </span>
                  </div>

                  <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                    <div>
                      <h2 className="fw-700" style={{ margin: 0, fontSize: 15, lineHeight: 1.35 }}>{mosqueName(m)}</h2>
                      {m.nameBn && <div className="text-xs muted" style={{ marginTop: 2 }}>{isBangla() ? m.name : m.nameBn}</div>}
                      {m.address && <div className="text-xs muted" style={{ marginTop: 4 }}>{m.address}</div>}
                    </div>

                    <div className="row-between" style={{ marginTop: 'auto', paddingTop: 10, borderTop: '1px solid var(--border-subtle)', gap: 8 }}>
                      <div className="row" style={{ gap: 6 }}>
                        <Footprints size={15} color={idx === 0 ? 'var(--primary)' : 'var(--gold)'} />
                        <span className="text-xs tabular-nums fw-700" style={{ color: idx === 0 ? 'var(--primary)' : 'var(--text)' }}>
                          {formatDistance(walkKm)}
                        </span>
                        <span className="text-xs muted tabular-nums">
                          • {m.isEstimatedWalk ? '~' : ''}{formatWalkingLabel(m)}
                        </span>
                      </div>
                      <a
                        href={`https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}&travelmode=walking`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn btn-primary"
                        style={{ textDecoration: 'none', flexShrink: 0 }}
                        aria-label={t('Walking directions to {name}', { name: mosqueName(m) })}
                      >
                        {t('Directions')}
                      </a>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <div style={{ display: 'flex', justifyContent: 'center', paddingTop: 4 }}>
            <a
              href={googleMapsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-outline"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> {t('View all on Google Maps')}
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
