import { digits, t } from '../lib/i18n';

const SIZE = 124;
const RING = 57;
const LENGTH = 2 * Math.PI * RING;
const two = (n: number) => String(n).padStart(2, '0');

/** Time left in the current period, to the second: a ring that empties. */
export function TimeRing({ left, total }: { left: number; total: number }) {
  // The clock ticks a moment after each full second, so the second that has just begun still counts
  const secs = Math.max(0, Math.ceil(left / 1000));
  const [h, m, s] = [Math.floor(secs / 3600), Math.floor((secs % 3600) / 60), secs % 60];
  const c = SIZE / 2;
  // Read out without the seconds: they would be old before they are spoken
  const spoken = h > 0 ? t('{h}h {m}m', { h, m }) : m > 0 ? t('{m} min', { m }) : t('{s}s', { s });
  return (
    <span className="time-ring" role="timer" aria-label={t('{text} left', { text: spoken })}>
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
      <span className="time-ring-time tabular-nums" aria-hidden="true">{digits(h > 0 ? `${h}:${two(m)}:${two(s)}` : `${two(m)}:${two(s)}`)}</span>
      <span className="time-ring-label" aria-hidden="true">{t('left')}</span>
    </span>
  );
}
