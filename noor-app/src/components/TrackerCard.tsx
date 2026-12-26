import { ArrowRight, ChevronRight, ListChecks } from 'lucide-react';
import { PRAYED, type SalahId, type Tracker } from '../lib/tracker';
import { ProgressRing } from './ProgressRing';
import { SalahBeads } from './SalahBeads';

interface TrackerCardProps {
  /** null = not logged in */
  tracker: Tracker | null;
  isAhead: (id: SalahId) => boolean;
  onOpen: () => void;
}

/** Today's tracker on the home page: marks a prayer with one tap. */
export function TrackerCard({ tracker, isAhead, onOpen }: TrackerCardProps) {
  if (!tracker) {
    return (
      <button type="button" className="card tracker-invite" onClick={onOpen}>
        <span className="dua-tile-icon"><ListChecks size={20} /></span>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="fw-700" style={{ display: 'block', fontSize: 15 }}>Track your salah and good deeds</span>
          <span className="text-xs muted" style={{ display: 'block' }}>Log in once and start fresh every day</span>
        </span>
        <ArrowRight size={18} color="var(--primary)" />
      </button>
    );
  }

  const { today } = tracker;
  const deeds = tracker.trackersOn(today);
  const progress = tracker.score(today);
  return (
    <section className="card tracker-card" aria-label="My tracker">
      <button type="button" className="tracker-card-top" onClick={onOpen}>
        <ProgressRing progress={progress} size={46} width={5}>
          <span className="tabular-nums" style={{ fontSize: 11, fontWeight: 700 }}>{Math.floor(progress * 100)}%</span>
        </ProgressRing>
        <span style={{ flex: 1, minWidth: 0 }}>
          <span className="fw-700" style={{ display: 'block', fontSize: 15 }}>My tracker</span>
          <span className="text-xs muted" style={{ display: 'block' }}>
            {tracker.isExcused(today) ? 'Excused from salah' : `${tracker.prayed(today)} of 5 prayers`}
            {deeds.length > 0 && ` • ${tracker.deedsDone(today)} of ${deeds.length} good deeds`}
          </span>
        </span>
        <ChevronRight size={18} color="var(--text-muted)" />
      </button>
      {!tracker.isExcused(today) && (
        <SalahBeads
          tracker={tracker}
          day={today}
          isAhead={isAhead}
          onTap={id =>
            // One tap marks it; how it was prayed is chosen (or undone) on the tracker page
            tracker.get(today, `salah:${id}`) > 0 ? onOpen() : tracker.change(today, `salah:${id}`, () => PRAYED.onTime)
          }
        />
      )}
    </section>
  );
}
