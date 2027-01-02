import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRight, Compass, ExternalLink, MapPin, Navigation, Sun } from 'lucide-react';
import { facingAt, NEAR_KM, readingOf, type Facing } from '../lib/compass';
import { feedback } from '../lib/feedback';
import type { HadithView } from '../lib/hadithApi';
import { isBangla, digits, num, reference, t, tr } from '../lib/i18n';
import {
  formatPrayerTime,
  getBearingLabel,
  getDistanceToMakkahKm,
  getMagneticDeclination,
  getQiblaBearing,
  zonedYmd
} from '../lib/prayerUtils';
import { getSunPosition, nextSunAlignment } from '../lib/sun';
import type { AppSettings } from '../types';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { QiblaVerse } from './QiblaIntro';
import { PageTitle } from './ui';

// Local Android plugin (android/.../NoorCompassPlugin.java)
const NoorCompass = registerPlugin<{
  setActive(options: { active: boolean }): Promise<{ active: boolean }>;
}>('NoorCompass');

/** Seconds for the dial to cover ~63% of a change: low enough to feel live, high enough to hide sensor jitter. */
const SMOOTHING_SECONDS = 0.16;
/** A compass that may be wrong by more than this should be moved about first */
const UNSURE = 15;
/** Where the green part of the dial ends, as a point on a circle of this radius around the middle */
const edge = (deg: number, radius: number) => `${(140 + radius * Math.sin((deg * Math.PI) / 180)).toFixed(1)} ${(140 - radius * Math.cos((deg * Math.PI) / 180)).toFixed(1)}`;

const wrap180 = (deg: number) => ((deg % 360) + 540) % 360 - 180;

/** "turn 82° left", for a turn given clockwise in degrees */
function turnText(clockwise: number) {
  const turn = Math.round(wrap180(clockwise));
  return turn === 0 ? t('stay facing that way') : turn > 0 ? t('turn {deg}° right', { deg: Math.abs(turn) }) : t('turn {deg}° left', { deg: Math.abs(turn) });
}

interface QiblaScreenProps {
  settings: AppSettings;
  onOpenLocationModal: () => void;
  onOpenHadith: (view: HadithView) => void;
}

