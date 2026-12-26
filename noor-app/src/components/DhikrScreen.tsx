import { DUAS } from '../data/duas';
import type { HadithView } from '../lib/hadithApi';
import { t } from '../lib/i18n';
import type { AppSettings } from '../types';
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
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">{t('Duas & Tasbih')}</h1>
          <p className="page-subtitle">{t('From the Quran and authentic hadith')}</p>
        </div>
      </div>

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
