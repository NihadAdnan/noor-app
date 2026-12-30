import { ChevronRight } from 'lucide-react';
import { digits, num, t, tr } from '../lib/i18n';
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
    <section className="card tasbih-card" aria-label={t('Tasbih counter')}>
      <button type="button" className="tasbih-card-main" onClick={onOpen}>
        <span className="text-xs muted fw-600 tasbih-card-top">
          {offer ? t('After {name}', { name: tr(offer.name) }) : step !== null ? t('After prayer • {step} of {total}', { step: step + 1, total: PRAYER_SET.length }) : t('Tasbih')}
          <ChevronRight size={13} />
        </span>
        <span className="fw-700 tasbih-card-title">{offer ? t('33 • 33 • 34 tasbih') : tr(preset.label)}</span>
        <span className="text-xs muted">
          {offer
            ? t('SubhanAllah, Alhamdulillah, Allahu Akbar')
            : isDone
              ? t('Completed {goal}, alhamdulillah', { goal })
              : count === 0
                ? t('Tap the circle to count • {today} today', { today: num(tasbih.today) })
                : goal > 0 ? t('{goal} to go • {today} today', { goal: goal - count, today: num(tasbih.today) }) : t('Free count • {today} today', { today: num(tasbih.today) })}
        </span>
      </button>
      {offer ? (
        <button type="button" className="btn btn-primary" onClick={() => void tasbih.startSet()} aria-label={t('Start the tasbih after {name}', { name: tr(offer.name) })}>
          {t('Start')}
        </button>
      ) : (
        <TasbihRing compact progress={tasbih.progress} label={t('Count {label}, now {count}', { label: tr(preset.label), count })} onTap={tasbih.tap}>
          <span className="tasbih-count tabular-nums">{digits(count)}</span>
        </TasbihRing>
      )}
    </section>
  );
}
