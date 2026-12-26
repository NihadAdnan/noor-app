import { Fragment, useEffect, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { feedback } from '../lib/feedback';
import { NAMES_OF_ALLAH } from '../data/namesOfAllah';
import { NAMES_BN } from '../i18n/bnData';
import { digits, isBangla, latin, reference, t } from '../lib/i18n';
import { fetchSurahDetail, surahMeta } from '../lib/quranApi';
import type { AppSettings, AyahDetail, NameOfAllah } from '../types';
import { Pager } from './Pager';
import { Empty, SearchField } from './ui';

const LEARNED_KEY = 'noor_names_learned_v1';
/** 11 pages of 9 names: a set small enough to memorise at a time, and three full rows on a laptop */
const PAGE_SIZE = 9;

function loadLearned(): number[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(LEARNED_KEY) ?? '[]');
    return Array.isArray(saved) ? saved.filter(n => typeof n === 'number') : [];
  } catch {
    return [];
  }
}

/** "Ar-Rahman", "ar rahman" and "arrahman" should all match */
const simplify = (s: string) => s.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, '');
const plainArabic = (s: string) => s.replace(/[\u064B-\u065F\u0670]/g, '').replace(/[أإآٱ]/g, 'ا');

type Filter = 'all' | 'learning' | 'learned';

