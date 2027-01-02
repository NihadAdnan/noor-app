import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronDown, History, RotateCw, SlidersHorizontal, X } from 'lucide-react';
import {
  acceptsHadith, chapterName, HADITH_BOOKS, hadithKey, hadithNumber, loadHadith, isStrict, NO_FILTER, searchHadiths,
  type Hadith, type HadithBook, type HadithChapter, type HadithFilter, type HadithHit, type HadithSearch as Found, type HadithView
} from '../lib/hadithApi';
import { digits, gradeName, num, t, tr } from '../lib/i18n';
import { findWords, parseQuery } from '../lib/searchQuery';
import { hasWords } from '../lib/searchText';
import type { TranslationLang } from '../types';
import { Marked } from './Marked';
import { Empty, SearchField, Skeleton } from './ui';

const PAGE = 12;
/** How many hadiths are read for one page when the text itself decides */
const MOST_READ = 180;
const RECENT_KEY = 'noor_hadith_searches_v1';

interface Result extends Found {
  key: string;
  hits: HadithHit[];
  /** How many of the places were looked at */
  read: number;
  state: 'searching' | 'done' | 'error';
}

/** The last search stays, so that it is there at once on the way back from a hadith */
let last: Result | null = null;

function readRecent(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(RECENT_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter(x => typeof x === 'string').slice(0, 5) : [];
  } catch {
    return [];
  }
}
function saveRecent(list: string[]) {
  try { localStorage.setItem(RECENT_KEY, JSON.stringify(list)); } catch { /* only a convenience */ }
}

interface HadithSearchProps {
  /** Only this book; without it, all of them */
  book?: HadithBook;
  search: string;
  filter: HadithFilter | null;
  lang: TranslationLang;
  onKeep: (change: { search?: string; hadithFilter?: HadithFilter | null }) => void;
  onOpen: (view: HadithView) => void;
  /** What is on the page while nothing is searched */
  children: ReactNode;
}

