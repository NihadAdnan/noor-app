import { DUAS } from '../data/duas';
import type { HadithView } from '../lib/hadithApi';
import { t } from '../lib/i18n';
import type { AppSettings } from '../types';
import { PageTop } from './PageTop';
import { DuasPanel, type DuaView } from './DuasPanel';
import type { Tracker } from '../lib/tracker';
import type { Tasbih } from '../lib/useTasbih';
import { TasbihPanel } from './TasbihPanel';

interface DhikrScreenProps {
  settings: AppSettings;
  tab: 'tasbih' | 'duas';
  onTabChange: (tab: 'tasbih' | 'duas') => void;
  duaView: DuaView | null;
  onDuaViewChange: (view: DuaView | null) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenHadith: (view: HadithView) => void;
  search: string;
  onSearch: (search: string) => void;
  tasbih: Tasbih;
  /** null = not logged in */
  tracker: Tracker | null;
  onLogIn: () => void;
  onToast: (msg: string) => void;
}

export function DhikrScreen({
  settings,
  tab,
  onTabChange,
  duaView,
  onDuaViewChange,
  onUpdateSettings,
  onOpenHadith,
  search,
  onSearch,
  tasbih,
  tracker,
  onLogIn,
  onToast
}: DhikrScreenProps) {
  const duas = (
    <DuasPanel
      settings={settings}
      view={duaView}
      onViewChange={onDuaViewChange}
      search={search}
      onSearch={onSearch}
      onUpdateSettings={onUpdateSettings}
      onOpenHadith={onOpenHadith}
      onToast={onToast}
      tracker={tracker}
      onLogIn={onLogIn}
    />
  );
  // An open category is a page of its own
  if (tab === 'duas' && duaView) return duas;

  return (
    <div className="stack-md">
      {tab === 'tasbih' ? (
        <PageTop art="tasbih" title={t('Tasbih counter')} />
      ) : (
        <PageTop art="duas" title={t('Duas & Tasbih')} sub={t('From the Quran and authentic hadith')} />
      )}

      <div className="segmented">
        <button className={tab === 'duas' ? 'active' : ''} aria-pressed={tab === 'duas'} onClick={() => onTabChange('duas')}>
          {t('Duas ({count})', { count: DUAS.length })}
        </button>
        <button className={tab === 'tasbih' ? 'active' : ''} aria-pressed={tab === 'tasbih'} onClick={() => onTabChange('tasbih')}>
          {t('Tasbih counter')}
        </button>
      </div>

      {tab === 'tasbih' ? <TasbihPanel tasbih={tasbih} onOpenHadith={onOpenHadith} /> : duas}
    </div>
  );
}
