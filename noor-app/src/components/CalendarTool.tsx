import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { ISLAMIC_EVENTS } from '../data/islamicData';
import { digits, formatDate, t, tr } from '../lib/i18n';
import { startsLabel } from '../lib/islamicEvents';
import {
  civilDay,
  effectiveHijriOffset,
  getHijriMonth,
  getUpcomingIslamicEvents,
  HIJRI_MONTHS,
  HIJRI_MONTHS_ARABIC,
  type HijriMonthDay
} from '../lib/prayerUtils';
import type { AppSettings } from '../types';

const DAY_MS = 24 * 60 * 60 * 1000;
const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MAX_MONTHS = 24;

// Days are handled as noon UTC (see civilDay), so they are always formatted in UTC
const format = (date: Date, options: Parameters<typeof formatDate>[1]) => formatDate(date, { ...options, timeZone: 'UTC' });
const longDate = (date: Date) => format(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const shortDate = (date: Date) => format(date, { weekday: 'short', day: 'numeric', month: 'short' });

/** 13th–15th. Not marked in Ramadan (every day is fasted) or on 13 Dhu al-Hijjah (a day of Tashriq). */
const isWhiteDay = (d: HijriMonthDay) => d.day >= 13 && d.day <= 15 && d.month !== 9 && !(d.month === 12 && d.day === 13);

const eventsOn = (d: HijriMonthDay) => ISLAMIC_EVENTS.filter(e => e.month === d.month && e.day === d.day);

function notesFor(d: HijriMonthDay): string[] {
  const notes = eventsOn(d).flatMap(e => (e.note ? [tr(e.note)] : []));
  if (d.month === 9) return [t('Ramadan: a day of obligatory fasting.'), ...notes];
  if ((d.month === 10 && d.day === 1) || (d.month === 12 && d.day >= 10 && d.day <= 13)) {
    return [...notes, t('Fasting is not allowed on this day.')];
  }
  if (isWhiteDay(d)) notes.push(t('White day: the Prophet ﷺ advised fasting the 13th, 14th and 15th (Tirmidhi 761).'));
  const weekday = d.date.getUTCDay();
  if (weekday === 1 || weekday === 4) notes.push(t('The Prophet ﷺ used to fast on Mondays and Thursdays (Tirmidhi 745).'));
  if (weekday === 5) notes.push(t('Friday: the day of Jumu‘ah.'));
  return notes;
}

interface CalendarToolProps {
  settings: AppSettings;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
}

/** The month we are in, written inside the moon phases at the top of the page */
export function HijriMonthName({ settings }: { settings: AppSettings }) {
  const [today] = useState(() => civilDay(new Date(), settings.location.timeZone));
  const month = getHijriMonth(today, 0, effectiveHijriOffset(settings.hijriOffset, settings.location)).find(d => d.date.getTime() === today.getTime())?.month;
  if (!month) return null;
  const name = HIJRI_MONTHS_ARABIC[month - 1];
  return <span className={`scene-month${name.length > 8 ? ' is-long' : ''}`} lang="ar" dir="rtl" aria-hidden="true">{name}</span>;
}

export function CalendarTool({ settings, onUpdateSettings }: CalendarToolProps) {
  const offset = effectiveHijriOffset(settings.hijriOffset, settings.location);
  const [today] = useState(() => civilDay(new Date(), settings.location.timeZone));
  const [monthIndex, setMonthIndex] = useState(0);
  const [selectedTime, setSelectedTime] = useState(today.getTime());

  const days = useMemo(() => getHijriMonth(today, monthIndex, offset), [today, monthIndex, offset]);
  const thisMonth = useMemo(() => getHijriMonth(today, 0, offset), [today, offset]);
  const events = useMemo(() => getUpcomingIslamicEvents(ISLAMIC_EVENTS, today, offset, 'UTC'), [today, offset]);

  const now = thisMonth.find(d => d.date.getTime() === today.getTime());
  const selected = days.find(d => d.date.getTime() === selectedTime);
  const first = days[0];
  const last = days[days.length - 1];
  const next = events[0];
  if (!first || !now) return <div className="card" style={{ padding: 20 }}>{t('The Hijri calendar is not available on this device.')}</div>;

  const openMonth = (index: number) => {
    setMonthIndex(index);
    setSelectedTime(index === 0 ? today.getTime() : getHijriMonth(today, index, offset)[0]?.date.getTime() ?? 0);
  };

  const openDate = (date: Date) => {
    for (let i = 0; i <= 13; i++) {
      if (getHijriMonth(today, i, offset).some(d => d.date.getTime() === date.getTime())) {
        setMonthIndex(i);
        setSelectedTime(date.getTime());
        document.getElementById('hijri-month')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
        return;
      }
    }
  };

  const selectedEvents = selected ? eventsOn(selected) : [];
  const selectedNotes = selected ? notesFor(selected) : [];

  return (
    <div className="stack-md">
      <section className="hero-card cal-hero">
        <div className="hero-content">
          <div style={{ fontSize: 13, opacity: 0.88 }}>{t('Today')}</div>
          <div className="cal-today">{t('{day} {month} {year} AH', { day: now.day, month: t(HIJRI_MONTHS[now.month - 1]), year: now.year })}</div>
          <div style={{ fontSize: 13, opacity: 0.92 }}>{longDate(today)}</div>
          {next && (
            <button type="button" className="cal-next" onClick={() => openDate(next.date)}>
              <span style={{ minWidth: 0 }}>
                <span style={{ fontSize: 12, opacity: 0.85, display: 'block' }}>{t('Next')}</span>
                <span className="fw-700">{tr(next.name)}</span>
              </span>
              <span className="tabular-nums" style={{ fontSize: 13, textAlign: 'right' }}>
                <span className="fw-700" style={{ display: 'block' }}>{startsLabel(next)}</span>
                {next.night ? t('From Maghrib, {date}', { date: shortDate(next.starts) }) : shortDate(next.starts)}
              </span>
            </button>
          )}
        </div>
      </section>

      <section className="card cal-month" id="hijri-month">
        <div className="row-between" style={{ marginBottom: 12 }}>
          <button className="btn-icon" onClick={() => openMonth(monthIndex - 1)} disabled={monthIndex <= -MAX_MONTHS} aria-label={t('Previous month')}>
            <ChevronLeft size={20} />
          </button>
          <div style={{ textAlign: 'center' }} aria-live="polite">
            <h2 style={{ fontSize: 17, fontWeight: 700, margin: 0 }}>{t(HIJRI_MONTHS[first.month - 1])} {digits(first.year)}</h2>
            <div className="text-xs muted">
              {format(first.date, { day: 'numeric', month: 'short' })} – {format(last.date, { day: 'numeric', month: 'short', year: 'numeric' })}
            </div>
          </div>
          <button className="btn-icon" onClick={() => openMonth(monthIndex + 1)} disabled={monthIndex >= MAX_MONTHS} aria-label={t('Next month')}>
            <ChevronRight size={20} />
          </button>
        </div>

        <div className="cal-grid">
          {WEEKDAYS.map(w => (
            <div key={w} className={`cal-weekday ${w === 'Fri' ? 'is-friday' : ''}`}>{t(w)}</div>
          ))}
          {days.map((d, i) => {
            const dayEvents = eventsOn(d);
            const time = d.date.getTime();
            const classes = [
              'cal-day',
              time === today.getTime() && 'is-today',
              time === selectedTime && 'is-selected',
              dayEvents.length > 0 && 'is-event',
              isWhiteDay(d) && 'is-white'
            ];
            return (
              <button
                type="button"
                key={time}
                className={classes.filter(Boolean).join(' ')}
                style={i === 0 ? { gridColumnStart: d.date.getUTCDay() + 1 } : undefined}
                onClick={() => setSelectedTime(time)}
                aria-pressed={time === selectedTime}
                aria-current={time === today.getTime() ? 'date' : undefined}
                aria-label={`${digits(d.day)} ${t(HIJRI_MONTHS[d.month - 1])}, ${longDate(d.date)}${dayEvents.map(e => `, ${tr(e.name)}`).join('')}`}
              >
                <span className="cal-hijri tabular-nums">{digits(d.day)}</span>
                <span className="cal-greg tabular-nums">
                  {d.date.getUTCDate() === 1 || i === 0 ? format(d.date, { day: 'numeric', month: 'short' }) : digits(d.date.getUTCDate())}
                </span>
                <span className="cal-dot" />
              </button>
            );
          })}
        </div>

        <div className="cal-legend text-xs muted">
          <span><i className="cal-key is-today" /> {t('Today')}</span>
          <span><i className="cal-key is-event" /> {t('Special day')}</span>
          <span><i className="cal-key is-white" /> {t('White day (fasting advised)')}</span>
          {monthIndex !== 0 && (
            <button className="btn btn-soft btn-sm" style={{ marginLeft: 'auto' }} onClick={() => openMonth(0)}>{t('Back to today')}</button>
          )}
        </div>

        {selected && (
          <div className="cal-detail">
            <div className="fw-700">
              {digits(selected.day)} {t(HIJRI_MONTHS[selected.month - 1])} {digits(selected.year)}
              {selectedEvents.map(e => <span key={e.name} className="pill pill-gold" style={{ marginLeft: 8 }}>{tr(e.name)}</span>)}
            </div>
            <div className="text-sm muted">{longDate(selected.date)}</div>
            {selectedEvents.some(e => e.night) && (
              <p className="text-sm">{t('The night begins at Maghrib on {date}.', { date: shortDate(new Date(selected.date.getTime() - DAY_MS)) })}</p>
            )}
            {selectedNotes.map(n => <p key={n} className="text-sm">{n}</p>)}
          </div>
        )}
      </section>

      <h2 className="settings-heading" style={{ margin: '6px 0 -4px' }}>{t('Upcoming days')}</h2>
      <div className="grid-2">
        {events.map(ev => (
          <button type="button" key={ev.name} className="card cal-event" onClick={() => openDate(ev.date)}>
            <span className="cal-date tabular-nums">
              <span className="cal-date-day">{digits(ev.starts.getUTCDate())}</span>
              <span>{format(ev.starts, { month: 'short' })}</span>
            </span>
            <span style={{ flex: 1, minWidth: 0 }}>
              <span className="fw-600 text-sm" style={{ display: 'block' }}>{tr(ev.name)}</span>
              <span className="text-xs muted" style={{ display: 'block' }}>{ev.hijri}</span>
              <span className="text-xs muted" style={{ display: 'block' }}>
                {ev.night
                  ? t('From Maghrib, {date}', { date: shortDate(ev.starts) })
                  : format(ev.date, { weekday: 'long', year: 'numeric', month: 'short', day: 'numeric' })}
              </span>
            </span>
            <span className="text-xs fw-600 tabular-nums" style={{ color: 'var(--gold-text)', whiteSpace: 'nowrap' }}>{startsLabel(ev)}</span>
          </button>
        ))}
      </div>

      <section className="card row-between" style={{ padding: 16, flexWrap: 'wrap' }}>
        <div style={{ flex: '1 1 240px' }}>
          <h2 className="text-sm fw-700" style={{ margin: 0 }}>{t('Does your local date differ?')}</h2>
          <p className="text-xs muted" style={{ margin: '2px 0 0', lineHeight: 1.6 }}>
            {t('Dates are estimates and can shift by a day with the moon sighting. Auto is set for Bangladesh when you are there.')}
          </p>
        </div>
        <div className="segmented">
          {([null, -1, 0, 1] as Array<number | null>).map(value => (
            <button
              key={String(value)}
              className={settings.hijriOffset === value ? 'active' : ''}
              aria-pressed={settings.hijriOffset === value}
              onClick={() => {
                onUpdateSettings({ hijriOffset: value });
                setMonthIndex(0);
                setSelectedTime(today.getTime());
              }}
            >
              {value === null ? t('Auto') : digits(value > 0 ? `+${value}` : value === 0 ? '0' : `−${-value}`)}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