export function HadithSearch({ book, search, filter: kept, lang, onKeep, onOpen, children }: HadithSearchProps) {
  const filter = kept ?? NO_FILTER;
  const query = search.trim();
  // A single letter would match nearly everything
  const searching = query.length >= 2 || /^[\d০-৯]$/.test(query);
  const scope = book ?? HADITH_BOOKS.find(b => b.id === filter.book) ?? null;
  const key = JSON.stringify([query, scope?.id ?? null, filter]);
  const [result, setResult] = useState<Result | null>(last);
  const [attempt, setAttempt] = useState(0);
  const [recent, setRecent] = useState(readRecent);
  const [allChapters, setAllChapters] = useState('');
  const wanted = useRef(key);
  useEffect(() => {
    wanted.current = key;
  }, [key]);

  const show = useCallback((next: Result) => {
    if (wanted.current !== next.key) return;
    last = next;
    setResult(next);
  }, []);

  /** Opens the next hadiths. If the text decides, it reads on until a page is full. */
  const more = useCallback(async (found: Result) => {
    show({ ...found, state: 'searching' });
    const parsed = parseQuery(query);
    const hits = [...found.hits];
    let { read } = found;
    const goal = hits.length + PAGE;
    const stop = read + MOST_READ;
    try {
      while (hits.length < goal && read < found.places.length && read < stop) {
        const next = found.places.slice(read, read + (isStrict(parsed, filter) ? PAGE * 2 : Math.max(4, goal - hits.length)));
        const loaded = await Promise.all(next.map(loadHadith));
        if (wanted.current !== found.key) return;
        for (const hit of loaded) {
          if (hits.length === goal) break;
          read++;
          if (acceptsHadith(hit.hadith, parsed, found.check, filter)) hits.push(hit);
        }
        show({ ...found, hits: [...hits], read, state: 'searching' });
      }
      show({ ...found, hits, read, state: 'done' });
    } catch {
      show({ ...found, hits, read, state: 'error' });
    }
  }, [query, filter, show]);

  useEffect(() => {
    if (!searching || (last?.key === key && last.state === 'done')) return;
    const timer = window.setTimeout(() => {
      const empty: Result = { key, places: [], check: [], hits: [], read: 0, state: 'searching' };
      show(empty);
      searchHadiths(query, scope, filter).then(found => void more({ ...empty, ...found }), () => show({ ...empty, state: 'error' }));
    }, 300);
    return () => window.clearTimeout(timer);
  }, [key, query, scope, filter, searching, attempt, more, show]);

  const change = (next: Partial<HadithFilter>) => onKeep({ hadithFilter: { ...filter, ...next } });
  const remember = () => {
    const list = [query, ...recent.filter(x => x !== query)].slice(0, 5);
    saveRecent(list);
    setRecent(list);
  };
  const now = result?.key === key ? result : null;
  const words = parseQuery(query).words;
  const chapters = searching ? (scope ? [scope] : HADITH_BOOKS).flatMap(b =>
    b.chapters.filter(c => words.length > 0 && [c.name, chapterName(b.id, c)].some(name => hasWords(name, words.join(' '), true))).map(chapter => ({ book: b, chapter }))
  ) : [];
  const shownChapters = allChapters === query ? chapters : chapters.slice(0, 4);
  // The word lists are exact. Only for a phrase, a narrator or a grade the hadiths themselves must be read
  const strict = isStrict(parseQuery(query), filter);
  const isCounted = now && !now.check.length && !strict;
  const isEnd = now && now.read >= now.places.length;

  return (
    <>
      <div className="hadith-find">
        <SearchField
          value={search}
          onChange={search => onKeep({ search })}
          placeholder={book ? t('Chapter, hadith number or words…') : t('Words, topic or “Bukhari 52”…')}
          label={book ? t('Search {name}', { name: tr(book.name) }) : t('Search all hadiths')}
        />
        {!searching && !book && recent.length > 0 && (
          <div className="recent" role="group" aria-label={t('Recent searches')}>
            {recent.map(text => (
              <button type="button" key={text} onClick={() => onKeep({ search: text })}><History size={15} aria-hidden="true" /> {text}</button>
            ))}
            <button type="button" className="btn-icon" aria-label={t('Clear recent searches')} onClick={() => { saveRecent([]); setRecent([]); }}><X size={17} /></button>
          </div>
        )}
      </div>

      {!searching ? children : (
        <>
          <Filters filter={filter} hasBooks={!book} onChange={change} onReset={() => onKeep({ hadithFilter: null })} />

          {now?.instead && (
            <button type="button" className="card hadith-instead" onClick={() => onKeep({ search: now.instead })}>
              {t('Did you mean')} <strong>{now.instead}</strong>
            </button>
          )}

          {chapters.length > 0 && (
            <section className="stack-sm" aria-label={t('Chapters')}>
              <h2 className="settings-heading">{t('Chapters ({count})', { count: chapters.length })}</h2>
              <div className="grid-2">
                {shownChapters.map(({ book: b, chapter }) => (
                  <ChapterCard key={`${b.id}/${chapter.id}`} book={b} chapter={chapter} withBook={!book} onOpen={() => { remember(); onOpen({ book: b.id, chapter: chapter.id }); }} />
                ))}
              </div>
              {shownChapters.length < chapters.length && <button type="button" className="btn btn-outline" onClick={() => setAllChapters(query)}>{t('Show all chapters')}</button>}
            </section>
          )}

          <section className="stack-sm" aria-label={t('Hadiths')}>
            <div className="text-sm muted" role="status">
              {!now || (now.state === 'searching' && !now.hits.length)
                ? t('Searching…')
                : now.note === 'common'
                  ? t('Nearly every hadith has these words. Add another word.')
                  : now.state !== 'error' && (isCounted
                    ? now.places.length === 0 ? (book ? t('No matching hadith in this book.') : t('No matching hadith.')) : t('{count} found', { count: num(now.places.length) })
                    : isEnd
                      ? now.hits.length === 0 ? t('No matching hadith.') : t('{count} found', { count: num(now.hits.length) })
                      : t('{count} found in the first {read} of {total} hadiths with these words', { count: num(now.hits.length), read: num(now.read), total: num(now.places.length) }))}
              {now?.note === 'saved' && <> • {t('No internet: only your downloaded books were searched.')}</>}
            </div>
            {!now?.hits.length && (!now || now.state === 'searching') && <Skeleton rows={3} height={110} />}
            {now?.hits.map(hit => (
              <Hit key={`${hit.book.id}/${hadithKey(hit.hadith)}`} hit={hit} words={words} withBook={!book} lang={lang} onOpen={() => { remember(); onOpen({ book: hit.book.id, chapter: hit.chapter.id, target: hadithKey(hit.hadith) }); }} />
            ))}
            {now?.state === 'error' ? (
              <Empty
                action={
                  <button type="button" className="btn btn-soft" onClick={() => (now.places.length ? void more(now) : setAttempt(n => n + 1))}>
                    <RotateCw size={16} /> {t('Try again')}
                  </button>
                }
              >
                {t('The search needs internet. Connect and try again.')}
              </Empty>
            ) : now && !isEnd && (now.hits.length > 0 || now.state === 'done') && (
              <button type="button" className="btn btn-outline" disabled={now.state === 'searching'} onClick={() => void more(now)}>
                {now.state === 'searching' ? t('Loading…') : !strict ? t('Show more') : t('Search further')}
              </button>
            )}
          </section>
        </>
      )}
    </>
  );
}

function Choice<T extends string | boolean>({ name, value, options, onChange }: { name: string; value: T; options: Array<[T, string]>; onChange: (value: T) => void }) {
  return (
    <div className="option" role="group" aria-label={name}>
      <span>{name}</span>
      <div className="segmented">
        {options.map(([id, label]) => (
          <button type="button" key={String(id)} className={value === id ? 'active' : ''} aria-pressed={value === id} onClick={() => onChange(id)}>{label}</button>
        ))}
      </div>
    </div>
  );
}