export function QiblaScreen({ settings, onOpenLocationModal, onOpenHadith }: QiblaScreenProps) {
  const targetBearing = getQiblaBearing(settings.location);
  const distanceKm = getDistanceToMakkahKm(settings.location);

  // Readable heading for text and alignment, refreshed a few times a second.
  const [heading, setHeading] = useState<number>(0);
  const [facing, setFacing] = useState<Facing | null>(null);
  const aligned = facing === 'exact';
  /** How far the compass may be wrong, in degrees; null = the phone does not say */
  const [error, setError] = useState<number | null>(null);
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
  const facingRef = useRef<Facing | null>(null);
  const isNear = distanceKm < NEAR_KM;
  const nearRef = useRef(isNear);
  useEffect(() => {
    nearRef.current = isNear;
  }, [isNear]);
  const bearingRef = useRef(targetBearing);
  useEffect(() => {
    bearingRef.current = targetBearing;
  }, [targetBearing]);

  // Phone compasses point to MAGNETIC north, but the Qibla bearing is from TRUE north.
  // Adding the local declination (World Magnetic Model) puts both on the same reference.
  const declination = useMemo(() => getMagneticDeclination(settings.location), [settings.location]);
  const declinationRef = useRef(declination);
  useEffect(() => {
    declinationRef.current = declination;
  }, [declination]);

  const applyHeading = (magneticDeg: number, off: number | null, source: 'native' | 'web') => {
    setError(off === null ? null : Math.round(off));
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
          const next = facingAt(off, facingRef.current, nearRef.current);
          if (next !== facingRef.current) {
            facingRef.current = next;
            setFacing(next);
            if (next === 'exact') feedback('qibla');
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

  const [asked, setAsked] = useState(0);
  useEffect(() => {
    const native = window as Window & { __NOOR_NATIVE_COMPASS__?: boolean };
    // The Android app: its own sensors (MainActivity)
    const onNativeCompass = (e: Event) => {
      const detail = (e as CustomEvent<{ heading?: number; error?: number }>).detail;
      if (typeof detail?.heading === 'number' && !Number.isNaN(detail.heading)) {
        applyHeading(detail.heading, typeof detail.error === 'number' && detail.error >= 0 ? detail.error : null, 'native');
      }
    };
    // A browser
    const onOrientation = (event: Event) => {
      if (native.__NOOR_NATIVE_COMPASS__) return;
      const reading = readingOf(event as DeviceOrientationEvent, window.screen.orientation?.angle ?? (window as Window & { orientation?: number }).orientation ?? 0);
      if (reading) applyHeading(reading.heading, reading.error, 'web');
    };
    window.addEventListener('noor-compass', onNativeCompass);
    // An iPhone asks first, after a tap
    const mustAsk = typeof (window.DeviceOrientationEvent as unknown as { requestPermission?: unknown } | undefined)?.requestPermission === 'function';
    const isNative = !!native.__NOOR_NATIVE_COMPASS__;
    if (!isNative && mustAsk && !asked) setSource('needs-permission');
    else {
      window.addEventListener('deviceorientationabsolute', onOrientation, true);
      window.addEventListener('deviceorientation', onOrientation, true);
    }
    return () => {
      window.removeEventListener('noor-compass', onNativeCompass);
      window.removeEventListener('deviceorientationabsolute', onOrientation, true);
      window.removeEventListener('deviceorientation', onOrientation, true);
    };
  }, [asked]);

  const requestIosPermission = async () => {
    const devOri = DeviceOrientationEvent as unknown as { requestPermission: () => Promise<'granted' | 'denied'> };
    // Shown as live only once a reading arrives: laptops allow this without having a compass
    if ((await devOri.requestPermission().catch(() => 'denied')) === 'granted') setAsked(n => n + 1);
    setSource('waiting');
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

  // Precompute compass dial tick marks (every 5°, major every 30°)
  const ticks = useMemo(() => {
    const arr: Array<{ angle: number; major: boolean }> = [];
    for (let a = 0; a < 360; a += 5) {
      arr.push({ angle: a, major: a % 30 === 0 });
    }
    return arr;
  }, []);

  const state = live ? facing : null;
  const turn = Math.abs(Math.round(diff));
  const turnNow = diff > 0 ? t('Turn {deg}° right', { deg: turn }) : t('Turn {deg}° left', { deg: turn });
  const title =
    state === 'exact' ? t('You are facing the Kaaba')
      : state === 'within' ? t('You are facing the Qibla')
        : state === 'away' ? t('Not facing the Qibla')
          : sensorSource === 'waiting' && !waited ? t('Starting compass…') : t('No compass on this device');
  const advice =
    state === 'exact' ? t('Stay like this')
      : state === 'within' ? t('{turn} to face the Kaaba exactly', { turn: turnNow })
        : state === 'away' ? turnNow
          : waited ? t('Use north or the sun instead') : '';
  const isUnsure = live && error !== null && error > UNSURE;

  return (
    <div className="stack-lg qibla">
      {/* The whole page says it: green towards the Qibla, red away from it */}
      <div className="qibla-sky" data-facing={state ?? 'none'} aria-hidden="true">
        {(['exact', 'within', 'away'] as const).map(kind => <div key={kind} className={`is-${kind}`}><i /><i /><i /></div>)}
      </div>
      <PageTitle
        title={t('Qibla Compass')}
        sub={
          <button type="button" className="title-place" onClick={onOpenLocationModal}>
            <MapPin size={16} aria-hidden="true" /> {t('{name} → Kaaba, Makkah', { name: tr(settings.location.name) })}<span className="sr-only">. {t('Change location')}</span>
          </button>
        }
      />

      <div className="qibla-layout">
        <section className="card qibla-dial-card" aria-label={t('Compass')}>
          {sensorSource !== 'needs-permission' && (
            <div className="qibla-now">
              <h2 role="status">{title}</h2>
              {/* Changes many times a second: not read out */}
              <p className="tabular-nums" aria-hidden={live}>{advice || '\u00A0'}</p>
            </div>
          )}

          {sensorSource === 'needs-permission' && (
            <button className="btn btn-primary" onClick={requestIosPermission}>
              <Compass size={16} /> {t('Switch on the compass')}
            </button>
          )}

          {/* Fixed top notch showing where the phone is pointing */}
          <div className="qibla-notch" aria-hidden="true" />
          <div className="qibla-dial">
          {aligned && <span className="qibla-pulse" aria-hidden="true" />}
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
              {/* Everything that still counts as the Qibla */}
              {!isNear && <path className="qibla-range" d={`M140 140L${edge(-45, 126)}A126 126 0 0 1 ${edge(45, 126)}Z`} />}
              <line
                x1="140"
                y1="140"
                x2="140"
                y2="58"
                stroke="var(--qibla-mark)"
                strokeWidth="4.5"
                strokeLinecap="round"
              />
              <polygon
                points="140,34 130,58 150,58"
                fill="var(--qibla-mark)"
              />
              {/* Kaaba icon */}
              <rect x="129" y="64" width="22" height="22" rx="3.5" fill="#171C30" stroke="#E8C97F" strokeWidth="1.8" />
              <line x1="130" y1="71" x2="150" y2="71" stroke="#E8C97F" strokeWidth="2" />
            </g>

            {/* Center Pivot */}
            <circle cx="140" cy="140" r="9" fill="var(--surface)" stroke="var(--qibla-mark)" strokeWidth="3.2" />
          </svg>
          </div>

          {isUnsure && <p className="qibla-unsure">{t('The compass may be wrong by {deg}° now. Move the phone in a figure-8, away from metal and magnets.', { deg: error ?? 0 })}</p>}
          <p className="text-xs muted" style={{ margin: 0, textAlign: 'center', lineHeight: 1.6 }}>
            {live
              ? <>{!isUnsure && (error !== null ? t('Hold the phone flat. The compass is right to about {deg}°.', { deg: Math.max(1, error) }) : t('Hold the phone flat. Move it in a figure-8 if the compass feels off.'))}<br />{declination >= 0 ? t('True north, corrected for {deg}° magnetic declination E.', { deg: digits(Math.abs(declination).toFixed(1)) }) : t('True north, corrected for {deg}° magnetic declination W.', { deg: digits(Math.abs(declination).toFixed(1)) })}</>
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
          <div className="tabular-nums fw-700" style={{ fontSize: 'calc(18px * var(--type))', marginTop: 4 }}>
            {!live
              ? '—'
              : `${digits(Math.round(heading))}° ${t(getBearingLabel(heading))}`}
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '10px 6px', borderRadius: 12, background: 'var(--bg)' }}>
          <div className="text-xs muted">{t('Qibla')}</div>
          <div className="tabular-nums fw-700" style={{ fontSize: 'calc(18px * var(--type))', marginTop: 4, color: 'var(--primary)' }}>
            {digits(Math.round(targetBearing))}° {t(getBearingLabel(targetBearing))}
          </div>
        </div>
        <div style={{ textAlign: 'center', padding: '10px 6px', borderRadius: 12, background: 'var(--bg)' }}>
          <div className="text-xs muted">{t('Distance')}</div>
          <div className="tabular-nums fw-700" style={{ fontSize: 'calc(18px * var(--type))', marginTop: 4 }}>
            {t('{km} km', { km: num(distanceKm) })}
          </div>
        </div>
      </div>

          <section className="card qibla-guide">
            <h2 className="fw-700" style={{ margin: 0, fontSize: 'calc(16px * var(--type))' }}>{t('Find it without a compass')}</h2>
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
      <section className="card qibla-rule" aria-labelledby="qibla-rule">
        <h2 id="qibla-rule">{t('How exact must it be?')}</h2>
        {isNear ? (
          <p>{t('You are near the Kaaba. Here the Kaaba itself is to be faced: follow the rows of the mosque.')}</p>
        ) : (
          <>
            <p>{t('Far from Makkah, the direction of the Kaaba is enough. Scholars measure it as less than 45° to either side: the green part of the dial. Facing the Kaaba exactly is better, and some scholars allow less than 45°, so turn until the needle points straight up when you can.')}</p>
            <blockquote>
              {isBangla() ? '“পূর্ব ও পশ্চিমের মধ্যবর্তী দিকে কিবলা অবস্থিত।”' : '“What is between the east and the west is Qiblah”'}
              <button type="button" className="today-link" onClick={() => onOpenHadith({ book: 'tirmidhi', chapter: 2, target: '342' })}>{reference("Jami' at-Tirmidhi 342")} <ChevronRight size={16} aria-hidden="true" /></button>
            </blockquote>
            <p>{t('This was said in Madinah, where Makkah is to the south. In a mosque, follow its mihrab.')}</p>
            <p className="qibla-sources">
              {t('The 45° is explained by:')}{' '}
              <a href="https://www.dar-alifta.org/en/fatwa/details/6453" target="_blank" rel="noopener noreferrer">{t('Dar al-Ifta, Egypt (6453)')} <ExternalLink size={13} aria-hidden="true" /></a>{' '}
              <a href="https://islamqa.info/en/answers/101449" target="_blank" rel="noopener noreferrer">{t('IslamQA (101449)')} <ExternalLink size={13} aria-hidden="true" /></a>
            </p>
          </>
        )}
      </section>
        </div>
      </div>

      <QiblaVerse lang={settings.translationLang} />
    </div>
  );
}
