import { BookMarked, ChevronRight } from 'lucide-react';
import { todaysWork, useHifz } from '../../lib/hifz';
import { t } from '../../lib/i18n';

/** One line on Today: today's work, or a way to begin */
export function HifzCard({ onOpen }: { onOpen: () => void }) {
  const hifz = useHifz();
  const { fresh, recent, old } = todaysWork(hifz);
  const revise = recent.length + old.length;
  const isNew = !hifz.plan && hifz.portions.length === 0;
  const parts = [
    fresh.length > 0 && (fresh.length === 1 ? t('1 ayah to learn') : t('{n} ayahs to learn', { n: fresh.length })),
    revise > 0 && (revise === 1 ? t('1 part to revise') : t('{n} parts to revise', { n: revise }))
  ].filter(Boolean);
  return (
    <button type="button" className="card hifz-invite" onClick={onOpen}>
      <span className="dua-tile-icon"><BookMarked size={20} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="fw-700" style={{ display: 'block', fontSize: 'calc(15px * var(--type))' }}>{isNew ? t('Memorize the Quran') : t('Memorize')}</span>
        <span className="text-xs muted" style={{ display: 'block' }}>{isNew ? t('A little every day, with revision') : parts.length ? parts.join(' • ') : hifz.plan ? t('All done for today, alhamdulillah') : t('Nothing to revise today')}</span>
      </span>
      <ChevronRight size={18} color="var(--text-muted)" />
    </button>
  );
}
