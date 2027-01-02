import { useState } from 'react';
import { Play } from 'lucide-react';
import { digits, t, tr } from '../lib/i18n';
import { PRAYER_SET, type Tasbih } from '../lib/useTasbih';
import type { PrayerItem } from '../types';

/** How long after a prayer begins the after-prayer tasbih is offered */
const OFFER_MS = 90 * 60 * 1000;
const R = 19;
const LENGTH = 2 * Math.PI * R;

interface TasbihPillProps {
  tasbih: Tasbih;
  prayers: PrayerItem[];
  now: Date;
  onOpen: () => void;
}

/** The tasbih at the very top of Today: the circle counts, the words open its page. After a prayer it offers 33 • 33 • 34. */
export function TasbihPill({ tasbih, prayers, now, onOpen }: TasbihPillProps) {
  const { count, step, preset, isDone, progress } = tasbih;
  const [beat, setBeat] = useState(0);

  // Offer the after-prayer set once per prayer, and never over a count in progress
  const idle = step === null && (count === 0 || isDone);
  const recent = prayers.filter(p => {
    const since = now.getTime() - p.time.getTime();
    return p.id !== 'sunrise' && since >= 0 && since < OFFER_MS;
  }).at(-1);
  const offer = idle && recent && tasbih.setDoneAt < recent.time.getTime() ? recent : null;

  return (
    <section className="tasbih-pill" aria-label={t('Tasbih counter')}>
      <button type="button" className="tasbih-pill-text" onClick={onOpen}>
        <strong>{offer ? digits('33 • 33 • 34') : tr(preset.label)}</strong>
        <small>
          {offer
            ? t('After {name}', { name: tr(offer.name) })
            : step !== null
              ? t('After prayer • {step} of {total}', { step: step + 1, total: PRAYER_SET.length })
              : t('Tasbih')}
        </small>
      </button>
      <button
        type="button"
        className="tasbih-pill-count"
        aria-label={offer ? t('Start the tasbih after {name}', { name: tr(offer.name) }) : undefined}
        onClick={() => {
          if (offer) void tasbih.startSet();
          else {
            tasbih.tap();
            setBeat(b => b + 1);
          }
        }}
      >
        <svg viewBox="0 0 44 44" aria-hidden="true">
          <circle cx="22" cy="22" r={R} />
          <circle className="is-done" cx="22" cy="22" r={R} strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - (offer ? 0 : progress))} style={{ opacity: !offer && progress === 0 ? 0 : 1 }} />
        </svg>
        {offer ? (
          <Play size={19} fill="currentColor" aria-hidden="true" />
        ) : (
          <>
            <span className="sr-only">{tr(preset.label)}: </span>
            <span key={beat} className={`tabular-nums${beat ? ' tap-pop' : ''}`}>{digits(count)}</span>
          </>
        )}
      </button>
    </section>
  );
}
