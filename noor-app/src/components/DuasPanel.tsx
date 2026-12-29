import { useEffect, useState } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Car,
  ChevronDown,
  ChevronRight,
  CloudRain,
  Copy,
  HandHeart,
  HeartHandshake,
  Lightbulb,
  Moon,
  Plus,
  Sun,
  Users,
  Utensils,
  type LucideIcon
} from 'lucide-react';
import { feedback } from '../lib/feedback';
import { DUAS } from '../data/duas';
import type { HadithView } from '../lib/hadithApi';
import { DUA_SOUNDS_BN } from '../i18n/bnData';
import { gradeName, isBangla, reference, t, tr, type TKey } from '../lib/i18n';
import { hasWords } from '../lib/searchText';
import type { Tracker } from '../lib/tracker';
import type { AppSettings, DuaCategory, DuaItem } from '../types';
import { CheckDraw } from './SalahBeads';
import { PageTitle, Empty, ReadingOptions, SearchField } from './ui';

const SAVED_KEY = 'noor_duas_saved_v1';

const CATEGORIES: Array<{ id: DuaCategory; name: TKey; hint: TKey; icon: LucideIcon }> = [
  { id: 'morning', name: 'Morning & evening', hint: 'Start and end the day', icon: Sun },
  { id: 'sleep', name: 'Sleep', hint: 'Before you sleep', icon: Moon },
  { id: 'prayer', name: 'Prayer & mosque', hint: 'Wudu, adhan and salah', icon: BookOpen },
  { id: 'daily', name: 'Food & daily life', hint: 'Meals, fasting, rain', icon: Utensils },
  { id: 'travel', name: 'Home & travel', hint: 'Leaving and riding', icon: Car },
  { id: 'hardship', name: 'Hardship & illness', hint: 'Worry, loss, sickness', icon: CloudRain },
  { id: 'forgive', name: 'Forgiveness', hint: 'Turning back to Allah', icon: HeartHandshake },
  { id: 'family', name: 'Family', hint: 'Parents, spouse, children', icon: Users },
  { id: 'guidance', name: 'Guidance & knowledge', hint: 'Study, faith, a firm heart', icon: Lightbulb }
];

export type DuaView = DuaCategory | 'saved';

function loadSaved(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(s => typeof s === 'string') : [];
  } catch {
    return [];
  }
}

/** A dua that fits the time of day; in between, a different one each day. */
function duaForNow(now: Date): DuaItem {
  const hour = now.getHours();
  const id = hour >= 4 && hour < 11 ? 'dua-morning' : hour >= 17 && hour < 21 ? 'dua-sayyid' : hour >= 21 || hour < 4 ? 'dua-sleep' : null;
  const day = Math.floor(now.getTime() / 86400000);
  const anytime = DUAS.filter(d => d.category === 'guidance' || d.category === 'family');
  return DUAS.find(d => d.id === id) ?? anytime[day % anytime.length];
}

interface DuasPanelProps {
  settings: AppSettings;
  view: DuaView | null;
  onViewChange: (view: DuaView | null) => void;
  search: string;
  onSearch: (search: string) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenHadith: (view: HadithView) => void;
  onToast: (msg: string) => void;
  /** null = not logged in */
  tracker: Tracker | null;
  onLogIn: () => void;
}

