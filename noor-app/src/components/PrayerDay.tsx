import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Ban, Bell, BellOff, CloudSun, Info, Moon, MoonStar, Sun, Sunrise, Sunset, X } from 'lucide-react';
import { formatPrayerTime, prayerTimesForDay, tahajjudTime } from '../lib/prayerUtils';
import { SUNRISE_MINUTES, SUNSET_MINUTES, ZAWAL_MINUTES } from '../lib/restrictedTimes';
import type { AlertId, AppSettings, PrayerItem } from '../types';

/*
 * Today's prayer times as one simple list with a time range per row. Only the current row stands out
 * (a ring that empties as its time runs out). A forbidden time is announced on the
 * row it follows while that row is current, and gets its own row only while it is happening; the info
 * panel always lists all three.
 */

type PeriodKind = 'prayer' | 'optional' | 'forbidden';

interface Period {
  id: string;
  kind: PeriodKind;
  name: string;
  /** small text next to the name */
  note?: string;
  icon: ReactNode;
  start: number;
  end: number;
  /** reminder whose bell sits on this row */
  alertId?: AlertId;
  /** shown on the row while it is current */
  hint?: string;
}

interface PrayerDayProps {
  settings: AppSettings;
  prayers: PrayerItem[];
  onToggleAlert: (prayerId: AlertId) => void;
}

const MIN = 60_000;

const RING_RADIUS = 33;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;

