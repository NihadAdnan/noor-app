import { ChevronRight } from 'lucide-react';
import { PRAYER_SET, type Tasbih } from '../lib/useTasbih';
import type { PrayerItem } from '../types';
import { TasbihRing } from './TasbihRing';

/** How long after a prayer begins the after-prayer tasbih is offered */
const OFFER_MS = 90 * 60 * 1000;

interface TasbihCardProps {
  tasbih: Tasbih;
  prayers: PrayerItem[];
  now: Date;
  onOpen: () => void;
}

/** Working tasbih counter for the Today screen. */
export function TasbihCard({ tasbih, prayers, now, onOpen }: TasbihCardProps) {
  const { count, goal, step, preset, isDone } = tasbih;

  // Offer the after-prayer set once per prayer, and never over a count in progress
  const idle = step === null && (count === 0 || isDone);
  const recent = prayers.filter(p => {
    const since = now.getTime() - p.time.getTime();
    return p.id !== 'sunrise' && since >= 0 && since < OFFER_MS;
  }).at(-1);
  const offer = idle && recent && tasbih.setDoneAt < recent.time.getTime() ? recent : null;

  return (
    <section className="card tasbih-card" aria-label="Tasbih counter">
      <button type="button" className="tasbih-card-main" onClick={onOpen}>
        <span className="text-xs muted fw-600 tasbih-card-top">
          {offer ? `After ${offer.name}` : step !== null ? `After prayer • ${step + 1} of ${PRAYER_SET.length}` : 'Tasbih'}
          <ChevronRight size={13} />
        </span>
        <span className="fw-700 tasbih-card-title">{offer ? '33 • 33 • 34 tasbih' : preset.label}</span>
        <span className="text-xs muted">
          {offer
            ? 'SubhanAllah, Alhamdulillah, Allahu Akbar'
            : isDone
              ? `Completed ${goal}, alhamdulillah`
              : count === 0
                ? `Tap the circle to count • ${tasbih.today.toLocaleString('en-US')} today`
                : `${goal > 0 ? `${goal - count} to go` : 'Free count'} • ${tasbih.today.toLocaleString('en-US')} today`}
        </span>
      </button>
      {offer ? (
        <button type="button" className="btn btn-primary" onClick={tasbih.startSet} aria-label={`Start the tasbih after ${offer.name}`}>
          Start
        </button>
      ) : (
        <TasbihRing compact progress={tasbih.progress} label={`Count ${preset.label}, now ${count}`} onTap={tasbih.tap}>
          <span className="tasbih-count tabular-nums">{count}</span>
        </TasbihRing>
      )}
    </section>
  );
}
