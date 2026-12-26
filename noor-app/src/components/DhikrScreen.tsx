import { useState } from 'react';
import { DUAS } from '../data/duas';
import type { HadithView } from '../lib/hadithApi';
import type { AppSettings } from '../types';
import { DuasPanel, type DuaView } from './DuasPanel';
import type { Tracker } from '../lib/tracker';
import type { Tasbih } from '../lib/useTasbih';
import { TasbihPanel } from './TasbihPanel';

interface DhikrScreenProps {
  settings: AppSettings;
  duaView: DuaView | null;
  onDuaViewChange: (view: DuaView | null) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenHadith: (view: HadithView) => void;
  initialSubTab?: 'tasbih' | 'duas';
  tasbih: Tasbih;
  /** null = not logged in */
  tracker: Tracker | null;
  onLogIn: () => void;
  onToast: (msg: string) => void;
}

export function DhikrScreen({
  settings,
  duaView,
  onDuaViewChange,
  onUpdateSettings,
  onOpenHadith,
  initialSubTab = 'duas',
  tasbih,
  tracker,
  onLogIn,
  onToast
}: DhikrScreenProps) {
  const [subTab, setSubTab] = useState<'tasbih' | 'duas'>(initialSubTab);

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Duas & Tasbih</h1>
          <p className="page-subtitle">From the Quran and authentic hadith</p>
        </div>
      </div>

      <div className="segmented">
        <button className={subTab === 'duas' ? 'active' : ''} onClick={() => setSubTab('duas')}>
          Duas ({DUAS.length})
        </button>
        <button className={subTab === 'tasbih' ? 'active' : ''} onClick={() => setSubTab('tasbih')}>
          Tasbih counter
        </button>
      </div>

      {subTab === 'tasbih' ? (
        <TasbihPanel
          tasbih={tasbih}
          onOpenHadith={onOpenHadith}
        />
      ) : (
        <DuasPanel
          settings={settings}
          view={duaView}
          onViewChange={onDuaViewChange}
          onUpdateSettings={onUpdateSettings}
          onOpenHadith={onOpenHadith}
          onToast={onToast}
          tracker={tracker}
          onLogIn={onLogIn}
        />
      )}
    </div>
  );
}
