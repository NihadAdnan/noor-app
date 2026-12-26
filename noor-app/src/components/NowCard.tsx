import { useEffect, useRef } from 'react';
import { usePrayerDay } from '../lib/prayerDay';
import type { AppSettings, PrayerItem } from '../types';
import { TimeStar } from './Khatam';

interface NowCardProps {
  settings: AppSettings;
  prayers: PrayerItem[];
  /** A new period has begun: refresh the schedule */
  onPrayerTime: () => void;
}

/** The top of the Today screen: which prayer it is now, how long is left, and what comes next. */
export function NowCard({ settings, prayers, onPrayerTime }: NowCardProps) {
  const { now, current, next, fmt } = usePrayerDay(settings, prayers);

  const id = current?.id;
  const shown = useRef(id);
  useEffect(() => {
    if (shown.current === id) return;
    shown.current = id;
    onPrayerTime();
  }, [id, onPrayerTime]);

  if (!current) return null;
  const until = fmt(current.end);
  const detail =
    current.kind === 'forbidden'
      ? `${current.note}, until ${until}`
      : `${current.kind === 'optional' ? 'Optional, ends' : 'Ends'} at ${until}`;

  return (
    <section className={`hero-card now-card${current.kind === 'forbidden' ? ' is-forbidden' : ''}`} aria-label="Now">
      <div className="hero-content now-main">
        <div className="now-text">
          <span className="now-arabic" lang="ar" dir="rtl">{current.arabic}</span>
          <h2 className="now-name">{current.kind === 'forbidden' ? 'No salah now' : current.name}</h2>
          <p className="now-until tabular-nums">{detail}</p>
        </div>
        <TimeStar left={current.end - now} total={current.end - current.start} />
      </div>
      <p className="hero-content now-next tabular-nums">
        <span>Next prayer</span>
        <strong>{next.name} at {fmt(next.time)}</strong>
      </p>
    </section>
  );
}
