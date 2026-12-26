import { useState, type CSSProperties, type ReactNode } from 'react';
import { Ban, Bell, BellOff, BellRing, CloudSun, Info, Moon, MoonStar, Sun, Sunrise, Sunset, X } from 'lucide-react';
import type { AlertPermission } from '../lib/prayerAlerts';
import { usePrayerDay, type PeriodId } from '../lib/prayerDay';
import type { AlertId, AppSettings, PrayerItem } from '../types';

/*
 * Today's prayer times as one simple list with a time range per row. The time left is in the card
 * above (NowCard); here the current row is only marked. A forbidden time is announced on the
 * row it follows while that row is current, and gets its own row only while it is happening; the info
 * panel always lists all three.
 */

const ICONS: Record<PeriodId, ReactNode> = {
  fajr: <CloudSun size={18} />,
  sunrise: <Ban size={18} />,
  duha: <Sunrise size={18} />,
  zawal: <Ban size={18} />,
  dhuhr: <Sun size={18} />,
  asr: <CloudSun size={18} />,
  sunset: <Ban size={18} />,
  maghrib: <Sunset size={18} />,
  isha: <Moon size={18} />,
  tahajjud: <MoonStar size={18} />
};

const METHODS: Record<AppSettings['calcMethod'], string> = {
  Karachi: 'University of Islamic Sciences, Karachi',
  MWL: 'Muslim World League',
  ISNA: 'Islamic Society of North America',
  Egypt: 'Egyptian General Authority of Survey',
  UmmAlQura: 'Umm al-Qura University, Makkah'
};

const PROMPT_KEY = 'noor_alert_prompt_closed_v1';

interface PrayerDayProps {
  settings: AppSettings;
  prayers: PrayerItem[];
  /** null = still checking */
  alertPermission: AlertPermission | null;
  onToggleAlert: (prayerId: AlertId) => void;
  /** Asks for permission, or opens the phone's settings when it was refused */
  onAllowAlerts: () => void;
  onOpenSettings: () => void;
}

