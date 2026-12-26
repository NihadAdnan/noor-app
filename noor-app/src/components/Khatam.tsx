import { t } from '../lib/i18n';

/** Outline of the khatam, the eight-pointed star of Islamic geometry (two squares, one turned 45°). */
function star(center: number, radius: number): string {
  const inner = (radius * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8);
  return Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? inner : radius;
    const a = (i * Math.PI) / 8;
    return `${(center + r * Math.cos(a)).toFixed(2)},${(center + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}

const SIZE = 144;
const RING = 47;
const LENGTH = 2 * Math.PI * RING;

/** Time left in the current period: a ring that empties, set in a khatam. */
export function TimeStar({ left, total }: { left: number; total: number }) {
  const secs = Math.max(0, Math.floor(left / 1000));
  const h = Math.floor(secs / 3600);
  const m = Math.floor((secs % 3600) / 60);
  // Seconds only matter in the last hour
  const text = h > 0 ? t('{h}h {m}m', { h, m }) : m > 0 ? t('{m}m {s}s', { m, s: secs % 60 }) : t('{s}s', { s: secs });
  const c = SIZE / 2;
  return (
    <span className="time-star" role="timer" aria-label={t('{text} left', { text })}>
      <svg viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden="true">
        <polygon className="time-star-shape" points={star(c, c - 2)} />
        <circle className="time-star-track" cx={c} cy={c} r={RING} />
        <circle
          className="time-star-left"
          cx={c}
          cy={c}
          r={RING}
          transform={`rotate(-90 ${c} ${c})`}
          strokeDasharray={LENGTH}
          strokeDashoffset={LENGTH * (1 - Math.min(1, Math.max(0, left / total)))}
        />
      </svg>
      <span className="time-star-time tabular-nums">{text}</span>
      <span className="time-star-label">{t('left')}</span>
    </span>
  );
}

/** A small khatam between two passages, like the marks that part verses in a mushaf. */
export function KhatamRule() {
  return (
    <div className="khatam-rule" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 22 22">
        <polygon points={star(11, 10)} />
        <circle cx="11" cy="11" r="3" />
      </svg>
    </div>
  );
}
