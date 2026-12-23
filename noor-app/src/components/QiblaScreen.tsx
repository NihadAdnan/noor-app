import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, MapPin, Navigation } from 'lucide-react';
import { getBearingLabel, getDistanceToMakkahKm, getMagneticDeclination, getQiblaBearing } from '../lib/prayerUtils';
import type { AppSettings } from '../types';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { ShopPromo } from './Shop';

// Local Android plugin (android/.../NoorCompassPlugin.java)
const NoorCompass = registerPlugin<{ setActive(options: { active: boolean }): Promise<{ active: boolean }> }>('NoorCompass');

interface QiblaScreenProps {
  settings: AppSettings;
  onOpenLocationModal: () => void;
}

export function QiblaScreen({ settings, onOpenLocationModal }: QiblaScreenProps) {
  const targetBearing = getQiblaBearing(settings.location);
  const distanceKm = getDistanceToMakkahKm(settings.location);

  const [heading, setHeading] = useState<number>(0);
  const [sensorSource, setSensorSource] = useState<'native' | 'web' | 'needs-permission' | 'waiting'>('waiting');
  const smoothedRef = useRef<number | null>(null);
  const wasAlignedRef = useRef<boolean>(false);
  const iosHandlerRef = useRef<((event: DeviceOrientationEvent) => void) | null>(null);

  // Phone compasses point to MAGNETIC north, but the Qibla bearing is from TRUE north.
  // Adding the local declination (World Magnetic Model) puts both on the same reference.
  const declination = useMemo(() => getMagneticDeclination(settings.location), [settings.location]);
  const declinationRef = useRef(declination);
  useEffect(() => {
    declinationRef.current = declination;
  }, [declination]);

  const applyHeading = (magneticDeg: number, source: 'native' | 'web') => {
    const rawDeg = magneticDeg + declinationRef.current;
    const normalized = ((rawDeg % 360) + 360) % 360;
    if (smoothedRef.current === null) {
      smoothedRef.current = normalized;
    } else {
      const delta = ((normalized - smoothedRef.current + 540) % 360) - 180;
      // Shorter smoothing factor for native (already smoothed in Java) vs web
      const factor = source === 'native' ? 0.45 : 0.22;
      smoothedRef.current = (smoothedRef.current + delta * factor + 360) % 360;
    }
    setHeading(smoothedRef.current);
    setSensorSource(source);
  };

  // The Android app only runs its compass sensors while this screen is open (saves battery).
  useEffect(() => {
    if (Capacitor.getPlatform() !== 'android') return;
    void NoorCompass.setActive({ active: true }).catch(() => undefined);
    return () => {
      void NoorCompass.setActive({ active: false }).catch(() => undefined);
    };
  }, []);

  useEffect(() => {
    // 1. Native Android hardware compass bridge (MainActivity SensorManager)
    const onNativeCompass = (e: Event) => {
      const detail = (e as CustomEvent<{ heading?: number }>).detail;
      if (typeof detail?.heading === 'number' && !Number.isNaN(detail.heading)) {
        applyHeading(detail.heading, 'native');
      }
    };
    window.addEventListener('noor-compass', onNativeCompass);

    // If native bridge already fired before mounting, mark active immediately
    if ((window as Window & { __NOOR_NATIVE_COMPASS__?: boolean }).__NOOR_NATIVE_COMPASS__) {
      setSensorSource('native');
    }

    // 2. Fallback to browser absolute/standard DeviceOrientation events
    const onDeviceOrientation = (event: DeviceOrientationEvent) => {
      if ((window as Window & { __NOOR_NATIVE_COMPASS__?: boolean }).__NOOR_NATIVE_COMPASS__) return;
      const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
      if (typeof webkitHeading === 'number' && !Number.isNaN(webkitHeading)) {
        applyHeading(webkitHeading, 'web');
      } else if (typeof event.alpha === 'number' && !Number.isNaN(event.alpha)) {
        applyHeading((360 - event.alpha) % 360, 'web');
      }
    };

    const devOri = typeof DeviceOrientationEvent !== 'undefined'
      ? (DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<'granted' | 'denied'> })
      : null;

    if (
      typeof devOri?.requestPermission === 'function' &&
      !(window as Window & { __NOOR_NATIVE_COMPASS__?: boolean }).__NOOR_NATIVE_COMPASS__
    ) {
      setSensorSource('needs-permission');
    } else if (typeof window !== 'undefined' && 'DeviceOrientationEvent' in window) {
      window.addEventListener('deviceorientationabsolute' as keyof WindowEventMap, onDeviceOrientation as EventListener, true);
      window.addEventListener('deviceorientation', onDeviceOrientation, true);
    }

    return () => {
      if (iosHandlerRef.current) {
        window.removeEventListener('deviceorientation', iosHandlerRef.current, true);
        iosHandlerRef.current = null;
      }
      window.removeEventListener('noor-compass', onNativeCompass);
      window.removeEventListener('deviceorientationabsolute' as keyof WindowEventMap, onDeviceOrientation as EventListener, true);
      window.removeEventListener('deviceorientation', onDeviceOrientation, true);
    };
  }, []);

  const requestIosPermission = async () => {
    const devOri = DeviceOrientationEvent as unknown as {
      requestPermission?: () => Promise<'granted' | 'denied'>;
    };
    if (typeof devOri?.requestPermission !== 'function') return;
    try {
      const res = await devOri.requestPermission();
      if (res === 'granted') {
        const handler = (event: DeviceOrientationEvent) => {
          const webkitHeading = (event as DeviceOrientationEvent & { webkitCompassHeading?: number }).webkitCompassHeading;
          if (typeof webkitHeading === 'number') {
            applyHeading(webkitHeading, 'web');
          } else if (typeof event.alpha === 'number') {
            applyHeading((360 - event.alpha) % 360, 'web');
          }
        };
        if (iosHandlerRef.current) {
          window.removeEventListener('deviceorientation', iosHandlerRef.current, true);
        }
        iosHandlerRef.current = handler;
        window.addEventListener('deviceorientation', handler, true);
        setSensorSource('web');
      }
    } catch {
      setSensorSource('waiting');
    }
  };

  const diff = ((targetBearing - heading + 540) % 360) - 180;
  const aligned = Math.abs(diff) <= 5 && sensorSource !== 'waiting' && sensorSource !== 'needs-permission';
  const needleRotation = targetBearing - heading;

  // Gentle haptic click once when user rotates into Qibla alignment
  useEffect(() => {
    if (aligned && !wasAlignedRef.current) {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate(25);
      }
    }
    wasAlignedRef.current = aligned;
  }, [aligned]);

  // Precompute compass dial tick marks (every 5°, major every 30°)
  const ticks = useMemo(() => {
    const arr: Array<{ angle: number; major: boolean }> = [];
    for (let a = 0; a < 360; a += 5) {
      arr.push({ angle: a, major: a % 30 === 0 });
    }
    return arr;
  }, []);

  const statusText =
    sensorSource === 'needs-permission'
      ? 'Tap below to enable compass'
      : sensorSource === 'waiting'
        ? 'Starting live compass sensor…'
        : aligned
          ? 'Aligned with the Qibla'
          : diff > 0
            ? `Turn ${Math.abs(Math.round(diff))}° right`
            : `Turn ${Math.abs(Math.round(diff))}° left`;

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Qibla Compass</h1>
          <p className="page-subtitle">
            {settings.location.name} → Kaaba, Makkah
          </p>
        </div>
        <button className="pill" onClick={onOpenLocationModal}>
          <MapPin size={14} /> {settings.location.name}
        </button>
      </div>

      {/* Live Alignment Status Pill */}
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        <div
          className="pill"
          style={{
            padding: '9px 18px',
            fontSize: 13,
            fontWeight: 700,
            transition: 'background 0.2s ease, color 0.2s ease',
            background: aligned ? 'var(--primary)' : 'var(--gold-soft)',
            color: aligned ? 'var(--primary-text)' : 'var(--gold)',
            borderColor: aligned ? 'var(--primary)' : 'transparent'
          }}
        >
          <Navigation size={14} />
          <span>{statusText}</span>
        </div>
      </div>

      {sensorSource === 'needs-permission' && (
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <button className="btn btn-primary" onClick={requestIosPermission}>
            <Compass size={16} /> Enable Compass
          </button>
        </div>
      )}

      {/* Real-time Hardware Compass Dial */}
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 10 }}>
        {/* Fixed top notch showing where the phone is pointing */}
        <div
          aria-hidden="true"
          style={{
            width: 0,
            height: 0,
            borderLeft: '8px solid transparent',
            borderRight: '8px solid transparent',
            borderTop: `12px solid ${aligned ? 'var(--primary)' : 'var(--gold)'}`,
            marginBottom: -4,
            transition: 'border-top-color 0.2s ease'
          }}
        />

        <div
          className="card"
          style={{
            width: 300,
            height: 300,
            borderRadius: '50%',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderWidth: 2.5,
            borderColor: aligned ? 'var(--primary)' : 'var(--border)',
            boxShadow: aligned
              ? '0 0 0 6px var(--primary-soft), var(--shadow-md)'
              : 'var(--shadow-md)',
            transition: 'border-color 0.2s ease, box-shadow 0.25s ease'
          }}
        >
          <svg viewBox="0 0 280 280" style={{ width: '100%', height: '100%' }}>
            <circle cx="140" cy="140" r="126" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
            <circle cx="140" cy="140" r="96" fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="1" strokeDasharray="3 5" />

            {/* Rotating Compass Rose (North + Degree Ticks) */}
            <g transform={`rotate(${-heading}, 140, 140)`}>
              {ticks.map(t => (
                <line
                  key={t.angle}
                  x1="140"
                  y1={t.major ? '18' : '22'}
                  x2="140"
                  y2={t.major ? '30' : '27'}
                  stroke="currentColor"
                  strokeOpacity={t.angle === 0 ? 0.95 : t.major ? 0.55 : 0.22}
                  strokeWidth={t.angle === 0 ? 2.5 : t.major ? 1.8 : 1}
                  transform={`rotate(${t.angle}, 140, 140)`}
                />
              ))}

              <text x="140" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="#D9534F">N</text>
              <text x="234" y="145" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor" opacity="0.55">E</text>
              <text x="140" y="242" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor" opacity="0.55">S</text>
              <text x="46" y="145" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor" opacity="0.55">W</text>
            </g>

            {/* Qibla Pointer Needle + Kaaba Badge */}
            <g transform={`rotate(${needleRotation}, 140, 140)`}>
              <line
                x1="140"
                y1="140"
                x2="140"
                y2="58"
                stroke={aligned ? 'var(--primary)' : 'var(--gold)'}
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <polygon
                points="140,34 130,58 150,58"
                fill={aligned ? 'var(--primary)' : 'var(--gold)'}
              />
              {/* Kaaba icon */}
              <rect x="129" y="64" width="22" height="22" rx="3.5" fill="#161D1B" stroke="#E8C97F" strokeWidth="1.8" />
              <line x1="130" y1="71" x2="150" y2="71" stroke="#E8C97F" strokeWidth="2" />
            </g>

            {/* Center Pivot */}
            <circle cx="140" cy="140" r="9" fill="var(--surface)" stroke={aligned ? 'var(--primary)' : 'var(--gold)'} strokeWidth="3.2" />
          </svg>
        </div>

        <p className="text-xs faint" style={{ margin: '4px 0 0', textAlign: 'center' }}>
          Hold phone flat • Move in a figure-8 to calibrate if compass feels off
        </p>
        <p className="text-xs faint" style={{ margin: 0, textAlign: 'center' }}>
          True north • corrected for {Math.abs(declination).toFixed(1)}° magnetic declination {declination >= 0 ? 'E' : 'W'}
        </p>
      </div>

      <ShopPromo
        category="prayer-essentials"
        title="Prayer mats & travel mats"
        subtitle="Padded velvet, pocket mats with compass"
        placement="qibla"
      />

      {/* Clean Compass Metrics */}
      <div
        className="card"
        style={{
          padding: 16,
          display: 'grid',
          gridTemplateColumns: 'repeat(3, 1fr)',
          gap: 10
        }}
      >
        <div style={{ textAlign: 'center', padding: '10px 6px', borderRadius: 12, background: 'var(--bg)' }}>
          <div className="text-xs muted">Heading</div>
          <div className="tabular-nums fw-700" style={{ fontSize: 18, marginTop: 4 }}>
            {sensorSource === 'waiting' || sensorSource === 'needs-permission'
              ? '—'
              : `${Math.round(heading)}° ${getBearingLabel(heading)}`}
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '10px 6px', borderRadius: 12, background: 'var(--bg)' }}>
          <div className="text-xs muted">Qibla</div>
          <div className="tabular-nums fw-700" style={{ fontSize: 18, marginTop: 4, color: 'var(--primary)' }}>
            {Math.round(targetBearing)}° {getBearingLabel(targetBearing)}
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '10px 6px', borderRadius: 12, background: 'var(--bg)' }}>
          <div className="text-xs muted">Distance</div>
          <div className="tabular-nums fw-700" style={{ fontSize: 18, marginTop: 4 }}>
            {distanceKm.toLocaleString()} km
          </div>
        </div>
      </div>
    </div>
  );
}
