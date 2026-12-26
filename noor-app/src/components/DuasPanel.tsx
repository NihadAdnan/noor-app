import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  BookOpen,
  Car,
  ChevronRight,
  CloudRain,
  Copy,
  HandHeart,
  HeartHandshake,
  Lightbulb,
  Moon,
  Plus,
  Search,
  Sun,
  Users,
  Utensils,
  type LucideIcon
} from 'lucide-react';
import { feedback } from '../lib/feedback';
import { DUAS } from '../data/duas';
import type { HadithView } from '../lib/hadithApi';
import type { Tracker } from '../lib/tracker';
import type { AppSettings, DuaCategory, DuaItem, TranslationLang } from '../types';
import { CheckDraw } from './SalahBeads';

const SAVED_KEY = 'noor_duas_saved_v1';

const CATEGORIES: Array<{ id: DuaCategory; name: string; hint: string; icon: LucideIcon }> = [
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
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onOpenHadith: (view: HadithView) => void;
  onToast: (msg: string) => void;
  /** null = not logged in */
  tracker: Tracker | null;
  onLogIn: () => void;
}

export function DuasPanel({ settings, view, onViewChange, onUpdateSettings, onOpenHadith, onToast, tracker, onLogIn }: DuasPanelProps) {
  const [query, setQuery] = useState('');
  const [saved, setSaved] = useState<string[]>(loadSaved);
  const [suggested] = useState(() => duaForNow(new Date()));

  useEffect(() => {
    try { localStorage.setItem(SAVED_KEY, JSON.stringify(saved)); } catch { /* ignore */ }
  }, [saved]);

  const copy = async (d: DuaItem) => {
    const text = [d.title, d.arabic, d.transliteration, settings.translationLang !== 'bn' && d.english, settings.translationLang !== 'en' && d.bangla, `[${d.reference}]`];
    try {
      await navigator.clipboard.writeText(text.filter(Boolean).join('\n\n'));
      onToast('Dua copied with its reference');
    } catch {
      onToast('Could not copy');
    }
  };

  const toggleSaved = (d: DuaItem) => {
    const exists = saved.includes(d.id);
    feedback(exists ? 'unmark' : 'mark');
    setSaved(prev => (exists ? prev.filter(id => id !== d.id) : [d.id, ...prev]));
    onToast(exists ? 'Removed from saved duas' : 'Dua saved');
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
        } else {
          onToast('Log in to track the duas you read');
          onLogIn();
        }
      }}
    />
  );

  const readingOptions = (
    <div className="row dua-options">
      {(['en', 'bn', 'both'] as TranslationLang[]).map(lang => (
        <button
          key={lang}
          className={`btn btn-sm ${settings.translationLang === lang ? 'btn-soft' : 'btn-outline'}`}
          aria-pressed={settings.translationLang === lang}
          onClick={() => onUpdateSettings({ translationLang: lang })}
        >
          {lang === 'en' ? 'English' : lang === 'bn' ? 'বাংলা' : 'Both'}
        </button>
      ))}
      <button
        className={`btn btn-sm ${settings.showTransliteration ? 'btn-soft' : 'btn-outline'}`}
        aria-pressed={settings.showTransliteration}
        onClick={() => onUpdateSettings({ showTransliteration: !settings.showTransliteration })}
      >
        Pronunciation
      </button>
    </div>
  );

  if (view) {
    const category = CATEGORIES.find(c => c.id === view);
    const list = view === 'saved' ? DUAS.filter(d => saved.includes(d.id)) : DUAS.filter(d => d.category === view);
    return (
      <div className="stack-md">
        <div className="row" style={{ gap: 12 }}>
          <button className="btn btn-outline" style={{ padding: '7px 11px' }} onClick={() => onViewChange(null)} aria-label="Back to all duas">
            <ArrowLeft size={18} />
          </button>
          <div>
            <h2 style={{ fontSize: 19, fontWeight: 700, margin: 0 }}>{category?.name ?? 'Saved duas'}</h2>
            <div className="text-xs muted">{list.length} {list.length === 1 ? 'dua' : 'duas'}</div>
          </div>
        </div>
        {readingOptions}
        {list.length ? list.map(card) : (
          <div className="card muted text-sm" style={{ padding: 32, textAlign: 'center' }}>Tap the bookmark on a dua to keep it here.</div>
        )}
      </div>
    );
  }

  const q = query.trim().toLowerCase();
  const results = DUAS.filter(d =>
    [d.title, d.english, d.bangla, d.transliteration, d.reference, d.when ?? '', CATEGORIES.find(c => c.id === d.category)?.name ?? '']
      .some(t => t.toLowerCase().includes(q))
  );

  return (
    <div className="stack-md">
      <div style={{ position: 'relative' }}>
        <Search size={16} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }} />
        <input
          className="input-field"
          style={{ paddingLeft: 40 }}
          placeholder="Search: travel, worry, ঘুম…"
          aria-label="Search duas"
          value={query}
          onChange={e => setQuery(e.target.value)}
        />
      </div>

      {q ? (
        <>
          <div className="text-sm muted" role="status">{results.length ? `${results.length} found` : `No duas match “${query.trim()}”.`}</div>
          {results.map(card)}
        </>
      ) : (
        <>
          <section className="hero-card dua-hero">
            <div className="hero-content">
              <div style={{ fontSize: 12, opacity: 0.85 }}>A dua for now • {suggested.title}</div>
              <p className="font-arabic dua-hero-arabic" lang="ar">{suggested.arabic}</p>
              <p style={{ margin: 0, fontSize: 14, lineHeight: 1.6, opacity: 0.94 }}>
                {settings.translationLang === 'bn' ? suggested.bangla : suggested.english}
              </p>
              <button type="button" className="dua-hero-link" onClick={() => onViewChange(suggested.category)}>
                {suggested.reference} <ChevronRight size={15} />
              </button>
            </div>
          </section>

          <div className="dua-grid">
            {CATEGORIES.map(({ id, name, hint, icon: Icon }) => (
              <button type="button" key={id} className="card dua-tile" onClick={() => onViewChange(id)}>
                <span className="dua-tile-icon"><Icon size={20} /></span>
                <span style={{ minWidth: 0 }}>
                  <span className="fw-600 text-sm" style={{ display: 'block' }}>{name}</span>
                  <span className="text-xs muted" style={{ display: 'block' }}>{hint}</span>
                  <span className="text-xs muted tabular-nums" style={{ display: 'block' }}>{DUAS.filter(d => d.category === id).length} duas</span>
                </span>
              </button>
            ))}
          </div>

          <button type="button" className="card row-between dua-saved" onClick={() => onViewChange('saved')}>
            <span className="row"><Bookmark size={18} color="var(--gold)" /> <span className="fw-600 text-sm">Saved duas ({saved.length})</span></span>
            <ChevronRight size={18} color="var(--text-muted)" />
          </button>
          <p className="text-xs muted" style={{ margin: 0, lineHeight: 1.65 }}>
            Every dua here comes from the Quran or from a hadith graded sahih or hasan.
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
}

function DuaCard({ dua: d, settings, isSaved, onCopy, onToggleSaved, onOpenHadith, readToday, onRead }: DuaCardProps) {
  const lang = settings.translationLang;
  return (
    <article className="card dua-card">
      <div className="row-between" style={{ alignItems: 'flex-start' }}>
        <div>
          <h3 style={{ fontSize: 15, fontWeight: 700, margin: 0 }}>{d.title}</h3>
          {d.when && <div className="text-xs" style={{ color: 'var(--gold)', marginTop: 2 }}>{d.when}</div>}
        </div>
        <div className="row" style={{ gap: 0, flexShrink: 0, margin: '-8px -8px 0 0' }}>
          <button className="btn-icon" onClick={onCopy} aria-label={`Copy: ${d.title}`}><Copy size={16} /></button>
          <button
            className="btn-icon"
            onClick={onToggleSaved}
            aria-label={`Save: ${d.title}`}
            aria-pressed={isSaved}
            style={{ color: isSaved ? 'var(--gold)' : undefined }}
          >
            {isSaved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
          </button>
        </div>
      </div>
      <p className="ayah-arabic" lang="ar" style={{ fontSize: Math.max(20, settings.arabicFontSize - 3), margin: '8px 0 12px' }}>{d.arabic}</p>
      {settings.showTransliteration && <p className="text-sm dua-translit">{d.transliteration}</p>}
      {lang !== 'bn' && <p className="text-sm dua-text">{d.english}</p>}
      {lang !== 'en' && <p className="text-sm dua-text" lang="bn">{d.bangla}</p>}
      <button type="button" className={`btn btn-soft btn-sm dua-read ${readToday > 0 ? 'is-read' : ''}`} onClick={onRead}>
        {readToday > 0 ? (
          <>
            <CheckDraw key={readToday} size={16} /> Read {readToday === 1 ? 'today' : `${readToday} times today`} <Plus size={14} />
          </>
        ) : (
          <>
            <HandHeart size={15} /> I read this
          </>
        )}
      </button>
      <footer className="dua-ref text-xs muted">
        <span>{d.reference}{d.grade && ` • ${d.grade}`}</span>
        {d.hadith && (
          <button type="button" onClick={() => onOpenHadith(d.hadith!)}>
            Read the hadith <ChevronRight size={13} />
          </button>
        )}
      </footer>
    </article>
  );
}
