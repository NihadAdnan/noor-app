import { t } from '../lib/i18n';

const SIZE = 116;
const RING = 53;
const LENGTH = 2 * Math.PI * RING;

/** Time left in the current period: a ring that empties. */
export function TimeRing({ left, total }: { left: number; total: number }) {
  const secs = Math.max(0, Math.floor(left / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  // Seconds only matter in the last hour
  const text = h > 0 ? t('{h}h {m}m', { h, m }) : m > 0 ? t('{m}m {s}s', { m, s: secs % 60 }) : t('{s}s', { s: secs });
  const c = SIZE / 2;
  return (
    <span className="time-ring" role="timer" aria-label={t('{text} left', { text })}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        <circle className="time-ring-track" cx={c} cy={c} r={RING} />
        <circle
          className="time-ring-left"
          cx={c}
          cy={c}
          r={RING}
          transform={`rotate(-90 ${c} ${c})`}
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - Math.min(1, Math.max(0, left / total)))}
        />
      </svg>
      <span className="time-ring-time tabular-nums">{text}</span>
      <span className="time-ring-label">{t('left')}</span>
    </span>
  );
}
