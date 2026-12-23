import { useEffect, useMemo, useState, type CSSProperties } from 'react';
import { Ban, Bell, BellOff, ChevronDown, ShieldCheck, TriangleAlert } from 'lucide-react';
import { formatCountdown, formatPrayerTime } from '../lib/prayerUtils';
import { restrictionStatus, type RestrictedWindow } from '../lib/restrictedTimes';
import type { AppSettings, PrayerItem } from '../types';

/*
 * Today's prayer times with the forbidden and makruh windows woven in:
 *  - a day timeline (Fajr → Isha) with striped forbidden stretches, gold makruh stretches
 *    and a glowing "now" marker that glides along,
 *  - a live status line (clear / makruh / forbidden) with its countdown,
 *  - slim window rows placed between the prayers in time order; the current one opens up.
 */

interface PrayerDayProps {
  settings: AppSettings;
  prayers: PrayerItem[];
  onToggleAlert: (prayerId: string) => void;
}

type Item = { type: 'prayer'; at: number; prayer: PrayerItem } | { type: 'window'; at: number; w: RestrictedWindow };

export function PrayerDay({ settings, prayers, onToggleAlert }: PrayerDayProps) {
  const [now, setNow] = useState(() => new Date());
  const [showNotes, setShowNotes] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Windows are recalculated once a minute (or when settings change), not every second
  const minute = Math.floor(now.getTime() / 60_000);
  const status = useMemo(
    () => restrictionStatus(settings.location, settings.calcMethod, settings.madhab, new Date(minute * 60_000 + 1)),
    [settings.location, settings.calcMethod, settings.madhab, minute]
  );
  const ms = now.getTime();
  const current = status.today.find(w => w.start.getTime() <= ms && ms < w.end.getTime()) ?? null;
  const next = status.today.find(w => w.start.getTime() > ms) ?? status.next;
  const secsTo = (d: Date) => Math.max(0, Math.floor((d.getTime() - ms) / 1000));

  // Timeline spans today's Fajr → Isha
  const dayStart = prayers[0]?.time.getTime() ?? ms;
  const dayEnd = prayers[prayers.length - 1]?.time.getTime() ?? ms + 1;
  const span = Math.max(1, dayEnd - dayStart);
  const pct = (t: number) => Math.min(100, Math.max(0, ((t - dayStart) / span) * 100));
  const nowPct = pct(ms);
  const nowInDay = ms >= dayStart && ms <= dayEnd;

  const items: Item[] = [
    ...prayers.map(p => ({ type: 'prayer' as const, at: p.time.getTime(), prayer: p })),
    ...status.today.map(w => ({ type: 'window' as const, at: w.start.getTime(), w }))
  ].sort((a, b) => a.at - b.at || (a.type === 'prayer' ? -1 : 1));

  const statusKey = current ? current.id : `clear-${next.id}`;
  const tz = settings.location.timeZone;

  return (
    <section className="card prayer-day" aria-label="Today's prayer times">
      <div className="row-between" style={{ padding: '14px 18px 4px' }}>
        <span className="fw-700" style={{ fontSize: 14 }}>Today's Prayer Times</span>
        <span className="text-xs muted">{settings.madhab} Asr</span>
      </div>

      {/* Day timeline */}
      <div className="pd-timeline-wrap">
        <div className="pd-timeline" role="img" aria-label="Day timeline with forbidden and makruh times">
          <div className="pd-elapsed" style={{ width: `${nowPct}%` }} />
          {status.today.map(w => (
            <div
              key={w.id}
              className={`pd-seg pd-seg-${w.kind}${current?.id === w.id ? ' is-active' : ''}`}
              style={{ left: `${pct(w.start.getTime())}%`, width: `${Math.max(1.8, pct(w.end.getTime()) - pct(w.start.getTime()))}%` }}
              title={`${w.title}: ${w.range}`}
            />
          ))}
          {prayers.map(p => (
            <span key={p.id} className={`pd-tick${p.status === 'done' ? ' is-done' : ''}`} style={{ left: `${pct(p.time.getTime())}%` }} />
          ))}
          <span
            className={`pd-now pd-now-${current?.kind ?? 'clear'}${nowInDay ? '' : ' is-outside'}`}
            style={{ left: `${nowPct}%` }}
            aria-hidden="true"
          />
        </div>
        <div className="pd-axis text-xs muted tabular-nums">
          <span>Fajr {prayers[0]?.formatted}</span>
          <span className="pd-legend">
            <i className="pd-key pd-key-forbidden" /> Forbidden
            <i className="pd-key pd-key-makruh" /> Makruh
          </span>
          <span>Isha {prayers[prayers.length - 1]?.formatted}</span>
        </div>
      </div>

      {/* Live status */}
      <div style={{ padding: '4px 14px 10px' }}>
        <div key={statusKey} className={`pd-status pd-status-${current?.kind ?? 'clear'}`} role="status">
          <span className="pd-status-icon">
            {current?.kind === 'forbidden' ? <Ban size={17} /> : current ? <TriangleAlert size={17} /> : <ShieldCheck size={17} />}
          </span>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="fw-700" style={{ fontSize: 13.5 }}>
              {current
                ? `${current.kind === 'forbidden' ? 'Forbidden now' : 'Nafl is makruh now'} · ${current.title}`
                : 'Clear to pray now'}
            </div>
            <div className="text-xs pd-status-sub">
              {current
                ? current.kind === 'forbidden'
                  ? 'Wait until it ends'
                  : 'Fard and qada are fine'
                : `Next: ${next.title.replace(/ \(.*\)$/, '')} at ${formatPrayerTime(next.start, tz)}`}
            </div>
          </div>
          <div className="pd-status-count tabular-nums">
            <span className="text-xs">{current ? 'ends in' : 'in'}</span>
            <strong>{formatCountdown(secsTo(current ? current.end : next.start))}</strong>
          </div>
        </div>
      </div>

      {/* Prayers with the windows in between */}
      <div className="pd-list">
        {items.map((it, i) =>
          it.type === 'prayer' ? (
            <PrayerRow
              key={it.prayer.id}
              p={it.prayer}
              index={i}
              alertOn={settings.prayerAlerts[it.prayer.id] ?? false}
              onToggleAlert={onToggleAlert}
            />
          ) : (
            <WindowRow
              key={it.w.id}
              w={it.w}
              index={i}
              active={current?.id === it.w.id}
              past={it.w.end.getTime() <= ms}
              countdown={current?.id === it.w.id ? formatCountdown(secsTo(it.w.end)) : null}
            />
          )
        )}
      </div>

      {/* Rulings */}
      <button className="pd-notes-toggle" onClick={() => setShowNotes(v => !v)} aria-expanded={showNotes}>
        About forbidden &amp; makruh times
        <ChevronDown size={15} className={showNotes ? 'is-open' : ''} />
      </button>
      <div className={`pd-collapse${showNotes ? ' is-open' : ''}`}>
        <div>
          <div className="text-xs muted pd-notes">
            <p>
              <strong>Forbidden</strong> (no salah at all): from sunrise until about 15 minutes after it, at zawal when
              the sun is at its height, and while the sun sets. This comes from the hadith of ʿUqbah ibn ʿĀmir (Sahih
              Muslim 831).
            </p>
            <p>
              <strong>Makruh</strong> (voluntary prayers only): after you have prayed Fajr until sunrise, and after you
              have prayed Asr until sunset (Sahih al-Bukhari 586). Fard and missed (qada) prayers are still allowed.
            </p>
            {settings.madhab === 'Hanafi' && (
              <p>
                Hanafi: if you have not yet prayed today&apos;s Asr, pray it even in the sunset period. It counts, but
                delaying it that long is disliked.
              </p>
            )}
            <p>The minute margins are the usual approximations. Follow your local masjid if it differs.</p>
          </div>
        </div>
      </div>
    </section>
  );
}

