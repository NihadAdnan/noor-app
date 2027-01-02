import { useState } from 'react';
import { Ban, Bell, BellOff, Info, X } from 'lucide-react';
import type { AlertPermission } from '../lib/prayerAlerts';
import { formatTime, formatTimeRange, t, type TKey } from '../lib/i18n';
import type { Period, PeriodId, PrayerDay as Day } from '../lib/prayerDay';
import { methodFor, sahriEnds } from '../lib/prayerUtils';
import type { AlertId, AppSettings, FixedMethodId, PrayerItem } from '../types';
import { DayArc } from './DayArc';

/*
 * Today's prayer times as the way of the sun (DayArc), with the five prayers under it. The one that is tapped, or else the
 * one it is now, is told in full below. A forbidden time shows only while it is happening; the info panel always lists all three.
 */

export const METHODS: Record<FixedMethodId, TKey> = {
  Karachi: 'University of Islamic Sciences, Karachi',
  MWL: 'Muslim World League',
  ISNA: 'Islamic Society of North America',
  Egypt: 'Egyptian General Authority of Survey',
  UmmAlQura: 'Umm al-Qura University, Makkah',
  Singapore: 'Singapore, Malaysia and Indonesia',
  Turkey: 'Diyanet, Turkey',
  Dubai: 'Dubai, UAE',
  Kuwait: 'Kuwait',
  Qatar: 'Qatar',
  Morocco: 'Morocco',
  Tunisia: 'Tunisia',
  Jordan: 'Ministry of Awqaf, Jordan',
  Russia: 'Spiritual Administration of Muslims of Russia',
  Portugal: 'Islamic Community of Lisbon',
  France: 'France, 12° (UOIF)'
};

interface PrayerDayProps {
  day: Day;
  settings: AppSettings;
  prayers: PrayerItem[];
  /** null = still checking */
  alertPermission: AlertPermission | null;
  onToggleAlert: (prayerId: AlertId) => void;
  onOpenSettings: () => void;
}