export function PrayerDay({ settings, prayers, alertPermission, onToggleAlert, onAllowAlerts, onOpenSettings }: PrayerDayProps) {
  const { now, periods, current, beforeFajr, fmt } = usePrayerDay(settings, prayers);
  const [showInfo, setShowInfo] = useState(false);
  const [promptClosed, setPromptClosed] = useState(() => localStorage.getItem(PROMPT_KEY) !== null);
  const { madhab, calcMethod, prayerAlerts } = settings;

  // A bell is on only when its reminder can really arrive
  const canAlert = alertPermission === null || alertPermission === 'granted';
  const isOn = (id: AlertId) => canAlert && (prayerAlerts[id] ?? false);
  const showPrompt =
    !promptClosed &&
    (alertPermission === 'prompt' || alertPermission === 'denied') &&
    Object.values(prayerAlerts).some(Boolean);
  const closePrompt = () => {
    try { localStorage.setItem(PROMPT_KEY, '1'); } catch { /* ignore */ }
    setPromptClosed(true);
  };

  const forbidden = periods.filter(p => p.kind === 'forbidden');
  const rows = periods.filter(p => p.kind !== 'forbidden' || p.id === current?.id);

  const bell = (alertId: AlertId, label: string) => {
    const on = isOn(alertId);
    return (
      <button
        type="button"
        className={`btn-icon pd-bell${on ? ' is-on' : ''}`}
        onClick={() => onToggleAlert(alertId)}
        aria-label={`${label} reminder`}
        aria-pressed={on}
      >
        {on ? <Bell size={17} /> : <BellOff size={17} />}
      </button>
    );
  };

  return (
    <section className="card prayer-day" aria-labelledby="prayer-day-title">
      <div className="pd-head">
        <h2 id="prayer-day-title" className="today-title">Today's prayer times</h2>
        <button
          type="button"
          className="pd-info-btn"
          onClick={() => setShowInfo(v => !v)}
          aria-expanded={showInfo}
          aria-label="Forbidden times, Tahajjud and how the times are worked out"
        >
          {showInfo ? <X size={18} /> : <Info size={18} />}
        </button>
      </div>

      <div className={`pd-collapse${showInfo ? ' is-open' : ''}`}>
        <div inert={!showInfo}>
          <div className="pd-info">
            <h3>Forbidden times today</h3>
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
              while the sun sets (Sahih Muslim 831). If you are late, today's Asr may still be prayed until sunset
              (Sahih al-Bukhari 579).
            </p>
            <p>
              <strong>Makruh:</strong> voluntary (nafl) prayers after you have prayed Fajr or Asr (Sahih al-Bukhari 586).
              Fard and missed (qada) prayers are fine.
            </p>
            <p>
              <strong>Tahajjud:</strong> any time after Isha until Fajr. The time shown is the last third of the night,
              the best part of it (Sahih al-Bukhari 1145).
            </p>
            <p>
              <strong>How the times are worked out:</strong> {METHODS[calcMethod]} method, with the{' '}
              {madhab === 'Hanafi' ? 'Hanafi' : "Shafi'i, Maliki and Hanbali"} time for Asr. Minutes are approximate.
              Follow your local masjid if it differs.
            </p>
            <button type="button" className="btn btn-outline" onClick={onOpenSettings}>Change in settings</button>
          </div>
        </div>
      </div>

      {showPrompt && (
        <div className="pd-prompt">
          <BellRing size={20} aria-hidden="true" />
          <p>
            <strong>Prayer reminders are off</strong>
            {alertPermission === 'denied'
              ? 'Notifications are blocked for Noor. Allow them in your settings.'
              : 'Get a notification when each prayer begins.'}
          </p>
          <div className="pd-prompt-actions">
            <button type="button" className="btn btn-primary" onClick={onAllowAlerts}>
              {alertPermission === 'denied' ? 'Open settings' : 'Turn on'}
            </button>
            <button type="button" className="btn pd-prompt-close" onClick={closePrompt}>Not now</button>
          </div>
        </div>
      )}

      <ul className="pd-list">
        {rows.map((p, i) => {
          const isCurrent = p.id === current?.id;
          const past = !isCurrent && !beforeFajr && now >= p.end;
          const following = periods[periods.findIndex(x => x.id === p.id) + 1];
          const warning = isCurrent && following?.kind === 'forbidden' ? following : null;
          return (
            <li
              key={p.id}
              className={`pd-row pd-${p.kind}${isCurrent ? ' is-current' : ''}${past ? ' is-past' : ''}`}
              style={{ '--i': i } as CSSProperties}
              aria-current={isCurrent ? 'time' : undefined}
            >
              <span className="pd-icon">{ICONS[p.id]}</span>
              <div className="pd-main">
                <div className="pd-top">
                  <div className="pd-title">
                    <span className="pd-name">{p.name}</span>
                    {p.note && <span className="pd-note">{p.note}</span>}
                  </div>
                  <span className="pd-range tabular-nums">{fmt(p.start)} – {fmt(p.end)}</span>
                </div>
                {warning && (
                  <div className="pd-warn tabular-nums">
                    <Ban size={13} aria-hidden="true" />
                    {p.id === 'asr' ? `Pray before ${fmt(warning.start)}` : `No salah from ${fmt(warning.start)}`}
                  </div>
                )}
                {/* Its row ends 15 minutes before Maghrib, which must not read as "too late" */}
                {p.id === 'asr' && !past && <div className="pd-hint">If late, still valid until sunset</div>}
                {isCurrent && p.hint && <div className="pd-hint">{p.hint}</div>}
              </div>
              {p.alertId ? bell(p.alertId, p.kind === 'forbidden' ? p.note ?? p.name : p.name) : <span className="pd-bell" aria-hidden="true" />}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