function PrayerRow({
  p,
  index,
  alertOn,
  onToggleAlert
}: {
  p: PrayerItem;
  index: number;
  alertOn: boolean;
  onToggleAlert: (id: string) => void;
}) {
  const isNext = p.status === 'next';
  return (
    <div
      className={`pd-row pd-prayer${isNext ? ' is-next' : ''}${p.status === 'done' ? ' is-done' : ''}`}
      style={{ '--i': index } as CSSProperties}
    >
      <div className="row" style={{ gap: 10 }}>
        <span className="pd-dot" />
        <span className="pd-name">{p.name}</span>
        <span className="font-arabic muted" style={{ fontSize: 16, lineHeight: 1.2 }}>
          {p.arabic}
        </span>
      </div>
      <div className="row" style={{ gap: 8 }}>
        <span className="tabular-nums pd-time">{p.formatted}</span>
        <button
          className="btn-icon"
          onClick={() => onToggleAlert(p.id)}
          aria-label={`Toggle ${p.name} reminder`}
          style={{ width: 30, height: 30, color: alertOn ? 'var(--primary)' : 'var(--text-faint)' }}
        >
          {alertOn ? <Bell size={15} /> : <BellOff size={15} />}
        </button>
      </div>
    </div>
  );
}

function WindowRow({
  w,
  index,
  active,
  past,
  countdown
}: {
  w: RestrictedWindow;
  index: number;
  active: boolean;
  past: boolean;
  countdown: string | null;
}) {
  return (
    <div
      className={`pd-row pd-window pd-window-${w.kind}${active ? ' is-active' : ''}${past ? ' is-past' : ''}`}
      style={{ '--i': index } as CSSProperties}
    >
      <div className="pd-window-head">
        <span className={`pd-tag pd-tag-${w.kind}`}>{w.kind === 'forbidden' ? 'Forbidden' : 'Makruh · nafl'}</span>
        <span className="pd-window-title">{w.title}</span>
        <span className="text-xs muted tabular-nums">{w.range}</span>
      </div>
      <div className={`pd-collapse${active ? ' is-open' : ''}`}>
        <div>
          <div className="pd-window-body text-xs">
            <span>{w.detail}</span>
            {countdown && (
              <span className="pd-window-count tabular-nums">
                ends in <strong>{countdown}</strong>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
