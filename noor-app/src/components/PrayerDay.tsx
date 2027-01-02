import { useCallback, useEffect, useRef, useState } from 'react';
import { Ban, Bell, BellOff, ChevronDown } from 'lucide-react';
import type { AlertPermission } from '../lib/prayerAlerts';
import { formatTime, formatTimeRange, t, type TKey } from '../lib/i18n';
import type { Period, PeriodId, PrayerDay as Day } from '../lib/prayerDay';
import { methodFor, sahriEnds } from '../lib/prayerUtils';
import type { AlertId, AppSettings, FixedMethodId, PrayerItem } from '../types';
import { DayNiche, type Looked } from './DayNiche';

/*
 * Today's prayer times: the arch of the day (DayNiche), the five prayers under it, and two buttons: the reminder of the prayer that is
 * shown, and everything else (sahri, iftar, Duha, Tahajjud, the forbidden times and how the times are worked out).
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
  /** The hour that is looked at, for the sky behind it; null = now */
  onLook: (time: number | null) => void;
}

/** So long before a forbidden time begins, it is said */
const WARN_MS = 45 * 60_000;

export function PrayerDay({ day, settings, prayers, alertPermission, onToggleAlert, onOpenSettings, onLook }: PrayerDayProps) {
  const { now, periods, current, beforeFajr, fmt } = day;
  const [showMore, setShowMore] = useState(false);
  const [picked, setPicked] = useState<{ id: PeriodId; n: number } | null>(null);
  const [looked, setLooked] = useState<Looked | null>(null);
  const { location, madhab, calcMethod, prayerAlerts } = settings;
  const { timeZone } = location;

  // A bell is on only when its reminder can really arrive
  const canAlert = alertPermission === null || alertPermission === 'granted';
  const isOn = (id?: AlertId) => id !== undefined && canAlert && (prayerAlerts[id] ?? false);

  const byId = (id: PeriodId) => periods.find(p => p.id === id)!;
  const forbidden = periods.filter(p => p.kind === 'forbidden');
  const fard = periods.filter(p => p.kind === 'prayer');
  const shown: Period = looked ? byId(looked.id) : (current ?? fard[0]);
  const following = periods[periods.findIndex(p => p.id === current?.id) + 1];
  const warning = !looked && following?.kind === 'forbidden' && following.start - now < WARN_MS ? following : null;

  const sahri = sahriEnds(location, calcMethod, madhab, prayers[0].time).getTime();

  const tell = useRef(onLook);
  useEffect(() => {
    tell.current = onLook;
  });
  const look = useCallback((next: Looked | null) => {
    setLooked(next);
    tell.current(next && next.time);
  }, []);
  const pick = (id: PeriodId) => setPicked(before => ({ id, n: (before?.n ?? 0) + 1 }));

  const labelOf = (p: Period) => t(p.kind === 'forbidden' ? p.note ?? p.name : p.name);
  const bell = (p: Period) => p.alertId && (
    <button
      type="button"
      className={`btn-icon pd-bell${isOn(p.alertId) ? ' is-on' : ''}`}
      onClick={() => onToggleAlert(p.alertId!)}
      aria-label={t('{label} reminder', { label: labelOf(p) })}
      aria-pressed={isOn(p.alertId)}
    >
      {isOn(p.alertId) ? <Bell size={19} /> : <BellOff size={19} />}
    </button>
  );
  const row = (name: string, time: string, p?: Period) => (
    <li key={name}>
      <span>{name}</span>
      <span className="tabular-nums">{time}</span>
      {p ? bell(p) : null}
    </li>
  );

  return (
    <section className="prayer-day" aria-label={t("Today's prayer times")}>
      <DayNiche day={day} timeZone={timeZone} picked={picked} onLook={look} />

      <div className="day-side">
        <div className="day-five">
          {fard.map(p => {
            const isCurrent = p.id === current?.id || (p.id === 'isha' && current?.id === 'tahajjud');
            const isPast = !isCurrent && !beforeFajr && now >= p.end;
            return (
              <button
                type="button"
                key={p.id}
                className={`${isCurrent ? 'is-now ' : ''}${shown.id === p.id ? 'is-shown ' : ''}${isPast ? 'is-past' : ''}`}
                aria-pressed={shown.id === p.id}
                aria-current={isCurrent ? 'time' : undefined}
                onClick={() => pick(p.id)}
              >
                <span className="day-name">{t(p.name)}</span>
                <span className="day-time tabular-nums">{formatTime(new Date(p.start), timeZone, true)}</span>
              </button>
            );
          })}
        </div>

        {warning && (
          <p className="pd-warn tabular-nums">
            <Ban size={14} aria-hidden="true" />
            {shown.id === 'asr' ? t('Pray before {time}', { time: fmt(warning.start) }) : t('No salah from {time}', { time: fmt(warning.start) })}
          </p>
        )}
        {/* Its time here ends 15 minutes before Maghrib, which must not read as "too late" */}
        {shown.id === 'asr' && warning && <p className="pd-hint">{t('If late, still valid until sunset')}</p>}
        {(shown.id === 'sunset' || shown.id === 'tahajjud') && shown.hint && <p className="pd-hint">{t(shown.hint)}</p>}

        <div className="day-do">
          {shown.alertId && (
            <button type="button" className={isOn(shown.alertId) ? 'is-on' : ''} aria-pressed={isOn(shown.alertId)} onClick={() => onToggleAlert(shown.alertId!)}>
              {isOn(shown.alertId) ? <Bell size={17} aria-hidden="true" /> : <BellOff size={17} aria-hidden="true" />}
              <span>{t('{label} reminder', { label: labelOf(shown) })}</span>
            </button>
          )}
          <button type="button" aria-expanded={showMore} onClick={() => setShowMore(on => !on)}>
            <span>{t('More times')}</span> <ChevronDown size={17} aria-hidden="true" />
          </button>
        </div>

        <div className={`pd-collapse${showMore ? ' is-open' : ''}`}>
          <div inert={!showMore}>
            <div className="card pd-info">
              <ul className="pd-info-times">
                {row(t('Sahri until'), fmt(sahri))}
                {row(t('Iftar at'), fmt(byId('maghrib').start))}
                {row(t('Duha'), formatTimeRange(byId('duha').start, byId('duha').end, timeZone))}
                {row(t('Tahajjud'), formatTimeRange(byId('tahajjud').start, byId('tahajjud').end, timeZone), byId('tahajjud'))}
              </ul>
              <h3>{t('Forbidden times today')}</h3>
              <ul className="pd-info-times">
                {forbidden.map(p => row(labelOf(p), formatTimeRange(p.start, p.end, timeZone), p))}
              </ul>
              <details className="pd-why">
                <summary>{t('About these times')} <ChevronDown size={17} aria-hidden="true" /></summary>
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
              </details>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