/** Folded, with what is chosen in one line */
function Filters({ filter, hasBooks, onChange, onReset }: { filter: HadithFilter; hasBooks: boolean; onChange: (next: Partial<HadithFilter>) => void; onReset: () => void }) {
  const chosen = HADITH_BOOKS.find(b => b.id === filter.book);
  const active = [
    hasBooks && chosen && tr(chosen.name),
    filter.narrator && t('Narrator'),
    filter.any && t('Any word'),
    filter.grade !== 'all' && gradeName(filter.grade === 'sahih' ? 'Sahih' : 'Hasan'),
    filter.inOrder && t('Book order')
  ].filter(Boolean);
  return (
    <details className="card read-options hadith-filters">
      <summary>
        <SlidersHorizontal size={18} aria-hidden="true" />
        <span className="fw-600">{t('Filters')}</span>
        <span className="read-options-now">{active.join(' • ') || (hasBooks ? t('All books') : t('None'))}</span>
        <ChevronDown size={18} aria-hidden="true" />
      </summary>
      <div className="read-options-body">
        {hasBooks && (
          <label className="option">
            <span>{t('Book')}</span>
            <select className="input-field" value={filter.book ?? ''} onChange={e => onChange({ book: e.target.value || null })}>
              <option value="">{t('All books')}</option>
              {HADITH_BOOKS.map(b => <option key={b.id} value={b.id}>{tr(b.name)}</option>)}
            </select>
          </label>
        )}
        <Choice name={t('Search in')} value={filter.narrator} options={[[false, t('Whole hadith')], [true, t('Narrator')]]} onChange={narrator => onChange({ narrator })} />
        <Choice name={t('Words')} value={filter.any} options={[[false, t('All words')], [true, t('Any word')]]} onChange={any => onChange({ any })} />
        <Choice name={t('Grade')} value={filter.grade} options={[['all', t('All')], ['sahih', gradeName('Sahih')], ['hasan', gradeName('Hasan')]]} onChange={grade => onChange({ grade })} />
        <Choice name={t('Order')} value={filter.inOrder} options={[[false, t('Best match')], [true, t('Book order')]]} onChange={inOrder => onChange({ inOrder })} />
        <p className="text-sm muted hadith-tips">{t('Put words in “quotation marks” to find them exactly so. Write - before a word to leave it out, like: fasting -Ramadan')}</p>
        {active.length > 0 && <button type="button" className="btn btn-soft" onClick={onReset}>{t('Clear the filters')}</button>}
      </div>
    </details>
  );
}

/** The text in which most of the words are found; the reader's own language first */
function bestText(h: Hadith, words: string[], lang: TranslationLang): { text: string; lang: 'en' | 'bn' | 'ar' } {
  const texts = ([['bn', h.b], ['en', h.e], ['ar', h.a]] as const).filter(([, text]) => text).map(([id, text]) => ({ lang: id, text }));
  const own = texts.filter(x => x.lang === (lang === 'en' ? 'en' : 'bn'));
  return [...own, ...texts].map(x => ({ ...x, count: findWords(x.text, words).count })).reduce((a, b) => (b.count > a.count ? b : a));
}

function Hit({ hit: { book, chapter, hadith }, words, withBook, lang, onOpen }: { hit: HadithHit; words: string[]; withBook: boolean; lang: TranslationLang; onOpen: () => void }) {
  const best = bestText(hadith, words, lang);
  return (
    <button type="button" className="card hadith-list-item hadith-hit" onClick={onOpen}>
      <span className="row-between">
        <span className="fw-600 text-sm hadith-hit-ref">{withBook && `${tr(book.name)} `}{hadithNumber(hadith)}</span>
        <span className="pill pill-primary">{gradeName(hadith.q ?? 'Sahih')}</span>
      </span>
      <span className="text-xs muted hadith-hit-chapter">{chapterName(book.id, chapter)}</span>
      <span className={`text-sm hadith-snippet${best.lang === 'ar' ? ' font-arabic is-arabic' : ''}`} lang={best.lang} dir={best.lang === 'ar' ? 'rtl' : undefined}>
        <Marked text={best.text} words={words} short />
      </span>
    </button>
  );
}

export function ChapterCard({ book, chapter: c, withBook, onOpen }: { book: HadithBook; chapter: HadithChapter; withBook?: boolean; onOpen: () => void }) {
  return (
    <button type="button" id={`hadith-chapter-${book.id}-${c.id}`} className="card row hadith-list-item" style={{ gap: 12 }} data-jump={withBook ? undefined : chapterName(book.id, c)} onClick={onOpen}>
      <span className="hadith-badge tabular-nums">{c.id ? digits(c.id) : '•'}</span>
      <span style={{ minWidth: 0 }}>
        <span className="fw-600" style={{ fontSize: 'calc(14px * var(--type))', display: 'block' }}>{chapterName(book.id, c)}</span>
        <span className="text-xs muted tabular-nums">
          {withBook ? `${tr(book.name)} • ` : ''}
          {t(c.count === 1 ? '{count} hadith' : '{count} hadiths', { count: c.count })}
          {!withBook && ` • ${t('No. {numbers}', { numbers: digits(c.from === c.to ? c.from : `${c.from}–${c.to}`) })}`}
        </span>
      </span>
    </button>
  );
}
