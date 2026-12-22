import { useCallback, useEffect, useState } from 'react';
import { ArrowLeft, ExternalLink, LocateFixed, MapPin, RefreshCw, Search } from 'lucide-react';
import { fetchNearbyMosques, formatDistance } from '../lib/mosqueApi';
import type { AppSettings, MosqueItem } from '../types';

interface MosquesScreenProps {
  settings: AppSettings;
  onBack?: () => void;
  onUseGps: () => void;
  onOpenLocationModal: () => void;
}

const RADIUS_OPTIONS = [1000, 3000, 5000, 10000];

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
      const res = await fetchNearbyMosques(settings.location.lat, settings.location.lng, radius);
      setMosques(res.mosques);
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
            <h1 className="page-title" style={{ fontSize: 22 }}>Nearby Mosques</h1>
            <p className="page-subtitle">Sorted nearest first via OpenStreetMap</p>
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
          placeholder="Search mosque name or area…"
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
          <div className="muted text-sm">Finding mosques near {settings.location.name}…</div>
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
        <div className="stack-sm">
          <div className="text-xs muted">
            Showing {filtered.length} {filtered.length === 1 ? 'mosque' : 'mosques'} near <strong>{settings.location.name}</strong>
          </div>
          {filtered.map((m, idx) => (
            <article key={m.id} className="card row-between" style={{ padding: '14px 16px', gap: 12, flexWrap: 'wrap' }}>
              <div className="row" style={{ gap: 12, minWidth: 0, flex: '1 1 200px' }}>
                <div
                  className="tabular-nums"
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 12,
                    background: idx === 0 ? 'var(--primary)' : 'var(--primary-soft)',
                    color: idx === 0 ? 'var(--primary-text)' : 'var(--primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 13,
                    fontWeight: 700,
                    flexShrink: 0
                  }}
                >
                  #{idx + 1}
                </div>
                <div style={{ minWidth: 0 }}>
                  <div className="fw-600 text-sm" style={{ lineHeight: 1.35 }}>{m.name}</div>
                  {m.nameBn && <div className="text-xs muted" style={{ marginTop: 2 }}>{m.nameBn}</div>}
                  <div className="row" style={{ gap: 8, marginTop: 4, flexWrap: 'wrap' }}>
                    <span
                      className="tabular-nums text-xs fw-700"
                      style={{ color: idx === 0 ? 'var(--primary)' : 'var(--gold)' }}
                    >
                      {formatDistance(m.distanceKm)} away
                    </span>
                    {m.address && <span className="text-xs faint">• {m.address}</span>}
                  </div>
                </div>
              </div>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${m.lat},${m.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-soft"
                style={{ padding: '7px 12px', fontSize: 12, textDecoration: 'none', flexShrink: 0 }}
              >
                <ExternalLink size={13} /> Directions
              </a>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
