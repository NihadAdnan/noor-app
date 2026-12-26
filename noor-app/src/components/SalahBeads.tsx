import { Users } from 'lucide-react';
import { t, type TKey } from '../lib/i18n';
import { PRAYED, SALAH, salahName, type SalahId, type Tracker } from '../lib/tracker';

const HOW: Record<number, TKey> = {
  [PRAYED.onTime]: 'prayed on time',
  [PRAYED.jamaah]: "prayed in jama'ah",
  [PRAYED.late]: 'made up late'
};

interface SalahBeadsProps {
  tracker: Tracker;
  day: string;
  /** Prayers whose time has not come yet */
  isAhead: (id: SalahId) => boolean;
  selected?: SalahId | null;
  onTap: (id: SalahId) => void;
}

/** The five prayers as beads on a string; the string fills up to the last one prayed. */
export function SalahBeads({ tracker, day, isAhead, selected, onTap }: SalahBeadsProps) {
  const states = SALAH.map(id => tracker.get(day, `salah:${id}`));
  const last = states.findLastIndex(s => s > 0);
  return (
    <div className="beads" style={{ ['--filled' as string]: Math.max(0, last) / (SALAH.length - 1) }}>
      {SALAH.map((id, i) => {
        const state = states[i];
        const name = t(salahName(id, day));
        return (
          <button
            type="button"
            key={id}
            className={`bead ${state === PRAYED.late ? 'is-late' : state > 0 ? 'is-done' : ''} ${selected === id ? 'is-selected' : ''}`}
            aria-label={`${name}, ${t(HOW[state] ?? (isAhead(id) ? 'not yet time' : 'not marked'))}`}
            aria-pressed={state > 0}
            disabled={state === 0 && isAhead(id)}
            onClick={() => onTap(id)}
          >
            <span className="bead-dot">
              {state > 0 && <CheckDraw />}
              {state === PRAYED.jamaah && <span className="bead-badge"><Users size={10} strokeWidth={3} /></span>}
            </span>
            <span className="bead-name">{name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** A check mark that draws itself */
export function CheckDraw({ size = 22 }: { size?: number }) {
  return (
    <svg className="check-draw" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true">
      <path d="M5 12.5l4.6 4.6L19 7.6" pathLength={1} />
    </svg>
  );
}