export function NamesTool({ settings }: { settings: AppSettings }) {
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<Filter>('all');
  const [openName, setOpenName] = useState<number | null>(null);
  const [learned, setLearned] = useState<number[]>(loadLearned);

  // Start at the first set that still has names to learn
  const [page, setPage] = useState(() => {
    const next = NAMES_OF_ALLAH.findIndex(n => !learned.includes(n.number));
    return next < 0 ? 0 : Math.floor(next / PAGE_SIZE);
  });
  const topRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { localStorage.setItem(LEARNED_KEY, JSON.stringify(learned)); } catch { /* ignore */ }
  }, [learned]);

  const q = simplify(plainArabic(query));
  const names = NAMES_OF_ALLAH.filter(n => {
    // Keep the open card in place when it has just been marked
    if (filter !== 'all' && n.number !== openName && learned.includes(n.number) !== (filter === 'learned')) return false;
    return !q || String(n.number) === latin(q) || [NAMES_BN[n.number - 1], n.transliteration, n.meaning, n.bangla, plainArabic(n.arabic)].some(t => simplify(t).includes(q));
  });

  const toggleLearned = (n: number) => {
    feedback(learned.includes(n) ? 'unmark' : 'mark');
    setLearned(prev => (prev.includes(n) ? prev.filter(x => x !== n) : [...prev, n]));
  };

  const total = NAMES_OF_ALLAH.length;
  // Search results are shown together; everything else is paged
  const pages = q ? 1 : Math.max(1, Math.ceil(names.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const shown = q ? names : names.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  const openPage = (next: number) => {
    setPage(next);
    setOpenName(null);
  };

  return (
    <div className="stack-md">
      <section className="hero-card names-hero">
        <div className="hero-content">
          <div className="font-arabic" style={{ fontSize: 30, lineHeight: 1.5 }}>الْأَسْمَاءُ الْحُسْنَىٰ</div>
          <p>{t('“Allah has ninety-nine Names, one-hundred less one; and he who memorized them all by heart will enter Paradise.”')}</p>
          <div style={{ fontSize: 12, opacity: 0.82 }}>{reference('Sahih al-Bukhari 7392')}</div>
          <div className="names-progress" role="progressbar" aria-label={t('Names learned')} aria-valuemin={0} aria-valuemax={total} aria-valuenow={learned.length}>
            <span style={{ width: `${(learned.length / total) * 100}%` }} />
          </div>
          <div className="tabular-nums" style={{ fontSize: 13 }}>{t('{learned} of {total} learned', { learned: learned.length, total })}</div>
        </div>
      </section>

      <SearchField value={query} onChange={setQuery} placeholder={t('Search by name, meaning or number…')} label={t('Search names')} />

      <div className="segmented list-top" ref={topRef}>
        {([['all', t('All ({total})', { total })], ['learning', t('To learn ({count})', { count: total - learned.length })], ['learned', t('Learned ({learned})', { learned: learned.length })]] as Array<[Filter, string]>).map(([id, label]) => (
          <button
            key={id}
            className={filter === id ? 'active' : ''}
            aria-pressed={filter === id}
            onClick={() => {
              setFilter(id);
              setPage(0);
              setOpenName(null);
            }}
          >
            {label}
          </button>
        ))}
      </div>

      {names.length === 0 ? (
        <Empty action={q ? <button type="button" className="btn btn-soft" onClick={() => { setQuery(''); setFilter('all'); }}>{t('Show all names')}</button> : undefined}>
          {q ? t('No names match “{query}”.', { query: query.trim() }) : filter === 'learned' ? t('Tap a name, then mark it as learned to see it here.') : t('You have learned every name, ma sha Allah.')}
        </Empty>
      ) : (
        <div className="names-grid">
          {shown.map(n => {
            const isOpen = openName === n.number;
            const isLearned = learned.includes(n.number);
            return (
              <Fragment key={n.number}>
                <button
                  type="button"
                  className={`card name-card ${isOpen ? 'is-open' : ''}`}
                  aria-expanded={isOpen}
                  onClick={() => setOpenName(isOpen ? null : n.number)}
                >
                  <span className="name-number tabular-nums">{digits(n.number)}</span>
                  {isLearned && <Check className="name-check" size={16} aria-label={t('Learned')} />}
                  <span className="font-arabic name-arabic" lang="ar">{n.arabic}</span>
                  <span className="fw-700 text-sm">{isBangla() ? NAMES_BN[n.number - 1] : n.transliteration}</span>
                  {!isBangla() && <span className="text-xs muted">{n.meaning}</span>}
                  <span className="text-xs muted" lang="bn">{n.bangla}</span>
                </button>
                {isOpen && (
                  <NameDetail name={n} settings={settings} isLearned={isLearned} onToggleLearned={() => toggleLearned(n.number)} />
                )}
              </Fragment>
            );
          })}
        </div>
      )}

      {!q && <Pager page={current} pageSize={PAGE_SIZE} total={names.length} label={t('Pages of names')} top={topRef} onPage={openPage} />}

      <p className="text-xs muted" style={{ margin: 0, lineHeight: 1.65 }}>
        {t('That Allah has 99 names is authentic (Bukhari and Muslim). This list and its order come from a well-known narration in Tirmidhi (3507) that many hadith scholars grade weak, so scholars’ lists differ slightly.')}
      </p>
    </div>
  );
}

interface NameDetailProps {
  name: NameOfAllah;
  settings: AppSettings;
  isLearned: boolean;
  onToggleLearned: () => void;
}

function NameDetail({ name, settings, isLearned, onToggleLearned }: NameDetailProps) {
  const [verse, setVerse] = useState<AyahDetail | null>(null);
  const [surah, ayah] = (name.quran ?? '').split(':').map(Number);

  useEffect(() => {
    if (!surah) return;
    let mounted = true;
    fetchSurahDetail(surah).then(detail => {
      if (mounted && !detail.isOfflineFallback) setVerse(detail.ayahs.find(a => a.numberInSurah === ayah) ?? null);
    });
    return () => {
      mounted = false;
    };
  }, [surah, ayah]);

  const lang = settings.translationLang;
  const title = isBangla() ? NAMES_BN[name.number - 1] : name.transliteration;
  return (
    <section className="card name-detail" aria-label={title}>
      <div className="row-between" style={{ flexWrap: 'wrap' }}>
        <div>
          <div className="fw-700">{title} <span className="font-arabic" style={{ color: 'var(--primary)', fontSize: 20 }}>{name.arabic}</span></div>
          <div className="text-sm muted">{isBangla() ? name.bangla : `${name.meaning} • ${name.bangla}`}</div>
        </div>
        <button className={`btn ${isLearned ? 'btn-soft' : 'btn-primary'}`} aria-pressed={isLearned} onClick={onToggleLearned}>
          <Check size={15} /> {isLearned ? t('Learned') : t('Mark as learned')}
        </button>
      </div>
      {name.quran ? (
        <div className="name-verse">
          <div className="text-xs fw-600" style={{ color: 'var(--gold-text)' }}>{t('In the Quran')} • {reference(`${surahMeta(surah)?.englishName} ${name.quran}`)}</div>
          {verse && (
            <>
              <p className="ayah-arabic" lang="ar" style={{ fontSize: 21, margin: '6px 0 10px' }}>{verse.arabic}</p>
              {lang !== 'bn' && <p className="text-sm">{verse.english}</p>}
              {lang !== 'en' && verse.bangla && <p className="text-sm" lang="bn">{verse.bangla}</p>}
            </>
          )}
        </div>
      ) : (
        <p className="text-sm muted" style={{ margin: '12px 0 0' }}>
          {t('This name comes from the traditional list. We have not linked a verse, because it does not appear in the Quran in this form.')}
        </p>
      )}
    </section>
  );
}