export function PrayerDay({ day, settings, prayers, alertPermission, onToggleAlert, onOpenSettings }: PrayerDayProps) {
  const { now, periods, current, beforeFajr, fmt } = day;
  const [showInfo, setShowInfo] = useState(false);
  // What was tapped, until the next time begins
  const [picked, setPicked] = useState<{ id: PeriodId; during?: PeriodId } | null>(null);
  const { location, madhab, calcMethod, prayerAlerts } = settings;
  const { timeZone } = location;

  // A bell is on only when its reminder can really arrive
  const canAlert = alertPermission === null || alertPermission === 'granted';
  const isOn = (id?: AlertId) => id !== undefined && canAlert && (prayerAlerts[id] ?? false);

  const byId = (id: PeriodId) => periods.find(p => p.id === id)!;
  const forbidden = periods.filter(p => p.kind === 'forbidden');
  const fard = periods.filter(p => p.kind === 'prayer');
  const shown: Period = picked && picked.during === current?.id ? byId(picked.id) : (current ?? fard.find(p => p.start > now) ?? fard[0]);
  const isNow = shown.id === current?.id;
  const isPast = (p: Period) => p.id !== current?.id && !beforeFajr && now >= p.end;
  const following = periods[periods.findIndex(p => p.id === shown.id) + 1];
  const warning = isNow && following?.kind === 'forbidden' ? following : null;

  const sahri = sahriEnds(location, calcMethod, madhab, prayers[0].time).getTime();

  const bell = (alertId: AlertId, label: string) => {
    const on = isOn(alertId);
    return (
      <button
        type="button"
        className={`btn-icon pd-bell${on ? ' is-on' : ''}`}
        onClick={() => onToggleAlert(alertId)}
        aria-label={t('{label} reminder', { label })}
        aria-pressed={on}
      >
        {on ? <Bell size={19} /> : <BellOff size={19} />}
      </button>
    );
  };
  const pick = (id: PeriodId) => setPicked({ id, during: current?.id });

  const optional = (id: 'duha' | 'tahajjud') => {
    const p = byId(id);
    return (
      <button type="button" className={shown.id === id ? 'is-shown' : ''} aria-pressed={shown.id === id} onClick={() => pick(id)}>
        <span>{t(p.name)}</span>
        <strong className="tabular-nums">{fmt(p.start)}</strong>
      </button>
    );
  };

  return (
    <section className="prayer-day" aria-labelledby="prayer-day-title">
      <h2 id="prayer-day-title" className="sr-only">{t("Today's prayer times")}</h2>

      <div className="day-board">
        <DayArc day={day} lat={location.lat} lng={location.lng} />
        <div className="day-five">
          {fard.map(p => {
            const isCurrent = p.id === current?.id || (p.id === 'isha' && current?.id === 'tahajjud');
            return (
              <button
                type="button"
                key={p.id}
                className={`${isCurrent ? 'is-now ' : ''}${shown.id === p.id ? 'is-shown ' : ''}${isPast(p) ? 'is-past' : ''}`}
                aria-pressed={shown.id === p.id}
                aria-current={isCurrent ? 'time' : undefined}
                onClick={() => pick(p.id)}
              >
                <span className="day-name">{t(p.name)}</span>
                <span className="day-time tabular-nums">{formatTime(new Date(p.start), timeZone, true)}</span>
                {isOn(p.alertId) ? <Bell size={13} aria-hidden="true" /> : <BellOff size={13} className="is-off" aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>

      <div className="card day-detail">
        <div key={shown.id} className={`day-shown${shown.kind === 'forbidden' ? ' is-forbidden' : ''}`}>
          <div className="day-shown-text" aria-live="polite">
            <h3>
              {t(shown.name)}
              {shown.note && <small>{t(shown.note)}</small>}
            </h3>
            <p className="tabular-nums">{formatTimeRange(shown.start, shown.end, timeZone)}</p>
          </div>
          {shown.alertId && bell(shown.alertId, t(shown.kind === 'forbidden' ? shown.note ?? shown.name : shown.name))}
          <button
            type="button"
            className="btn-icon pd-info-btn"
            onClick={() => setShowInfo(v => !v)}
            aria-expanded={showInfo}
            aria-label={t('Forbidden times, Tahajjud and how the times are worked out')}
          >
            {showInfo ? <X size={19} /> : <Info size={19} />}
          </button>
        </div>
        {warning && (
          <p className="pd-warn tabular-nums">
            <Ban size={14} aria-hidden="true" />
            {shown.id === 'asr' ? t('Pray before {time}', { time: fmt(warning.start) }) : t('No salah from {time}', { time: fmt(warning.start) })}
          </p>
        )}
        {/* Its time here ends 15 minutes before Maghrib, which must not read as "too late" */}
        {shown.id === 'asr' && !isPast(shown) && <p className="pd-hint">{t('If late, still valid until sunset')}</p>}
        {(isNow || shown.kind === 'optional') && shown.hint && <p className="pd-hint">{t(shown.hint)}</p>}

        <div className={`pd-collapse${showInfo ? ' is-open' : ''}`}>
          <div inert={!showInfo}>
          <div className="pd-info">
            <h3>{t('Forbidden times today')}</h3>
            <ul className="pd-info-times">
              {forbidden.map(p => (
                <li key={p.id}>
                  <span>{p.note && t(p.note)}</span>
                  <span className="tabular-nums">{formatTimeRange(p.start, p.end, timeZone)}</span>
                  {p.alertId && bell(p.alertId, t(p.note ?? p.name))}
                </li>
              ))}
            </ul>
            <p>
              <strong>{t('Forbidden:')}</strong> {t("no salah from sunrise until about 15 minutes after it, at zawal (midday), and while the sun sets (Sahih Muslim 831). If you are late, today's Asr may still be prayed until sunset (Sahih al-Bukhari 579).")}
            </p>
            <p>
              <strong>{t('Makruh:')}</strong> {t('voluntary (nafl) prayers after you have prayed Fajr or Asr (Sahih al-Bukhari 586). Fard and missed (qada) prayers are fine.')}
            </p>
            <p>
              <strong>{t('Tahajjud:')}</strong> {t('any time after Isha until Fajr. The time shown is the last third of the night, the best part of it (Sahih al-Bukhari 1145).')}
            </p>
            <p>
              <strong>{t('How the times are worked out:')}</strong> {t(madhab === 'Hanafi' ? '{method} method, with the Hanafi time for Asr.' : "{method} method, with the Shafi'i, Maliki and Hanbali time for Asr.", { method: t(METHODS[methodFor(calcMethod, location)]) })}{' '}
              {t('What begins is rounded up to the full minute, and the end of sahri down: the rule of the Islamic Foundation Bangladesh. So nothing is shown too early or too late. The jamaat time is set by your masjid.')}
            </p>
            <button type="button" className="btn btn-outline" onClick={onOpenSettings}>{t('Change in settings')}</button>
          </div>
          </div>
        </div>

        <div className="day-more">
          {optional('duha')}
          {optional('tahajjud')}
          <div>
            <span>{t('Sahri until')}</span>
            <strong className="tabular-nums">{fmt(sahri)}</strong>
          </div>
          <div>
            <span>{t('Iftar at')}</span>
            <strong className="tabular-nums">{fmt(byId('maghrib').start)}</strong>
          </div>
        </div>
      </div>
    </section>
  );
}
