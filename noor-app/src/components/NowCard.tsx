import { useEffect, useRef } from 'react';
import { t } from '../lib/i18n';
import type { PrayerDay } from '../lib/prayerDay';
import { TimeRing } from './TimeRing';

interface NowCardProps {
  day: PrayerDay;
  /** A new period has begun: refresh the schedule */
  onPrayerTime: () => void;
}

/** The top of the Today screen: which prayer it is now, how long is left, and what comes next. */
export function NowCard({ day, onPrayerTime }: NowCardProps) {
  const { now, current, next, fmt } = day;

  const id = current?.id;
  const shown = useRef(id);
  useEffect(() => {
    if (shown.current === id) return;
    shown.current = id;
    onPrayerTime();
  }, [id, onPrayerTime]);

  if (!current) return null;
  const time = fmt(current.end);
  const detail =
    current.kind === 'forbidden'
      ? t('{name}, until {time}', { name: t(current.note ?? current.name), time })
      : current.kind === 'optional'
        ? t('Optional, ends at {time}', { time })
        : t('Ends at {time}', { time });

  return (
    <section className={`now-card${current.kind === 'forbidden' ? ' is-forbidden' : ''}`} aria-label={t('Now')}>
      <div className="now-text">
        <h2 className="now-name">{current.kind === 'forbidden' ? t('No salah now') : t(current.name)}</h2>
        <p className="now-until tabular-nums">{detail}</p>
        <p className="now-next tabular-nums">
          <span>{t('Next prayer')}</span>
          <strong>{t('{name} at {time}', { name: t(next.name), time: fmt(next.time) })}</strong>
        </p>
      </div>
      <TimeRing left={current.end - now} total={current.end - current.start} />
    </section>
  );
}