/** Time left in the current period: the ring empties as it passes. */
function TimeRing({ left, total }: { left: number; total: number }) {
  const secs = Math.max(0, Math.floor(left / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  // Seconds only matter in the last hour
  const text = h > 0 ? `${h}h ${m}m` : m > 0 ? `${m}m ${secs % 60}s` : `${secs}s`;
  return (
    <span className="pd-ring" role="timer" aria-label={`${text} left`}>
      <svg viewBox="0 0 74 74" aria-hidden="true">
        <circle className="pd-ring-track" cx="37" cy="37" r={RING_RADIUS} />
        <circle
          className="pd-ring-left"
          cx="37"
          cy="37"
          r={RING_RADIUS}
          strokeDasharray={RING_LENGTH}
          strokeDashoffset={RING_LENGTH * (1 - Math.min(1, Math.max(0, left / total)))}
        />
      </svg>
      <span className="pd-ring-time tabular-nums">{text}</span>
      <span className="pd-ring-label">left</span>
    </span>
  );
}

export function PrayerDay({ settings, prayers, onToggleAlert }: PrayerDayProps) {
  const [now, setNow] = useState(() => Date.now());
  const [showInfo, setShowInfo] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const { location, calcMethod, madhab } = settings;
  const fajrTomorrow = useMemo(
    () => prayerTimesForDay(location, calcMethod, madhab, prayers[0]?.time ?? new Date(), 1)[0].time.getTime(),
    [location, calcMethod, madhab, prayers]
  );

  /** Tahajjud of the night before today's Fajr, and of the coming night */
  const tahajjud = useMemo(
    () => [0, 1].map(day => tahajjudTime(location, calcMethod, madhab, prayers[0]?.time ?? new Date(), day).getTime()),
    [location, calcMethod, madhab, prayers]
  );

  const periods = useMemo<Period[]>(() => {
    const t = Object.fromEntries(prayers.map(p => [p.id, p.time.getTime()])) as Record<PrayerItem['id'], number>;
    if (prayers.length < 6) return [];
    const sunriseEnd = t.sunrise + SUNRISE_MINUTES * MIN;
    const zawalStart = t.dhuhr - ZAWAL_MINUTES * MIN;
    const sunsetStart = t.maghrib - SUNSET_MINUTES * MIN;
    return [
      { id: 'fajr', kind: 'prayer', name: 'Fajr', icon: <CloudSun size={18} />, start: t.fajr, end: t.sunrise, alertId: 'fajr', hint: 'Nafl makruh after Fajr' },
      { id: 'sunrise', kind: 'forbidden', name: 'Forbidden', note: 'Sunrise', icon: <Ban size={18} />, start: t.sunrise, end: sunriseEnd, alertId: 'sunrise' },
      { id: 'duha', kind: 'optional', name: 'Duha', note: 'optional', icon: <Sunrise size={18} />, start: sunriseEnd, end: zawalStart },
      { id: 'zawal', kind: 'forbidden', name: 'Forbidden', note: 'Zawal', icon: <Ban size={18} />, start: zawalStart, end: t.dhuhr, alertId: 'zawal' },
      { id: 'dhuhr', kind: 'prayer', name: 'Dhuhr', icon: <Sun size={18} />, start: t.dhuhr, end: t.asr, alertId: 'dhuhr' },
      { id: 'asr', kind: 'prayer', name: 'Asr', icon: <CloudSun size={18} />, start: t.asr, end: sunsetStart, alertId: 'asr', hint: 'Nafl makruh after Asr' },
      { id: 'sunset', kind: 'forbidden', name: 'Forbidden', note: 'Sunset', icon: <Ban size={18} />, start: sunsetStart, end: t.maghrib, alertId: 'sunset', hint: madhab === 'Hanafi' ? "Today's Asr is still valid if you missed it" : undefined },
      { id: 'maghrib', kind: 'prayer', name: 'Maghrib', icon: <Sunset size={18} />, start: t.maghrib, end: t.isha, alertId: 'maghrib' },
      { id: 'isha', kind: 'prayer', name: 'Isha', icon: <Moon size={18} />, start: t.isha, end: fajrTomorrow, alertId: 'isha' },
      { id: 'tahajjud', kind: 'optional', name: 'Tahajjud', note: 'optional', icon: <MoonStar size={18} />, start: tahajjud[1], end: fajrTomorrow, alertId: 'tahajjud', hint: 'Last third of the night' }
    ];
  }, [prayers, fajrTomorrow, tahajjud, madhab]);

  const tz = location.timeZone;
  const fmt = (ms: number) => formatPrayerTime(new Date(ms), tz);
  // Before today's Fajr it is still last night: its Isha, then its Tahajjud
  const beforeFajr = periods.length > 0 && now < periods[0].start;
  // Tahajjud falls inside Isha's time, so the period that began last is the current one
  const currentId = beforeFajr
    ? now >= tahajjud[0] ? 'tahajjud' : 'isha'
    : periods.filter(p => p.start <= now && now < p.end).at(-1)?.id;

  const forbidden = periods.filter(p => p.kind === 'forbidden');
  const rows = periods.filter(p => p.kind !== 'forbidden' || p.id === currentId);

  const bell = (alertId: AlertId, label: string) => {
    const on = settings.prayerAlerts[alertId] ?? false;
    return (
      <button
        className="btn-icon pd-bell"
        onClick={() => onToggleAlert(alertId)}
        aria-label={`Toggle ${label} reminder`}
        aria-pressed={on}
        style={{ color: on ? 'var(--primary)' : 'var(--text-faint)' }}
      >
        {on ? <Bell size={15} /> : <BellOff size={15} />}
      </button>
    );
  };

  return (
    <section className="card prayer-day" aria-label="Today's prayer times">
      <div className="pd-head">
        <span className="fw-700" style={{ fontSize: 14 }}>Today's Prayer Times</span>
        <button
          className="pd-info-btn"
          onClick={() => setShowInfo(v => !v)}
          aria-expanded={showInfo}
          aria-label="Forbidden times and Tahajjud"
        >
          {showInfo ? <X size={16} /> : <Info size={16} />}
        </button>
      </div>

      <div className={`pd-collapse${showInfo ? ' is-open' : ''}`}>
        <div inert={!showInfo}>
          <div className="pd-info text-xs">
            <div className="fw-700">Forbidden times today</div>
            <ul className="pd-info-times">
              {forbidden.map(p => (
                <li key={p.id}>
                  <span>{p.note}</span>
                  <span className="tabular-nums">{fmt(p.start)} – {fmt(p.end)}</span>
                  {p.alertId && bell(p.alertId, p.note ?? p.name)}
                </li>
              ))}
            </ul>
            <p>
              <strong>Forbidden:</strong> no salah from sunrise until about 15 minutes after it, at zawal (midday), and
              while the sun sets (Sahih Muslim 831).
              {madhab === 'Hanafi' && " Hanafi: today's Asr may still be prayed in the sunset time if you missed it."}
            </p>
            <p>
              <strong>Makruh:</strong> voluntary (nafl) prayers after you have prayed Fajr or Asr (Sahih al-Bukhari 586).
              Fard and missed (qada) prayers are fine.
            </p>
            <p>
              <strong>Tahajjud:</strong> any time after Isha until Fajr. The time shown is the last third of the night,
              the best part of it (Sahih al-Bukhari 1145).
            </p>
            <p className="muted">Minutes are approximate. Follow your local masjid if it differs.</p>
          </div>
        </div>
      </div>

      <ul className="pd-list">
        {rows.map((p, i) => {
          const current = p.id === currentId;
          const past = !current && !beforeFajr && now >= p.end;
          // Before Fajr, the night rows are last night's, ending at this morning's Fajr
          const lastNight = beforeFajr && (p.id === 'isha' || p.id === 'tahajjud');
          const start = !lastNight ? p.start : p.id === 'tahajjud' ? tahajjud[0] : p.start - 24 * 60 * MIN;
          const end = lastNight ? periods[0].start : p.end;
          const following = periods[periods.indexOf(p) + 1];
          const warning = current && following?.kind === 'forbidden' ? following : null;
          return (
            <li
              key={p.id}
              className={`pd-row pd-${p.kind}${current ? ' is-current' : ''}${past ? ' is-past' : ''}`}
              style={{ '--i': i } as CSSProperties}
              aria-current={current ? 'time' : undefined}
            >
              {current ? <TimeRing left={end - now} total={end - start} /> : <span className="pd-icon">{p.icon}</span>}
              <div className="pd-main">
                <div className="pd-top">
                  <div className="pd-title">
                    <span className="pd-name">{p.name}</span>
                    {p.note && <span className="pd-note">{p.note}</span>}
                  </div>
                  <span className="pd-range tabular-nums">
                    {fmt(start)} – {fmt(end)}
                  </span>
                </div>
                {warning && (
                  <div className="pd-warn tabular-nums">
                    <Ban size={12} aria-hidden="true" /> No salah from {fmt(warning.start)}
                  </div>
                )}
                {current && p.hint && <div className="pd-hint">{p.hint}</div>}
              </div>
              {p.alertId ? bell(p.alertId, p.kind === 'forbidden' ? p.note ?? p.name : p.name) : <span className="pd-bell" aria-hidden="true" />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
