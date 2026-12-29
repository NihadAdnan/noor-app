import { BookMarked, ChevronRight } from 'lucide-react';
import { todaysWork, useHifz } from '../../lib/hifz';
import { t } from '../../lib/i18n';

/** On Today, but only for those who have made a plan */
export function HifzCard({ onOpen }: { onOpen: () => void }) {
  const hifz = useHifz();
  if (!hifz.plan) return null;
  const { fresh, recent, old } = todaysWork(hifz);
  const revise = recent.length + old.length;
  const parts = [
    fresh.length > 0 && (fresh.length === 1 ? t('1 ayah to learn') : t('{n} ayahs to learn', { n: fresh.length })),
    revise > 0 && (revise === 1 ? t('1 part to revise') : t('{n} parts to revise', { n: revise }))
  ].filter(Boolean);
  return (
    <button type="button" className="card tracker-invite" onClick={onOpen}>
      <span className="dua-tile-icon"><BookMarked size={20} /></span>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span className="fw-700" style={{ display: 'block', fontSize: 15 }}>{t('Memorize')}</span>
        <span className="text-xs muted" style={{ display: 'block' }}>{parts.length ? parts.join(' • ') : t('All done for today, alhamdulillah')}</span>
      </span>
      <ChevronRight size={18} color="var(--text-muted)" />
    </button>
  );
}
