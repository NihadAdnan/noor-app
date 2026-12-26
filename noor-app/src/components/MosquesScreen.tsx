import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ExternalLink, Footprints, RefreshCw } from 'lucide-react';
import { fetchNearbyMosques, formatDistance, formatWalkingLabel } from '../lib/mosqueApi';
import type { GpsPosition, MosqueItem } from '../types';
import { MosqueArtwork } from './MosqueArtwork';

interface MosquesScreenProps {
  gpsStatus: 'idle' | 'locating' | 'ready' | 'error';
  gpsError: string | null;
  gpsPosition: GpsPosition | null;
  onBack?: () => void;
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
      setError(err instanceof Error ? err.message : 'Unable to fetch nearby mosques.');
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
      ? 'Finding your exact GPS location…'
      : gpsStatus === 'error'
        ? 'Waiting for GPS location'
        : 'Walking distance from your GPS location';

  return (
    <div className="stack-md">
      {/* Minimal Header: Back + Title + Refresh Icon Only */}
      <div className="row-between">
        <div className="row" style={{ gap: 10 }}>
          {onBack && (
            <button className="btn btn-outline" style={{ padding: '7px 11px' }} onClick={onBack} aria-label="Go back">
              <ArrowLeft size={16} />
            </button>
          )}
          <div>
            <h1 className="page-title" style={{ fontSize: 22 }}>5 Nearest Mosques</h1>
            <p className="page-subtitle">{subtitle}</p>
          </div>
        </div>
        <button
          className="btn-icon"
          onClick={() => refreshWithFreshGps(true)}
          disabled={isBusy}
          aria-label="Refresh nearby mosques"
          style={{
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--primary)',
            width: 38,
            height: 38
          }}
        >
          <RefreshCw size={17} className={isBusy ? 'spin' : ''} />
        </button>
      </div>

      {fromCache && !isBusy && (
        <div className="pill pill-gold" style={{ alignSelf: 'flex-start' }}>
          Showing cached list (offline)
        </div>
      )}

      {isBusy && !hasList ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <div className="muted text-sm">
            {gpsStatus === 'locating'
              ? 'Getting your exact GPS location…'
              : 'Finding the 5 nearest mosques to you…'}
          </div>
        </div>
      ) : gpsStatus === 'error' && !hasList ? (
        <div className="card stack-sm" style={{ padding: 28, textAlign: 'center', alignItems: 'center' }}>
          <div className="text-sm" style={{ color: 'var(--danger)' }}>
            {gpsError || 'Could not get your exact GPS location. Turn on Location/GPS and try again.'}
          </div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
            <button className="btn btn-primary" onClick={() => refreshWithFreshGps(true)}>
              <RefreshCw size={14} /> Retry GPS
            </button>
            <a
              href={googleMapsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-soft"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> Open Google Maps
            </a>
          </div>
        </div>
      ) : error && !hasList ? (
        <div className="card stack-sm" style={{ padding: 28, textAlign: 'center', alignItems: 'center' }}>
          <div className="text-sm" style={{ color: 'var(--danger)' }}>{error}</div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
            <button className="btn btn-primary" onClick={() => refreshWithFreshGps(true)}>
              <RefreshCw size={14} /> Try Again
            </button>
            <a
              href={googleMapsSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="btn btn-soft"
              style={{ textDecoration: 'none' }}
            >
              <ExternalLink size={14} /> Open Google Maps
            </a>
          </div>
        </div>
      ) : mosques.length === 0 ? (
        <div className="card stack-sm" style={{ padding: 32, textAlign: 'center', alignItems: 'center' }}>
          <div className="muted text-sm">No nearby mosques found right now.</div>
          <a
            href={googleMapsSearchUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-primary"
            style={{ textDecoration: 'none', marginTop: 4 }}
          >
            <ExternalLink size={14} /> Search in Google Maps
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
                          #1 Nearest
                        </span>
                      ) : (
                        `#${idx + 1}`
                      )}
                    </span>
                  </div>

                  <div style={{ padding: '14px 16px', display: 'flex', flexDirection: 'column', gap: 10, flex: 1 }}>
                    <div>
                      <div className="fw-700" style={{ fontSize: 15, lineHeight: 1.35 }}>{m.name}</div>
                      {m.nameBn && <div className="text-xs muted" style={{ marginTop: 2 }}>{m.nameBn}</div>}
                      {m.address && <div className="text-xs faint" style={{ marginTop: 4 }}>{m.address}</div>}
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
                        style={{ padding: '6px 12px', fontSize: 12, textDecoration: 'none', flexShrink: 0 }}
                      >
                        Walk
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
              style={{ textDecoration: 'none', fontSize: 12 }}
            >
              <ExternalLink size={14} /> View all on Google Maps
            </a>
          </div>
        </div>
      )}
    </div>
  );
}
