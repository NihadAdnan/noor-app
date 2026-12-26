import { useEffect, useMemo, useRef, useState } from 'react';
import { Compass, MapPin, Navigation, Sun } from 'lucide-react';
import { feedback } from '../lib/feedback';
import { isBangla, digits, num, reference, t, tr } from '../lib/i18n';
import {
  formatPrayerTime,
  getBearingLabel,
  getDistanceToMakkahKm,
  getMagneticDeclination,
  getQiblaBearing,
  zonedYmd
} from '../lib/prayerUtils';
import { fetchSurahDetail } from '../lib/quranApi';
import { getSunPosition, nextSunAlignment } from '../lib/sun';
import type { AppSettings, AyahDetail } from '../types';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { ShopPromo } from './Shop';

// Local Android plugin (android/.../NoorCompassPlugin.java)
const NoorCompass = registerPlugin<{
  setActive(options: { active: boolean }): Promise<{ active: boolean }>;
}>('NoorCompass');

/** Seconds for the dial to cover ~63% of a change: low enough to feel live, high enough to hide sensor jitter. */
const SMOOTHING_SECONDS = 0.16;
/** Hysteresis so "aligned" doesn't flicker at the edge: enter within 3°, leave beyond 7°. */
const ALIGN_ENTER = 3;
const ALIGN_EXIT = 7;

const wrap180 = (deg: number) => ((deg % 360) + 540) % 360 - 180;

/** "turn 82° left", for a turn given clockwise in degrees */
function turnText(clockwise: number) {
  const turn = Math.round(wrap180(clockwise));
  return turn === 0 ? t('stay facing that way') : turn > 0 ? t('turn {deg}° right', { deg: Math.abs(turn) }) : t('turn {deg}° left', { deg: Math.abs(turn) });
}

interface QiblaScreenProps {
  settings: AppSettings;
  onOpenLocationModal: () => void;
}

