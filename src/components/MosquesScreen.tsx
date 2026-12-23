import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, Footprints, RefreshCw } from 'lucide-react';
import { fetchNearbyMosques, formatDistance, formatWalkingLabel } from '../lib/mosqueApi';
import type { AppSettings, CityLocation, MosqueItem } from '../types';
import { MosqueArtwork } from './MosqueArtwork';

interface MosquesScreenProps {
  settings: AppSettings;
  onBack?: () => void;
  onUpdateLocation?: (city: CityLocation) => void;
}

const MAX_MOSQUES = 5;

export function MosquesScreen({
  settings,
  onBack,
  onUpdateLocation
}: MosquesScreenProps) {
  const [mosques, setMosques] = useState<MosqueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [activeCoords, setActiveCoords] = useState<{ lat: number; lng: number }>({
    lat: settings.location.lat,
    lng: settings.location.lng
  });

  const getCurrentCoords = useCallback((): Promise<{ lat: number; lng: number }> => {
    return new Promise(resolve => {
      if (!('geolocation' in navigator)) {
        resolve({ lat: settings.location.lat, lng: settings.location.lng });
        return;
      }
      navigator.geolocation.getCurrentPosition(
        pos => {
          const lat = Number(pos.coords.latitude.toFixed(5));
          const lng = Number(pos.coords.longitude.toFixed(5));
          if (onUpdateLocation) {
            onUpdateLocation({ name: 'Current Location', country: 'GPS', lat, lng });
          }
          resolve({ lat, lng });
        },
        () => {
          resolve({ lat: settings.location.lat, lng: settings.location.lng });
        },
        { enableHighAccuracy: true, timeout: 7000, maximumAge: 60000 }
      );
    });
  }, [settings.location.lat, settings.location.lng, onUpdateLocation]);

  const loadMosques = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const coords = await getCurrentCoords();
      setActiveCoords(coords);
      const res = await fetchNearbyMosques(coords.lat, coords.lng, 5000, MAX_MOSQUES);
      setMosques(res.mosques.slice(0, MAX_MOSQUES));
      setFromCache(res.fromCache);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch nearby mosques.');
    } finally {
      setLoading(false);
    }
  }, [getCurrentCoords]);

  useEffect(() => {
    loadMosques();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const googleMapsSearchUrl = `https://www.google.com/maps/search/mosque/@${activeCoords.lat},${activeCoords.lng},15z`;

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
            <p className="page-subtitle">Walking distance from your current GPS</p>
          </div>
        </div>
        <button
          className="btn-icon"
          onClick={loadMosques}
          disabled={loading}
          aria-label="Refresh nearby mosques"
          style={{
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            color: 'var(--primary)',
            width: 38,
            height: 38
          }}
        >
          <RefreshCw size={17} className={loading ? 'spin' : ''} />
        </button>
      </div>

      {fromCache && !loading && (
        <div className="pill pill-gold" style={{ alignSelf: 'flex-start' }}>
          Showing cached list (offline)
        </div>
      )}

      {loading ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <div className="muted text-sm">Finding the 5 nearest mosques to you…</div>
        </div>
      ) : error ? (
        <div className="card stack-sm" style={{ padding: 28, textAlign: 'center', alignItems: 'center' }}>
          <div className="text-sm" style={{ color: 'var(--danger)' }}>{error}</div>
          <div className="row" style={{ gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 6 }}>
            <button className="btn btn-primary" onClick={loadMosques}>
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
                        background: idx === 0 ? 'rgba(15, 92, 77, 0.92)' : 'rgba(13, 23, 21, 0.72)',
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

          {/* Direct Google Maps shortcut */}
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
