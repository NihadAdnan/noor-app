import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, Footprints, LocateFixed, MapPin, RefreshCw, Search } from 'lucide-react';
import { fetchNearbyMosques, formatDistance, formatWalkingLabel } from '../lib/mosqueApi';
import type { AppSettings, MosqueItem } from '../types';
import { MosqueArtwork } from './MosqueArtwork';

interface MosquesScreenProps {
  settings: AppSettings;
  onBack?: () => void;
  onUseGps: () => void;
  onOpenLocationModal: () => void;
}

const RADIUS_OPTIONS = [1000, 3000, 5000, 10000];
const MAX_MOSQUES = 5;

export function MosquesScreen({
  settings,
  onBack,
  onUseGps,
  onOpenLocationModal
}: MosquesScreenProps) {
  const [radius, setRadius] = useState(3000);
  const [mosques, setMosques] = useState<MosqueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);
  const [query, setQuery] = useState('');

  const loadMosques = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetchNearbyMosques(settings.location.lat, settings.location.lng, radius, MAX_MOSQUES);
      setMosques(res.mosques.slice(0, MAX_MOSQUES));
      setFromCache(res.fromCache);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch nearby mosques.');
    } finally {
      setLoading(false);
    }
  }, [settings.location.lat, settings.location.lng, radius]);

  useEffect(() => {
    loadMosques();
  }, [loadMosques]);

  const trimmed = query.trim().toLowerCase();
  const filtered = mosques.filter(m =>
    !trimmed ||
    m.name.toLowerCase().includes(trimmed) ||
    (m.nameBn?.toLowerCase().includes(trimmed) ?? false) ||
    (m.address?.toLowerCase().includes(trimmed) ?? false)
  );

  return (
    <div className="stack-md">
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="row" style={{ gap: 10 }}>
          {onBack && (
            <button className="btn btn-outline" style={{ padding: '7px 11px' }} onClick={onBack} aria-label="Go back">
              <ArrowLeft size={16} />
            </button>
          )}
          <div>
            <h1 className="page-title" style={{ fontSize: 22 }}>5 Nearest Mosques</h1>
            <p className="page-subtitle">Ranked by walking distance via OpenStreetMap & OSRM</p>
          </div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button className="btn btn-soft" style={{ padding: '7px 12px', fontSize: 12 }} onClick={onUseGps}>
            <LocateFixed size={14} /> Use GPS
          </button>
          <button className="btn btn-outline" style={{ padding: '7px 11px' }} onClick={onOpenLocationModal} aria-label="Change city">
            <MapPin size={14} /> {settings.location.name}
          </button>
        </div>
      </div>

      {/* Radius Selector + Refresh */}
      <div className="row-between" style={{ flexWrap: 'wrap', gap: 10 }}>
        <div className="h-scroll" style={{ paddingBottom: 0 }}>
          {RADIUS_OPTIONS.map(r => (
            <button
              key={r}
              className={`pill ${radius === r ? 'pill-primary' : ''}`}
              style={{ flexShrink: 0, fontWeight: radius === r ? 700 : 500 }}
              onClick={() => setRadius(r)}
            >
              {r / 1000} km
            </button>
          ))}
        </div>
        <button className="btn btn-outline" style={{ padding: '6px 11px', fontSize: 12 }} onClick={loadMosques} disabled={loading}>
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {/* Search */}
      <div style={{ position: 'relative' }}>
        <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
        <input
          className="input-field"
          style={{ paddingLeft: 40 }}
          placeholder="Filter these 5 mosques by name or street…"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>

      {fromCache && !loading && (
        <div className="pill pill-gold" style={{ alignSelf: 'flex-start' }}>
          Showing cached mosque list (offline)
        </div>
      )}

      {loading ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <div className="muted text-sm">Calculating walking distances to the 5 nearest mosques…</div>
        </div>
      ) : error ? (
        <div className="card stack-sm" style={{ padding: 28, textAlign: 'center', alignItems: 'center' }}>
          <div className="text-sm" style={{ color: 'var(--danger)' }}>{error}</div>
          <button className="btn btn-primary" onClick={loadMosques}>
            Try Again
          </button>
        </div>
      ) : filtered.length === 0 ? (
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <div className="muted text-sm">
            No mosques found within {radius / 1000} km. Try increasing the radius above.
          </div>
        </div>
      ) : (
        <div className="grid-2" style={{ gap: 16 }}>
          {filtered.map((m, idx) => {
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
      )}
    </div>
  );
}