export function QiblaScreen({ settings, onOpenLocationModal }: QiblaScreenProps) {
  const targetBearing = getQiblaBearing(settings.location);
  const distanceKm = getDistanceToMakkahKm(settings.location);

  // Readable heading for text and alignment, refreshed a few times a second.
  const [heading, setHeading] = useState<number>(0);
  const [aligned, setAligned] = useState(false);
  const [sensorSource, setSensorSource] = useState<'native' | 'web' | 'needs-permission' | 'waiting'>('waiting');
  // Sensor target and the value currently drawn. The dial is animated every frame through refs,
  // not React state, so it glides instead of jumping with each sensor reading.
  const targetRef = useRef<number | null>(null);
  const shownRef = useRef<number | null>(null);
  const roseRef = useRef<SVGGElement>(null);
  const needleRef = useRef<SVGGElement>(null);
  const sourceRef = useRef(sensorSource);
  const setSource = (source: typeof sensorSource) => {
    sourceRef.current = source;
    setSensorSource(source);
  };
  const alignedRef = useRef(false);
  const bearingRef = useRef(targetBearing);
  useEffect(() => {
    bearingRef.current = targetBearing;
  }, [targetBearing]);
  const iosHandlerRef = useRef<((event: DeviceOrientationEvent) => void) | null>(null);

  // Phone compasses point to MAGNETIC north, but the Qibla bearing is from TRUE north.
  // Adding the local declination (World Magnetic Model) puts both on the same reference.
  const declination = useMemo(() => getMagneticDeclination(settings.location), [settings.location]);
  const declinationRef = useRef(declination);
  useEffect(() => {
    declinationRef.current = declination;
  }, [declination]);

  const applyHeading = (magneticDeg: number, source: 'native' | 'web') => {
    const trueDeg = magneticDeg + declinationRef.current;
    targetRef.current = ((trueDeg % 360) + 360) % 360;
    if (sourceRef.current !== source) setSource(source);
  };

  // Frame loop: ease the drawn heading toward the sensor heading (time-based, so it feels the
  // same at any sensor rate), draw it, and publish a readable value ~8 times a second.
  useEffect(() => {
    let frame = 0;
    let last = performance.now();
    let lastPublish = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.1, (now - last) / 1000);
      last = now;
      const target = targetRef.current;
      if (target !== null) {
        if (shownRef.current === null) shownRef.current = target;
        const delta = wrap180(target - shownRef.current);
        // Ignore sub-degree tremor once settled; follow real turns smoothly.
        if (Math.abs(delta) > 0.15) {
          shownRef.current += delta * (1 - Math.exp(-dt / SMOOTHING_SECONDS));
        }
        const shown = shownRef.current;
        roseRef.current?.setAttribute('transform', `rotate(${-shown}, 140, 140)`);
        needleRef.current?.setAttribute('transform', `rotate(${bearingRef.current - shown}, 140, 140)`);

        if (now - lastPublish > 120) {
          lastPublish = now;
          const normalized = ((shown % 360) + 360) % 360;
          setHeading(normalized);
          const off = Math.abs(wrap180(bearingRef.current - normalized));
          const next = alignedRef.current ? off <= ALIGN_EXIT : off <= ALIGN_ENTER;
          if (next !== alignedRef.current) {
            alignedRef.current = next;
            setAligned(next);
            if (next) feedback('qibla');
          }
        }
      }
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, []);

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
      setSource('native');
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
      setSource('needs-permission');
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
        // Shown as live only once a reading arrives: laptops allow this without having a compass
        setSource('waiting');
      }
    } catch {
      setSource('waiting');
    }
  };

  const diff = wrap180(targetBearing - heading);
  const live = sensorSource === 'native' || sensorSource === 'web';

  // Laptops and some phones have no compass, so nothing ever arrives
  const [waited, setWaited] = useState(false);
  useEffect(() => {
    if (sensorSource !== 'waiting') return;
    const timer = window.setTimeout(() => setWaited(true), 3000);
    return () => window.clearTimeout(timer);
  }, [sensorSource]);

  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const { lat, lng, timeZone: zone } = settings.location;
  const sun = getSunPosition(now, lat, lng);
  const sunTurn = wrap180(targetBearing - sun.azimuth);
  const alignment = useMemo(() => nextSunAlignment(now, lat, lng, targetBearing), [now, lat, lng, targetBearing]);
  const alignmentDay = alignment && zonedYmd(alignment.time, zone).d === zonedYmd(now, zone).d ? t('today') : t('tomorrow');

  const [verse, setVerse] = useState<AyahDetail | null>(null);
  useEffect(() => {
    let mounted = true;
    fetchSurahDetail(2).then(detail => {
      if (mounted && !detail.isOfflineFallback) setVerse(detail.ayahs.find(a => a.numberInSurah === 144) ?? null);
    });
    return () => {
      mounted = false;
    };
  }, []);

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
      ? t('Tap below to enable compass')
      : sensorSource === 'waiting'
        ? (waited ? t('No compass on this device') : t('Starting compass…'))
        : aligned
          ? t('Aligned with the Qibla')
          : diff > 0
            ? t('Turn {deg}° right', { deg: Math.abs(Math.round(diff)) })
            : t('Turn {deg}° left', { deg: Math.abs(Math.round(diff)) });

  return (
    <div className="stack-lg">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">{t('Qibla Compass')}</h1>
          <p className="page-subtitle">
            {t('{name} → Kaaba, Makkah', { name: tr(settings.location.name) })}
          </p>
        </div>
        <button className="btn btn-outline" onClick={onOpenLocationModal} aria-label={t('Location: {name}. Change it', { name: tr(settings.location.name) })}>
          <MapPin size={16} /> {tr(settings.location.name)}
        </button>
      </div>

      <div className="qibla-layout">
        <section className="card qibla-dial-card" aria-label={t('Compass')}>
          <div
            className="pill"
            role="status"
            style={{
              padding: '9px 18px',
              fontSize: 13,
              fontWeight: 700,
              transition: 'background 0.2s ease, color 0.2s ease',
              background: aligned ? 'var(--primary)' : 'var(--gold-soft)',
              color: aligned ? 'var(--primary-text)' : 'var(--gold-text)',
              borderColor: aligned ? 'var(--primary)' : 'transparent'
            }}
          >
            <Navigation size={14} />
            <span>{statusText}</span>
          </div>

          {sensorSource === 'needs-permission' && (
            <button className="btn btn-primary" onClick={requestIosPermission}>
              <Compass size={16} /> {t('Enable Compass')}
            </button>
          )}

          {/* Fixed top notch showing where the phone is pointing */}
          <div
            aria-hidden="true"
            style={{
              borderLeft: '8px solid transparent',
              borderRight: '8px solid transparent',
              borderTop: `12px solid ${aligned ? 'var(--primary)' : 'var(--gold)'}`,
              marginBottom: -8,
              transition: 'border-top-color 0.2s ease'
            }}
          />
          <div
            className="qibla-dial"
            style={{
              border: `2.5px solid ${aligned ? 'var(--primary)' : 'var(--border)'}`,
              boxShadow: aligned ? '0 0 0 6px var(--primary-soft), var(--shadow-md)' : 'var(--shadow-md)',
              transition: 'border-color 0.35s ease, box-shadow 0.45s ease'
            }}
          >
          <svg viewBox="0 0 280 280" style={{ width: '100%', height: '100%' }}>
            <circle cx="140" cy="140" r="126" fill="none" stroke="currentColor" strokeOpacity="0.1" strokeWidth="1" />
            <circle cx="140" cy="140" r="96" fill="none" stroke="currentColor" strokeOpacity="0.08" strokeWidth="1" strokeDasharray="3 5" />

            {/* Rotating Compass Rose (North + Degree Ticks) */}
            <g ref={roseRef} transform="rotate(0, 140, 140)">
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

              <text x="140" y="48" textAnchor="middle" fontSize="15" fontWeight="700" fill="var(--danger)">{t('N')}</text>
              <text x={isBangla() ? 229 : 234} y={isBangla() ? 160 : 145} textAnchor="middle" fontSize={isBangla() ? 12 : 13} fontWeight="600" fill="currentColor" opacity="0.8">{t('E')}</text>
              <text x="140" y="242" textAnchor="middle" fontSize="13" fontWeight="600" fill="currentColor" opacity="0.8">{t('S')}</text>
              <text x={isBangla() ? 53 : 46} y={isBangla() ? 160 : 145} textAnchor="middle" fontSize={isBangla() ? 12 : 13} fontWeight="600" fill="currentColor" opacity="0.8">{t('W')}</text>

              {/* The sun, where it stands now */}
              {sun.altitude > 0 && (
                <g transform={`rotate(${sun.azimuth}, 140, 140)`}>
                  <circle cx="140" cy="74" r="13" fill="#E8A33D" opacity="0.22" />
                  <circle cx="140" cy="74" r="7.5" fill="#E8A33D" />
                </g>
              )}
            </g>

            {/* Qibla Pointer Needle + Kaaba Badge */}
            <g ref={needleRef} transform={`rotate(${targetBearing}, 140, 140)`}>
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
              <rect x="129" y="64" width="22" height="22" rx="3.5" fill="#171C30" stroke="#E8C97F" strokeWidth="1.8" />
              <line x1="130" y1="71" x2="150" y2="71" stroke="#E8C97F" strokeWidth="2" />
            </g>

            {/* Center Pivot */}
            <circle cx="140" cy="140" r="9" fill="var(--surface)" stroke={aligned ? 'var(--primary)' : 'var(--gold)'} strokeWidth="3.2" />
          </svg>
          </div>

          <p className="text-xs muted" style={{ margin: 0, textAlign: 'center', lineHeight: 1.6 }}>
            {live
              ? <>{t('Hold the phone flat. Move it in a figure-8 if the compass feels off.')}<br />{declination >= 0 ? t('True north, corrected for {deg}° magnetic declination E.', { deg: digits(Math.abs(declination).toFixed(1)) }) : t('True north, corrected for {deg}° magnetic declination W.', { deg: digits(Math.abs(declination).toFixed(1)) })}</>
              : t('North is at the top. The Kaaba marks the Qibla.')}
            {sun.altitude > 0 && ' ' + t('The orange dot is the sun now.')}
          </p>
        </section>

        <div className="qibla-side">
      {/* Clean Compass Metrics */}
      <div
        className="card qibla-metrics"
      >
        <div style={{ textAlign: 'center', padding: '10px 6px', borderRadius: 12, background: 'var(--bg)' }}>
          <div className="text-xs muted">{t('Heading')}</div>
          <div className="tabular-nums fw-700" style={{ fontSize: 18, marginTop: 4 }}>
            {!live
              ? '—'
              : `${digits(Math.round(heading))}° ${t(getBearingLabel(heading))}`}
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '10px 6px', borderRadius: 12, background: 'var(--bg)' }}>
          <div className="text-xs muted">{t('Qibla')}</div>
          <div className="tabular-nums fw-700" style={{ fontSize: 18, marginTop: 4, color: 'var(--primary)' }}>
            {digits(Math.round(targetBearing))}° {t(getBearingLabel(targetBearing))}
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '10px 6px', borderRadius: 12, background: 'var(--bg)' }}>
          <div className="text-xs muted">{t('Distance')}</div>
          <div className="tabular-nums fw-700" style={{ fontSize: 18, marginTop: 4 }}>
            {t('{km} km', { km: num(distanceKm) })}
          </div>
        </div>
      </div>

          <section className="card qibla-guide">
            <h2 className="fw-700" style={{ margin: 0, fontSize: 16 }}>{t('Find it without a compass')}</h2>
            <div className="qibla-way">
              <span className="qibla-way-icon"><Navigation size={17} /></span>
              <div>
                <div className="fw-600">{t('From north')}</div>
                <p className="muted">{t('Face north, then {turn}.', { turn: turnText(targetBearing) })}</p>
              </div>
            </div>
            <div className="qibla-way">
              <span className="qibla-way-icon"><Sun size={17} /></span>
              <div>
                <div className="fw-600">{t('From the sun')}</div>
                <p className="muted">
                  {sun.altitude <= 0
                    ? t('The sun is down now.')
                    : sun.altitude > 75
                      ? t('The sun is almost overhead now, too high to show a direction.')
                      : Math.abs(sunTurn) < 3
                        ? t('The sun is in the direction of the Qibla right now.')
                        : t('The sun is in the {direction} now. Face its side of the sky, then {turn}.', { direction: t(getBearingLabel(sun.azimuth)), turn: turnText(sunTurn) })}
                </p>
                {alignment && (
                  <p className="muted">
                    {alignment.by === 'sun' ? t('At {time} {day}, the sun stands exactly towards the Qibla.', { time: formatPrayerTime(alignment.time, zone), day: alignmentDay }) : t('At {time} {day}, shadows point exactly to the Qibla.', { time: formatPrayerTime(alignment.time, zone), day: alignmentDay })}
                  </p>
                )}
                <p className="text-xs faint" style={{ marginTop: 4 }}>{t('Never look straight at the sun.')}</p>
              </div>
            </div>
          </section>
        </div>
      </div>

      {verse && (
        <section className="card qibla-verse" aria-label={reference('Quran 2:144')}>
          <div className="text-xs fw-600" style={{ color: 'var(--gold-text)' }}>{t('The Qibla in the Quran')} • {reference('Al-Baqarah 2:144')}</div>
          <p className="ayah-arabic" lang="ar" style={{ fontSize: 22, margin: '10px 0 12px' }}>{verse.arabic}</p>
          {settings.translationLang !== 'bn' && <p className="text-sm" style={{ margin: 0, lineHeight: 1.7 }}>{verse.english}</p>}
          {settings.translationLang !== 'en' && verse.bangla && <p className="text-sm" lang="bn" style={{ margin: '8px 0 0', lineHeight: 1.7 }}>{verse.bangla}</p>}
        </section>
      )}

      <ShopPromo
        category="prayer-essentials"
        title={t('Prayer mats & travel mats')}
        subtitle={t('Padded velvet, pocket mats with compass')}
        placement="qibla"
      />
    </div>
  );
}
