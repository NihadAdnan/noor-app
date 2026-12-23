import { useEffect, useMemo, useState } from 'react';
import { Ban, Info, ShieldCheck, TriangleAlert } from 'lucide-react';
import { formatCountdown } from '../lib/prayerUtils';
import { restrictionStatus, type RestrictedWindow } from '../lib/restrictedTimes';
import type { AppSettings } from '../types';

/** Forbidden and makruh prayer times for today, with a live countdown. */
export function RestrictedTimes({ settings }: { settings: AppSettings }) {
  const [now, setNow] = useState(() => new Date());
  const [showNotes, setShowNotes] = useState(false);
  useEffect(() => {
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, []);

  // Recalculate the windows once a minute (and when settings change), not every second
  const minute = Math.floor(now.getTime() / 60_000);
  const status = useMemo(
    () => restrictionStatus(settings.location, settings.calcMethod, settings.madhab, new Date(minute * 60_000 + 1)),
    [settings.location, settings.calcMethod, settings.madhab, minute]
  );
  // The minute-old status can lag by up to a minute at a boundary: settle it against the real clock
  const ms = now.getTime();
  const current =
    status.current && ms < status.current.end.getTime()
      ? status.current
      : status.today.find(w => w.start.getTime() <= ms && ms < w.end.getTime()) ?? null;
  const next =
    status.next.start.getTime() > ms
      ? status.next
      : status.today.find(w => w.start.getTime() > ms) ?? status.next;

  const secsTo = (d: Date) => Math.max(0, Math.floor((d.getTime() - ms) / 1000));

  return (
    <section className="card restricted-card" aria-label="Forbidden and makruh prayer times">
      <div className="row-between" style={{ padding: '14px 18px 10px' }}>
        <span className="fw-700" style={{ fontSize: 14 }}>Forbidden &amp; makruh times</span>
        <button className="link-btn text-xs" onClick={() => setShowNotes(v => !v)} aria-expanded={showNotes}>
          <Info size={13} /> {showNotes ? 'Hide' : 'Rulings'}
        </button>
      </div>

      <div style={{ padding: '0 14px' }}>
        {current ? (
          <div className={`restricted-now restricted-now-${current.kind}`} role="status">
            {current.kind === 'forbidden' ? <Ban size={18} /> : <TriangleAlert size={18} />}
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="fw-700" style={{ fontSize: 14 }}>
                {current.kind === 'forbidden' ? 'Do not pray now' : 'Nafl prayer is makruh now'} · {current.title}
              </div>
              <div className="text-xs" style={{ opacity: 0.85, marginTop: 2 }}>{current.detail}</div>
            </div>
            <div className="tabular-nums fw-700 restricted-count">
              ends in
              <br />
              {formatCountdown(secsTo(current.end))}
            </div>
          </div>
        ) : (
          <div className="restricted-now restricted-now-clear" role="status">
            <ShieldCheck size={18} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div className="fw-700" style={{ fontSize: 14 }}>No restriction right now</div>
              <div className="text-xs" style={{ opacity: 0.85, marginTop: 2 }}>
                Next: {next.title} ({next.kind === 'forbidden' ? 'forbidden' : 'makruh for nafl'})
              </div>
            </div>
            <div className="tabular-nums fw-700 restricted-count">
              starts in
              <br />
              {formatCountdown(secsTo(next.start))}
            </div>
          </div>
        )}
      </div>

      <div style={{ padding: '6px 0 4px' }}>
        {status.today.map(w => (
          <WindowRow key={w.id} w={w} active={current?.id === w.id} past={w.end.getTime() <= ms} />
        ))}
      </div>

      {showNotes && (
        <div className="text-xs muted restricted-notes">
          <p>
            <strong>Forbidden</strong> (no salah at all): from sunrise until about 15 minutes after it, at
            zawal when the sun is at its height, and while the sun sets. This comes from the hadith of
            ʿUqbah ibn ʿĀmir (Sahih Muslim 831).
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
      )}
    </section>
  );
}

function WindowRow({ w, active, past }: { w: RestrictedWindow; active: boolean; past: boolean }) {
  return (
    <div className={`restricted-row${active ? ' is-active' : ''}${past ? ' is-past' : ''}`}>
      <span className={`restricted-tag restricted-tag-${w.kind}`}>{w.kind === 'forbidden' ? 'Forbidden' : 'Makruh'}</span>
      <span className="fw-600" style={{ fontSize: 13, flex: 1 }}>{w.title}</span>
      <span className="text-xs muted tabular-nums">{w.range}</span>
    </div>
  );
}
