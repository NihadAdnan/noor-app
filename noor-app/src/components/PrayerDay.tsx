import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { Ban, Bell, BellOff, CloudSun, Info, Moon, Sun, Sunrise, Sunset, X } from 'lucide-react';
import { formatCountdown, formatPrayerTime, prayerTimesForDay } from '../lib/prayerUtils';
import { SUNRISE_MINUTES, SUNSET_MINUTES, ZAWAL_MINUTES } from '../lib/restrictedTimes';
import type { AppSettings, PrayerItem } from '../types';

/*
 * Today's prayer times as one simple list: every period of the day is a row with its time range,
 * the three forbidden times sit in the list where they happen, and only the current row stands
 * out (a soft fill that grows as the period passes, plus "ends in …").
 */

type PeriodKind = 'prayer' | 'optional' | 'forbidden';

interface Period {
  id: string;
  kind: PeriodKind;
  name: string;
  /** small text next to the name (e.g. which forbidden time) */
  note?: string;
  icon: ReactNode;
  start: number;
  end: number;
  /** prayer id whose reminder bell sits on this row */
  alertId?: PrayerItem['id'];
  /** shown on the row while it is current */
  makruhHint?: string;
}

interface PrayerDayProps {
  settings: AppSettings;
  prayers: PrayerItem[];
  onToggleAlert: (prayerId: string) => void;
}

const MIN = 60_000;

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

  const periods = useMemo<Period[]>(() => {
    const t = Object.fromEntries(prayers.map(p => [p.id, p.time.getTime()])) as Record<PrayerItem['id'], number>;
    if (prayers.length < 6) return [];
    const sunriseEnd = t.sunrise + SUNRISE_MINUTES * MIN;
    const zawalStart = t.dhuhr - ZAWAL_MINUTES * MIN;
    const sunsetStart = t.maghrib - SUNSET_MINUTES * MIN;
    return [
      { id: 'fajr', kind: 'prayer', name: 'Fajr', icon: <CloudSun size={18} />, start: t.fajr, end: t.sunrise, alertId: 'fajr', makruhHint: 'Nafl makruh after Fajr' },
      { id: 'sunrise', kind: 'forbidden', name: 'Forbidden', note: 'Sunrise', icon: <Ban size={18} />, start: t.sunrise, end: sunriseEnd, alertId: 'sunrise' },
      { id: 'duha', kind: 'optional', name: 'Duha', note: 'optional', icon: <Sunrise size={18} />, start: sunriseEnd, end: zawalStart },
      { id: 'zawal', kind: 'forbidden', name: 'Forbidden', note: 'Zawal', icon: <Ban size={18} />, start: zawalStart, end: t.dhuhr },
      { id: 'dhuhr', kind: 'prayer', name: 'Dhuhr', icon: <Sun size={18} />, start: t.dhuhr, end: t.asr, alertId: 'dhuhr' },
      { id: 'asr', kind: 'prayer', name: 'Asr', icon: <CloudSun size={18} />, start: t.asr, end: sunsetStart, alertId: 'asr', makruhHint: 'Nafl makruh after Asr' },
      { id: 'sunset', kind: 'forbidden', name: 'Forbidden', note: 'Sunset', icon: <Ban size={18} />, start: sunsetStart, end: t.maghrib },
      { id: 'maghrib', kind: 'prayer', name: 'Maghrib', icon: <Sunset size={18} />, start: t.maghrib, end: t.isha, alertId: 'maghrib' },
      { id: 'isha', kind: 'prayer', name: 'Isha', icon: <Moon size={18} />, start: t.isha, end: fajrTomorrow, alertId: 'isha' }
    ];
  }, [prayers, fajrTomorrow]);

  const tz = location.timeZone;
  const fmt = (ms: number) => formatPrayerTime(new Date(ms), tz);
  // Before today's Fajr it is still last night's Isha
  const beforeFajr = periods.length > 0 && now < periods[0].start;
  const currentId = beforeFajr ? 'isha' : periods.find(p => p.start <= now && now < p.end)?.id;

  return (
    <section className="card prayer-day" aria-label="Today's prayer times">
      <div className="pd-head">
        <span className="fw-700" style={{ fontSize: 14 }}>Today's Prayer Times</span>
        <button
          className="pd-info-btn"
          onClick={() => setShowInfo(v => !v)}
          aria-expanded={showInfo}
          aria-label="About forbidden times"
        >
          {showInfo ? <X size={16} /> : <Info size={16} />}
        </button>
      </div>

      <div className={`pd-collapse${showInfo ? ' is-open' : ''}`}>
        <div>
          <div className="pd-info text-xs">
            <p>
              <strong>Forbidden:</strong> no salah from sunrise until about 15 minutes after it, at zawal (midday), and
              while the sun sets (Sahih Muslim 831).
              {madhab === 'Hanafi' && " Hanafi: today's Asr may still be prayed in the sunset time if you missed it."}
            </p>
            <p>
              <strong>Makruh:</strong> voluntary (nafl) prayers after you have prayed Fajr or Asr (Sahih al-Bukhari 586).
              Fard and missed (qada) prayers are fine.
            </p>
            <p className="muted">Minutes are approximate. Follow your local masjid if it differs.</p>
          </div>
        </div>
      </div>

      <ul className="pd-list">
        {periods.map((p, i) => {
          const current = p.id === currentId;
          const past = !current && !beforeFajr && now >= p.end;
          // Before Fajr, the Isha row is last night's Isha, ending at this morning's Fajr
          const lastNight = beforeFajr && p.id === 'isha';
          const start = lastNight ? p.start - 24 * 60 * MIN : p.start;
          const end = lastNight ? periods[0].start : p.end;
          const progress = current ? Math.min(100, Math.max(0, ((now - start) / (end - start)) * 100)) : 0;
          const alertOn = p.alertId ? settings.prayerAlerts[p.alertId] ?? false : false;
          return (
            <li
              key={p.id}
              className={`pd-row pd-${p.kind}${current ? ' is-current' : ''}${past ? ' is-past' : ''}`}
              style={{ '--i': i } as CSSProperties}
              aria-current={current ? 'time' : undefined}
            >
              {current && <span className="pd-fill" style={{ width: `${progress}%` }} aria-hidden="true" />}
              <span className="pd-icon">{p.icon}</span>
              <div className="pd-main">
                <div className="pd-title">
                  <span className="pd-name">{p.name}</span>
                  {p.note && <span className="pd-note">{p.note}</span>}
                </div>
                {current && (
                  <div className="pd-sub tabular-nums">
                    ends in {formatCountdown(Math.max(0, Math.floor((end - now) / 1000)))}
                  </div>
                )}
                {current && p.makruhHint && <div className="pd-hint">{p.makruhHint}</div>}
              </div>
              <span className="pd-range tabular-nums">
                {fmt(start)} – {fmt(end)}
              </span>
              {p.alertId ? (
                <button
                  className="btn-icon pd-bell"
                  onClick={() => onToggleAlert(p.alertId!)}
                  aria-label={`Toggle ${p.alertId === 'sunrise' ? 'Sunrise' : p.name} reminder`}
                  style={{ color: alertOn ? 'var(--primary)' : 'var(--text-faint)' }}
                >
                  {alertOn ? <Bell size={15} /> : <BellOff size={15} />}
                </button>
              ) : (
                <span className="pd-bell" aria-hidden="true" />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
