import { useEffect, useState } from 'react';
import { Compass, MapPin, Navigation } from 'lucide-react';
import { getBearingLabel, getDistanceToMakkahKm, getQiblaBearing } from '../lib/prayerUtils';
import type { AppSettings } from '../types';

interface QiblaScreenProps {
  settings: AppSettings;
  onOpenLocationModal: () => void;
}

export function QiblaScreen({ settings, onOpenLocationModal }: QiblaScreenProps) {
  const targetBearing = getQiblaBearing(settings.location);
  const distanceKm = getDistanceToMakkahKm(settings.location);
  const [heading, setHeading] = useState(Math.round(targetBearing) - 24 < 0 ? 0 : Math.round(targetBearing) - 24);
  const [sensorActive, setSensorActive] = useState(false);
  const [sensorStatus, setSensorStatus] = useState<string>('');

  useEffect(() => {
    if (!sensorActive) return;

    const handleOrientation = (event: DeviceOrientationEvent) => {
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === 'number') {
        setHeading(Math.round(webkitHeading));
      } else if (typeof event.alpha === 'number') {
        setHeading(Math.round((360 - event.alpha) % 360));
      }
    };

    window.addEventListener('deviceorientation', handleOrientation, true);
    return () => window.removeEventListener('deviceorientation', handleOrientation, true);
  }, [sensorActive]);

  const enableCompassSensor = async () => {
    const devOri = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof devOri?.requestPermission === 'function') {
      try {
        const res = await devOri.requestPermission();
        if (res === 'granted') {
          setSensorActive(true);
          setSensorStatus('Live compass sensor active');
        } else {
          setSensorStatus('Permission denied — use slider below.');
        }
      } catch {
        setSensorStatus('Compass sensor unavailable on this device.');
      }
    } else if ('DeviceOrientationEvent' in window) {
      setSensorActive(true);
      setSensorStatus('Listening for device compass (use slider on desktop).');
    } else {
      setSensorStatus('Compass sensor not supported on this browser.');
    }
  };

  const diff = ((targetBearing - heading + 540) % 360) - 180;
  const aligned = Math.abs(diff) <= 5;
  const needleRotation = targetBearing - heading;

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Qibla Direction</h1>
          <p className="page-subtitle">
            From {settings.location.name} to the Kaaba in Makkah
          </p>
        </div>
        <button className="pill" onClick={onOpenLocationModal}>
          <MapPin size={14} /> {settings.location.name}
        </button>
      </div>

      {/* Alignment Status Pill */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div
          className="pill"
          style={{
            padding: '8px 16px',
            fontSize: 13,
            fontWeight: 700,
            background: aligned ? 'var(--primary)' : 'var(--gold-soft)',
            color: aligned ? 'var(--primary-text)' : 'var(--gold)',
            borderColor: aligned ? 'var(--primary)' : 'transparent'
          }}
        >
          <Navigation size={14} />
          <span>
            {aligned
              ? 'Aligned with the Qibla'
              : diff > 0
                ? `Turn ${Math.abs(Math.round(diff))}° to the right`
                : `Turn ${Math.abs(Math.round(diff))}° to the left`}
          </span>
        </div>
      </div>

      {/* Compass Dial */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div
          className="card"
          style={{
            width: 286,
            height: 286,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 2,
            borderColor: aligned ? 'var(--primary)' : 'var(--border)',
            boxShadow: 'var(--shadow-md)'
          }}
        >
          <svg viewBox="0 0 260 260" style={{ width: '100%', height: '100%' }}>
            <circle cx="130" cy="130" r="114" fill="none" stroke="currentColor" strokeOpacity="0.12" strokeWidth="1" />
            <circle cx="130" cy="130" r="88" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" strokeDasharray="3 5" />

            {/* Cardinal Rose */}
            <g transform={`rotate(${-heading}, 130, 130)`}>
              <text x="130" y="34" textAnchor="middle" fontSize="14" fontWeight="700" fill="currentColor" opacity="0.8">N</text>
              <text x="228" y="135" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor" opacity="0.45">E</text>
              <text x="130" y="236" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor" opacity="0.45">S</text>
              <text x="32" y="135" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor" opacity="0.45">W</text>
            </g>

            {/* Qibla Pointer */}
            <g transform={`rotate(${needleRotation}, 130, 130)`}>
              <line
                x1="130"
                y1="130"
                x2="130"
                y2="52"
                stroke={aligned ? 'var(--primary)' : 'var(--gold)'}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <polygon
                points="130,30 120,52 140,52"
                fill={aligned ? 'var(--primary)' : 'var(--gold)'}
              />
              <rect x="120" y="58" width="20" height="20" rx="3" fill="#161D1B" stroke="#D4B26A" strokeWidth="1.5" />
              <line x1="121" y1="64" x2="139" y2="64" stroke="#D4B26A" strokeWidth="1.5" />
            </g>

            <circle cx="130" cy="130" r="8" fill="var(--surface)" stroke={aligned ? 'var(--primary)' : 'var(--gold)'} strokeWidth="3" />
          </svg>
        </div>
      </div>

      {/* Metrics & Controls */}
      <div className="grid-2">
        <div className="card stack-sm" style={{ padding: 18 }}>
          <div className="row-between">
            <span className="text-sm fw-600">Heading Simulator</span>
            <span className="tabular-nums fw-700" style={{ color: 'var(--primary)' }}>{heading}°</span>
          </div>
          <input
            type="range"
            min={0}
            max={359}
            value={heading}
            onChange={e => {
              setSensorActive(false);
              setHeading(Number(e.target.value));
            }}
            style={{ width: '100%', accentColor: 'var(--primary)' }}
          />
          <div className="row-between" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn btn-soft" onClick={enableCompassSensor} style={{ fontSize: 12, padding: '7px 12px' }}>
              <Compass size={14} /> {sensorActive ? 'Sensor On' : 'Use Phone Compass'}
            </button>
            <button
              className="btn btn-outline"
              onClick={() => {
                setSensorActive(false);
                setHeading(Math.round(targetBearing));
              }}
              style={{ fontSize: 12, padding: '7px 12px' }}
            >
              Auto-align ({Math.round(targetBearing)}°)
            </button>
          </div>
          {sensorStatus && <p className="text-xs muted" style={{ margin: 0 }}>{sensorStatus}</p>}
        </div>

        <div className="card" style={{ padding: 18, display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 14, alignContent: 'center' }}>
          <div style={{ textAlign: 'center', padding: 10, borderRadius: 12, background: 'var(--bg)' }}>
            <div className="text-xs muted">Qibla Bearing</div>
            <div className="tabular-nums fw-700" style={{ fontSize: 20, marginTop: 4 }}>
              {Math.round(targetBearing)}° {getBearingLabel(targetBearing)}
            </div>
          </div>
          <div style={{ textAlign: 'center', padding: 10, borderRadius: 12, background: 'var(--bg)' }}>
            <div className="text-xs muted">Distance to Makkah</div>
            <div className="tabular-nums fw-700" style={{ fontSize: 20, marginTop: 4 }}>
              {distanceKm.toLocaleString()} km
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