export function DuasPanel({ settings, view, onViewChange, search: query, onSearch, onUpdateSettings, onOpenHadith, onToast, tracker, onLogIn }: DuasPanelProps) {
  const [saved, setSaved] = useState<string[]>(loadSaved);
  const [suggested] = useState(() => duaForNow(new Date()));
  const [showSuggested, setShowSuggested] = useState(false);
  /** The dua whose button was tapped without an account */
  const [asked, setAsked] = useState<string | null>(null);

  useEffect(() => {
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch { /* ignore */ }
  }, [saved]);

  const copy = async (d: DuaItem) => {
    const text = [tr(d.title), d.arabic, isBangla() ? (DUA_SOUNDS_BN[d.id] ?? d.transliteration) : d.transliteration, settings.translationLang !== 'bn' && d.english, settings.translationLang !== 'en' && d.bangla, `[${reference(d.reference)}]`];
    try {
      await navigator.clipboard.writeText(text.filter(Boolean).join('\n\n'));
      onToast(t('Dua copied with its reference'));
    } catch {
      onToast(t('Could not copy'));
    }
  };

  const toggleSaved = (d: DuaItem) => {
    const exists = saved.includes(d.id);
    feedback(exists ? 'unmark' : 'mark');
    setSaved(prev => (exists ? prev.filter(id => id !== d.id) : [d.id, ...prev]));
    onToast(exists ? t('Removed from saved duas') : t('Dua saved'));
  };

  const card = (d: DuaItem) => (
    <DuaCard
      key={d.id}
      dua={d}
      settings={settings}
      isSaved={saved.includes(d.id)}
      onCopy={() => copy(d)}
      onToggleSaved={() => toggleSaved(d)}
      onOpenHadith={onOpenHadith}
      readToday={tracker?.get(tracker.today, `dua:${d.id}`) ?? 0}
      onRead={() => {
        if (tracker) {
          feedback('mark');
          tracker.change(tracker.today, `dua:${d.id}`, n => n + 1);
        } else setAsked(d.id);
      }}
      askLogIn={asked === d.id && !tracker}
      onLogIn={onLogIn}
    />
  );

  const readingOptions = <ReadingOptions settings={settings} onUpdateSettings={onUpdateSettings} pronunciation />;

  if (view) {
    const category = CATEGORIES.find(c => c.id === view);
    const list = view === 'saved' ? DUAS.filter(d => saved.includes(d.id)) : DUAS.filter(d => d.category === view);
    return (
      <div className="stack-md">
        <PageTitle
          title={t(category?.name ?? 'Saved duas')}
          sub={t(list.length === 1 ? '{count} dua' : '{count} duas', { count: list.length })}
          onBack={() => onViewChange(null)}
        />
        {list.length > 0 && readingOptions}
        {list.length ? list.map(card) : (
          <Empty>{t('Tap the bookmark on a dua to keep it here.')}</Empty>
        )}
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const results = DUAS.filter(d =>
    [d.title, tr(d.title), d.english, d.bangla, d.transliteration, d.reference, reference(d.reference), d.when ?? '', tr(CATEGORIES.find(c => c.id === d.category)?.name ?? '')]
      .some(t => hasWords(t, q))
  );

  return (
    <div className="stack-md">
      <SearchField value={query} onChange={onSearch} placeholder={t('Search: travel, worry, sleep…')} label={t('Search duas')} />

      {q ? (
        <>
          <div className="text-sm muted" role="status">{results.length ? t('{results} found', { results: results.length }) : t('No duas match “{query}”.', { query: query.trim() })}</div>
          {results.length > 0 && readingOptions}
          {results.map(card)}
        </>
      ) : (
        <>
          <button type="button" className="hero-card dua-hero" aria-expanded={showSuggested} onClick={() => setShowSuggested(v => !v)}>
            <span className="hero-content">
              <span className="dua-hero-kind">{t('A dua for now')}</span>
              <span className="dua-hero-title">{tr(suggested.title)}</span>
            </span>
            <ChevronDown size={20} aria-hidden="true" />
          </button>
          {showSuggested && card(suggested)}

          <div className="dua-grid">
            {CATEGORIES.map(({ id, name, hint, icon: Icon }) => (
              <button type="button" key={id} className="card dua-tile" onClick={() => onViewChange(id)}>
                <span className="dua-tile-icon"><Icon size={20} /></span>
                <span style={{ minWidth: 0 }}>
                  <span className="fw-600 text-sm" style={{ display: 'block' }}>{t(name)}</span>
                  <span className="text-xs muted" style={{ display: 'block' }}>{t(hint)}</span>
                  <span className="text-xs muted tabular-nums" style={{ display: 'block' }}>{t('{count} duas', { count: DUAS.filter(d => d.category === id).length })}</span>
                </span>
              </button>
            ))}
          </div>

          <button type="button" className="card row-between dua-saved" onClick={() => onViewChange('saved')}>
            <span className="row"><Bookmark size={18} color="var(--gold)" /> <span className="fw-600 text-sm">{t('Saved duas ({saved})', { saved: saved.length })}</span></span>
            <ChevronRight size={18} color="var(--text-muted)" />
          </button>
          <p className="text-xs muted" style={{ margin: 0, lineHeight: 1.65 }}>
            {t('Every dua here comes from the Quran or from a hadith graded sahih or hasan.')}
          </p>
        </>
      )}
    </div>
  );
}

interface DuaCardProps {
  dua: DuaItem;
  settings: AppSettings;
  isSaved: boolean;
  onCopy: () => void;
  onToggleSaved: () => void;
  onOpenHadith: (view: HadithView) => void;
  readToday: number;
  onRead: () => void;
  /** Offers to log in, on the spot */
  askLogIn: boolean;
  onLogIn: () => void;
}

function DuaCard({ dua: d, settings, isSaved, onCopy, onToggleSaved, onOpenHadith, readToday, onRead, askLogIn, onLogIn }: DuaCardProps) {
  const lang = settings.translationLang;
  const title = tr(d.title);
  return (
    <article className="card dua-card">
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div>
          <h2 style={{ fontSize: 16, fontWeight: 700, margin: 0 }}>{title}</h2>
          {d.when && <div className="text-xs" style={{ color: 'var(--gold-text)', marginTop: 2 }}>{tr(d.when)}</div>}
        </div>
        <div className="row" style={{ gap: 0, flexShrink: 0, margin: '-8px -8px 0 0' }}>
          <button className="btn-icon" onClick={onCopy} aria-label={t('Copy: {title}', { title })}><Copy size={16} /></button>
          <button
            className="btn-icon"
            onClick={onToggleSaved}
            aria-label={t('Save: {title}', { title })}
            aria-pressed={isSaved}
            style={{ color: isSaved ? 'var(--gold-text)' : undefined }}
          >
            {isSaved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
          </button>
        </div>
      </div>
      <p className="ayah-arabic" lang="ar" style={{ fontSize: Math.max(20, settings.arabicFontSize - 3), margin: '8px 0 12px' }}>{d.arabic}</p>
      {settings.showTransliteration && <p className="text-sm dua-translit">{isBangla() ? (DUA_SOUNDS_BN[d.id] ?? d.transliteration) : d.transliteration}</p>}
      {lang !== 'bn' && <p className="text-sm dua-text">{d.english}</p>}
      {lang !== 'en' && <p className="text-sm dua-text" lang="bn">{d.bangla}</p>}
      <button type="button" className={`btn btn-soft btn-sm dua-read ${readToday > 0 ? 'is-read' : ''}`} onClick={onRead}>
        {readToday > 0 ? (
          <>
            <CheckDraw key={readToday} size={16} /> {readToday === 1 ? t('Read today') : t('Read {readToday} times today', { readToday })} <Plus size={14} />
          </>
        ) : (
          <>
            <HandHeart size={15} /> {t('I read this')}
          </>
        )}
      </button>
      {askLogIn && (
        <div className="dua-ask" role="status">
          <p>{t('The tracker can remember which duas you read each day. It needs a free account.')}</p>
          <button type="button" className="btn btn-primary btn-sm" onClick={onLogIn}>{t('Log in')}</button>
        </div>
      )}
      <footer className="dua-ref text-xs muted">
        <span>{reference(d.reference)}{d.grade && ` • ${gradeName(d.grade)}`}</span>
        {d.hadith && (
          <button type="button" onClick={() => onOpenHadith(d.hadith!)}>
            {t('Read the hadith')} <ChevronRight size={13} />
          </button>
        )}
      </footer>
    </article>
  );
}
