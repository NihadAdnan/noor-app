import { useCallback, useEffect, useRef, useState, type Ref } from 'react';
import {
  Bookmark,
  BookmarkCheck,
  ChevronRight,
  Copy,
  ExternalLink,
  RotateCw,
  ShieldCheck
} from 'lucide-react';
import {
  bookDownload,
  bookFiles,
  chapterName,
  findHadith,
  getHadithBook,
  HADITH_BOOKS,
  HADITH_PART,
  HADITH_TOTAL,
  hadithKey,
  hadithNumber,
  hadithReference,
  loadHadith,
  loadHadithPart,
  searchHadithBook,
  sunnahUrl,
  type Hadith,
  type HadithBook,
  type HadithChapter,
  type HadithHit,
  type HadithPlace,
  type HadithView,
  type SavedHadith
} from '../lib/hadithApi';
import { digits, gradeName, num, t, tr } from '../lib/i18n';
import { useListPageSize } from '../lib/useListPageSize';
import { useParts } from '../lib/useParts';
import type { AppSettings } from '../types';
import { OfflineButton } from './OfflineButton';
import { PageTop } from './PageTop';
import { Pager } from './Pager';
import { BackButton, Empty, ReadingOptions, SearchField, Skeleton } from './ui';

interface HadithScreenProps {
  settings: AppSettings;
  view: HadithView | null;
  lastRead: HadithView | null;
  saved: SavedHadith[];
  /** The search and list page of an open book; they stay while a hadith is read */
  search: string;
  listPage: number | null;
  onKeep: (change: { search?: string; listPage?: number }) => void;
  onOpen: (view: HadithView) => void;
  /** Another chapter in place of this one */
  onReplace: (view: HadithView) => void;
  onBack: () => void;
  onToggleSaved: (item: SavedHadith) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onToast: (msg: string) => void;
}

const PAGE = 12;

export function HadithScreen(props: HadithScreenProps) {
  const { view } = props;
  const book = view ? getHadithBook(view.book) : undefined;
  const chapter = book?.chapters.find(c => c.id === view?.chapter);
  if (book && chapter) {
    return <ChapterReader key={`${book.id}/${chapter.id}/${view?.target ?? ''}`} {...props} book={book} chapter={chapter} />;
  }
  if (book) return <BookScreen key={book.id} {...props} book={book} />;
  return <Library {...props} />;
}

/* ------------------------------------------------------------- library */

function Library({ lastRead, saved, onOpen }: HadithScreenProps) {
  const [subTab, setSubTab] = useState<'books' | 'saved'>('books');
  const [savedPage, setSavedPage] = useState(0);
  const savedAt = Math.min(savedPage, Math.max(0, Math.ceil(saved.length / PAGE) - 1));
  const savedTop = useRef<HTMLDivElement>(null);
  const lastBook = lastRead ? getHadithBook(lastRead.book) : undefined;
  const lastChapter = lastBook?.chapters.find(c => c.id === lastRead?.chapter);

  return (
    <div className="stack-md">
      <PageTop art="hadith" title={t('Hadith')} sub={t('{count} authentic hadiths', { count: num(HADITH_TOTAL) })} />

      {lastBook && lastChapter && (
        <button
          className="hero-card"
          style={{ width: '100%', textAlign: 'left', padding: '18px 22px' }}
          onClick={() => lastRead && onOpen(lastRead)}
        >
          <div className="hero-content row-between">
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, opacity: 0.82 }}>{t('Continue Reading')}</div>
              <div style={{ fontSize: 19, fontWeight: 700, marginTop: 2 }}>{chapterName(lastBook.id, lastChapter)}</div>
              <div style={{ fontSize: 13, opacity: 0.88, marginTop: 2 }}>{tr(lastBook.name)}</div>
            </div>
            <ChevronRight size={20} style={{ flexShrink: 0 }} />
          </div>
        </button>
      )}

      <div className="segmented">
        <button className={subTab === 'books' ? 'active' : ''} aria-pressed={subTab === 'books'} onClick={() => setSubTab('books')}>
          {t('Books ({count})', { count: HADITH_BOOKS.length })}
        </button>
        <button className={subTab === 'saved' ? 'active' : ''} aria-pressed={subTab === 'saved'} onClick={() => setSubTab('saved')}>
          {t('Saved ({saved})', { saved: saved.length })}
        </button>
      </div>

      {subTab === 'books' ? (
        <>
          <div className="grid-2">
            {HADITH_BOOKS.map(b => (
              <button
                type="button"
                key={b.id}
                className="card row-between hadith-list-item"
                onClick={() => onOpen({ book: b.id })}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="fw-600" style={{ fontSize: 15 }}>{tr(b.name)}</div>
                  <div className="text-xs muted" style={{ marginTop: 2 }}>{tr(b.author)}</div>
                  <div className="text-xs muted tabular-nums" style={{ marginTop: 2 }}>
                    {t('{count} hadiths • {chapters} chapters', { count: num(b.count), chapters: b.chapters.length })}
                  </div>
                </div>
                <div className="font-arabic" style={{ fontSize: 19, color: 'var(--primary)', flexShrink: 0 }}>{b.arabic}</div>
              </button>
            ))}
          </div>
          <AboutSelection />
        </>
      ) : saved.length === 0 ? (
        <Empty>{t('Tap the bookmark on a hadith to keep it here.')}</Empty>
      ) : (
        <div className="stack-sm list-top" ref={savedTop}>
          {saved.slice(savedAt * PAGE, (savedAt + 1) * PAGE).map(s => {
            const b = getHadithBook(s.book);
            if (!b) return null;
            return (
              <button
                type="button"
                key={`${s.book}/${s.key}`}
                className="card hadith-list-item"
                onClick={() => onOpen({ book: s.book, chapter: s.chapter, target: s.key })}
              >
                <div className="fw-600 text-sm" style={{ color: 'var(--primary)' }}>{tr(b.name)} {digits(s.key.replace(/^x/, ''))}</div>
                <div className="text-sm muted hadith-snippet">{s.snippet}</div>
              </button>
            );
          })}
          <Pager page={savedAt} pageSize={PAGE} total={saved.length} label={t('Pages of saved hadiths')} top={savedTop} onPage={setSavedPage} />
        </div>
      )}
    </div>
  );
}

function AboutSelection() {
  return (
    <details className="card hadith-about">
      <summary className="row text-sm fw-600">
        <ShieldCheck size={16} color="var(--primary)" /> {t('How these hadiths were chosen')}
      </summary>
      <div className="text-sm muted stack-sm" style={{ marginTop: 12, lineHeight: 1.65 }}>
        <p>
          <strong>{t('Bukhari and Muslim:')}</strong> {t('included as a whole, because scholars accept both collections as sahih. About 55 numbers of Muslim have no text in our source, so they are missing here.')}
        </p>
        <p>
          <strong>{t('Abu Dawud, Tirmidhi, Nasa’i and Ibn Majah:')}</strong> {t('only hadiths that Al-Albani graded sahih or hasan, and that more than half of the scholars listed for the hadith also accepted. Weak, rejected, fabricated and ungraded narrations are left out.')}
        </p>
        <p>
          <strong>{t('Muwatta Malik:')}</strong> {t('only narrations that Salim al-Hilali graded sahih or hasan. Many are statements of Companions or their Successors, and are labelled that way.')}
        </p>
        <p>
          {t('Scholars sometimes differ, so every hadith from these five books shows each scholar’s grade. Numbers skip where a hadith was left out. For rulings, please ask a scholar.')}
        </p>
        <p>{t('Texts and grades: the open hadith-api collection. Translations can contain mistakes; the Arabic is the reference.')}</p>
      </div>
    </details>
  );
}

/* ---------------------------------------------------------------- book */

interface SearchResult {
  query: string;
  places: HadithPlace[];
  /** The ones that are open: the first of `places` */
  hits: HadithHit[];
  /** 'common' = the words are in nearly every hadith */
  state: 'searching' | 'done' | 'error' | 'common';
}

function BookScreen({
  book,
  search,
  listPage,
  onKeep,
  onOpen,
  onBack,
  lastRead
}: HadithScreenProps & { book: HadithBook }) {
  const [result, setResult] = useState<SearchResult | null>(null);
  const [attempt, setAttempt] = useState(0);
  const query = search.trim();
  // A single letter would match nearly everything
  const searching = query.length >= 2 || /^[\d০-৯]$/.test(query);

  // Open on the page with the chapter that was read last
  const lastAt = lastRead?.book === book.id ? book.chapters.findIndex(c => c.id === lastRead.chapter) : -1;
  const pageSize = useListPageSize();
  const chosenPage = listPage ?? Math.floor(Math.max(0, lastAt) / pageSize);
  // Fewer pages when the window becomes wider
  const page = Math.min(chosenPage, Math.ceil(book.chapters.length / pageSize) - 1);
  const topRef = useRef<HTMLDivElement>(null);
  const shownChapters = book.chapters.slice(page * pageSize, (page + 1) * pageSize);
  const matchingChapters = searching ? book.chapters.filter(c =>
    [c.name, chapterName(book.id, c)].some(name => name.toLowerCase().includes(query.toLowerCase()))
  ) : [];
  const openChapter = (c: HadithChapter) => onOpen({ book: book.id, chapter: c.id });

  // Finding the places is quick; the hadiths themselves are opened a page at a time
  const showMore = useCallback(async (found: SearchResult) => {
    const next = found.places.slice(found.hits.length, found.hits.length + PAGE);
    setResult({ ...found, state: 'searching' });
    try {
      const hits = await Promise.all(next.map(place => loadHadith(book, place)));
      setResult(now => (now?.query === found.query ? { ...found, hits: [...found.hits, ...hits], state: 'done' } : now));
    } catch {
      setResult(now => (now?.query === found.query ? { ...found, state: 'error' } : now));
    }
  }, [book]);

  useEffect(() => {
    if (!searching) return;
    let active = true;
    const timer = window.setTimeout(() => {
      const empty: SearchResult = { query, places: [], hits: [], state: 'searching' };
      setResult(empty);
      searchHadithBook(book, query).then(
        places => {
          if (!active) return;
          if (places) void showMore({ ...empty, places });
          else setResult({ ...empty, state: 'common' });
        },
        () => active && setResult({ ...empty, state: 'error' })
      );
    }, 250);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [book, query, searching, showMore, attempt]);

  const current = result?.query === query ? result : null;

  return (
    <div className="stack-md">
      <BackButton onClick={onBack} />

      <div className="hero-card" style={{ padding: '20px 24px', textAlign: 'center' }}>
        <div className="hero-content">
          <div className="font-arabic" style={{ fontSize: 28, lineHeight: 1.4 }}>{book.arabic}</div>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: '2px 0 0' }}>{tr(book.name)}</h1>
          <div style={{ fontSize: 13, opacity: 0.88, marginTop: 4 }}>
            {t('{author} • {count} hadiths', { author: tr(book.author), count: num(book.count) })}
          </div>
        </div>
      </div>

      {lastAt >= 0 && lastRead && !searching && (
        <button type="button" className="card row-between hadith-list-item" onClick={() => onOpen(lastRead)}>
          <span style={{ minWidth: 0 }}>
            <span className="text-xs fw-600" style={{ color: 'var(--gold-text)', display: 'block' }}>{t('Continue reading')}</span>
            <span className="fw-600" style={{ fontSize: 14 }}>{chapterName(book.id, book.chapters[lastAt])}</span>
          </span>
          <ChevronRight size={18} style={{ flexShrink: 0, color: 'var(--text-faint)' }} />
        </button>
      )}

      <div className="list-top" ref={topRef}>
        <SearchField value={search} onChange={search => onKeep({ search })} placeholder={t('Chapter, hadith number or words…')} label={t('Search {name}', { name: tr(book.name) })} />
      </div>

      {searching ? (
        <>
          {matchingChapters.length > 0 && (
            <div className="grid-2">
              {matchingChapters.map(c => <ChapterCard key={c.id} book={book.id} chapter={c} onOpen={() => openChapter(c)} />)}
            </div>
          )}
          {!current?.hits.length && (!current || current.state === 'searching') && <Skeleton rows={3} />}
          <div className="text-sm muted" role="status">
            {!current || (current.state === 'searching' && current.places.length === 0)
              ? t('Searching…')
              : current.state === 'common'
                ? t('Nearly every hadith has these words. Add another word.')
                : current.state !== 'error' && (current.places.length === 0
                  ? t('No matching hadith in this book.')
                  : t('{count} found', { count: num(current.places.length) }))}
          </div>
          <div className="stack-sm">
            {current?.hits.map(({ chapter, hadith }) => (
              <button
                type="button"
                key={hadithKey(hadith)}
                className="card hadith-list-item"
                onClick={() => onOpen({ book: book.id, chapter: chapter.id, target: hadithKey(hadith) })}
              >
                <div className="fw-600 text-sm" style={{ color: 'var(--primary)' }}>
                  {hadithNumber(hadith)} <span className="muted" style={{ fontWeight: 500 }}>• {chapterName(book.id, chapter)}</span>
                </div>
                <div className="text-sm muted hadith-snippet">{snippetFor(hadith, query)}</div>
              </button>
            ))}
            {current?.state === 'error' ? (
              <Empty
                action={
                  <button type="button" className="btn btn-soft" onClick={() => (current.places.length ? void showMore(current) : setAttempt(n => n + 1))}>
                    <RotateCw size={16} /> {t('Try again')}
                  </button>
                }
              >
                {t('The search needs internet. Connect and try again.')}
              </Empty>
            ) : current && current.hits.length > 0 && current.hits.length < current.places.length && (
              <button type="button" className="btn btn-outline" disabled={current.state === 'searching'} onClick={() => void showMore(current)}>
                {current.state === 'searching' ? t('Loading…') : t('Show more')}
              </button>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="grid-2">
            {shownChapters.map(c => <ChapterCard key={c.id} book={book.id} chapter={c} onOpen={() => openChapter(c)} />)}
          </div>
          <Pager
            page={page}
            pageSize={pageSize}
            total={book.chapters.length}
            label={t('Pages of chapters')}
            top={topRef}
            onPage={listPage => onKeep({ listPage })}
          />
          <div className="card">
            <OfflineButton name={bookDownload(book.id)} files={bookFiles(book)} title={t('Download the whole book')} size={t('{mb} MB', { mb: digits(book.mb) })} />
          </div>
        </>
      )}
    </div>
  );
}

function ChapterCard({ book, chapter: c, onOpen }: { book: string; chapter: HadithChapter; onOpen: () => void }) {
  return (
    <button type="button" id={`hadith-chapter-${c.id}`} className="card row hadith-list-item" style={{ gap: 12 }} onClick={onOpen}>
      <span className="hadith-badge tabular-nums">{c.id ? digits(c.id) : '•'}</span>
      <span style={{ minWidth: 0 }}>
        <span className="fw-600" style={{ fontSize: 14, display: 'block' }}>{chapterName(book, c)}</span>
        <span className="text-xs muted tabular-nums">
          {t(c.count === 1 ? '{count} hadith' : '{count} hadiths', { count: c.count })} •{' '}
          {t('No. {numbers}', { numbers: digits(c.from === c.to ? c.from : `${c.from}–${c.to}`) })}
        </span>
      </span>
    </button>
  );
}

/** Part of the text around the first searched word, in the language it was found in. */
function snippetFor(h: Hadith, query: string): string {
  const word = query.toLowerCase().split(/\s+/)[0];
  const text = [h.e, h.b].find(t => t.toLowerCase().includes(word)) ?? (h.e || h.b);
  const at = Math.max(0, text.toLowerCase().indexOf(word));
  return at > 70 ? `…${text.slice(text.indexOf(' ', at - 60) + 1)}` : text;
}

/* -------------------------------------------------------------- reader */

function ChapterReader({
  book,
  chapter,
  view,
  settings,
  saved,
  onOpen,
  onReplace,
  onBack,
  onToggleSaved,
  onUpdateSettings,
  onToast
}: HadithScreenProps & { book: HadithBook; chapter: HadithChapter }) {
  const target = view?.target;
  // Only a window of the chapter is on the page: some chapters have hundreds of long hadiths.
  // null = still looking for the place of the target
  const [range, setRange] = useState(target ? null : { from: 0, to: PAGE });
  const [lost, setLost] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const moreRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (!target) return;
    let mounted = true;
    findHadith(book.id, chapter.id, target).then(
      at => mounted && setRange({ from: at, to: at + PAGE }),
      () => mounted && setLost(true)
    );
    return () => {
      mounted = false;
    };
  }, [book.id, chapter.id, target, attempt]);

  const { from, to } = range ?? { from: -1, to: 0 };
  const total = chapter.count;
  const { at, failed, retry } = useParts<Hadith>(total, HADITH_PART, from, to, part => loadHadithPart(book.id, chapter.id, part));
  const rows = Array.from({ length: Math.max(0, Math.min(to, total) - from) }, (_, i) => at(from + i));
  const missing = rows.includes(undefined);
  const opened = !!range && !!at(from);

  const wentTo = useRef(false);
  useEffect(() => {
    if (!opened || !target || wentTo.current) return;
    wentTo.current = true;
    targetRef.current?.scrollIntoView({ block: 'start' });
  }, [opened, target]);

  const hasMore = !!range && to < total;
  useEffect(() => {
    const el = moreRef.current;
    if (!el || !hasMore || missing) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) setRange(r => r && { ...r, to: r.to + HADITH_PART });
      },
      { rootMargin: '1800px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, missing, to]);

  const position = book.chapters.indexOf(chapter);
  const next = book.chapters[position + 1];

  const copy = async (h: Hadith) => {
    const parts = [
      h.a,
      settings.translationLang !== 'bn' && h.e,
      settings.translationLang !== 'en' && h.b,
      `[${hadithReference(book, chapter, h)}${h.q ? ` • ${gradeName(h.q)}` : ''}]`
    ];
    try {
      await navigator.clipboard.writeText(parts.filter(Boolean).join('\n\n'));
      onToast(t('Hadith copied with its reference'));
    } catch {
      onToast(t('Could not copy'));
    }
  };

  return (
    <div className="stack-md">
      <div className="row-between">
        <BackButton onClick={onBack} />
        <button type="button" className="btn btn-outline" onClick={() => onOpen({ book: book.id })}>{t('All chapters')}</button>
      </div>

      <div className="hero-card" style={{ padding: '18px 22px', textAlign: 'center' }}>
        <div className="hero-content">
          <h1 style={{ fontSize: 19, fontWeight: 700, margin: 0 }}>{chapterName(book.id, chapter)}</h1>
          <div style={{ fontSize: 13, opacity: 0.88, marginTop: 4 }}>
            {tr(book.name)}
            {chapter.id > 0 && ` • ${t('Book {id}', { id: chapter.id })}`} • {t(chapter.count === 1 ? '{count} hadith' : '{count} hadiths', { count: chapter.count })}
          </div>
        </div>
      </div>

      <ReadingOptions settings={settings} onUpdateSettings={onUpdateSettings} />

      {(failed || lost) && !opened ? (
        <Empty
          action={
            <button
              type="button"
              className="btn btn-soft"
              onClick={() => {
                setLost(false);
                setAttempt(n => n + 1);
                retry();
              }}
            >
              <RotateCw size={16} /> {t('Try again')}
            </button>
          }
        >
          {t('This chapter could not be opened. Check your internet and try again.')}
        </Empty>
      ) : !opened ? (
        <Skeleton rows={3} height={200} />
      ) : (
        <div className="stack-sm">
          {from > 0 && (
            <button className="btn btn-outline" onClick={() => setRange(r => r && { ...r, from: Math.max(0, r.from - PAGE) })}>
              {t('Show earlier hadiths')}
            </button>
          )}
          {rows.map((h, i) => {
            if (!h) return failed ? null : <span key={`wait-${from + i}`} className="skeleton" style={{ height: 200 }} />;
            const key = hadithKey(h);
            return (
              <HadithCard
                key={key}
                cardRef={key === target ? targetRef : undefined}
                book={book}
                chapter={chapter}
                hadith={h}
                settings={settings}
                isSaved={saved.some(s => s.book === book.id && s.key === key)}
                onCopy={() => copy(h)}
                onToggleSaved={() =>
                  onToggleSaved({ book: book.id, chapter: chapter.id, key, snippet: (h.e || h.b).slice(0, 180) })
                }
              />
            );
          })}
          {failed && missing ? (
            <Empty action={<button type="button" className="btn btn-soft" onClick={retry}><RotateCw size={16} /> {t('Try again')}</button>}>
              {t('The next hadiths could not be opened. Check your internet and try again.')}
            </Empty>
          ) : hasMore ? (
            <div ref={moreRef}><Skeleton rows={1} height={180} /></div>
          ) : (
            next && (
              <button className="btn btn-soft" onClick={() => onReplace({ book: book.id, chapter: next.id })}>
                {t('Next: {name}', { name: chapterName(book.id, next) })} <ChevronRight size={15} />
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

interface HadithCardProps {
  book: HadithBook;
  chapter: HadithChapter;
  hadith: Hadith;
  settings: AppSettings;
  isSaved: boolean;
  cardRef?: Ref<HTMLElement>;
  onCopy: () => void;
  onToggleSaved: () => void;
}

function HadithCard({ book, chapter, hadith: h, settings, isSaved, cardRef, onCopy, onToggleSaved }: HadithCardProps) {
  const lang = settings.translationLang;
  const url = sunnahUrl(book, h);
  const showEnglish = h.e && (lang !== 'bn' || !h.b);
  const showBangla = h.b && (lang !== 'en' || !h.e);
  return (
    <article ref={cardRef} className="card hadith-card">
      <div className="row-between" style={{ marginBottom: 10 }}>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          <span className="hadith-number tabular-nums">{hadithNumber(h)}</span>
          <span className="pill pill-primary">{gradeName(h.q ?? 'Sahih')}</span>
          {h.k && <span className="pill pill-gold">{h.k === 'c' ? t('Companion’s statement') : t('Successor’s statement')}</span>}
        </div>
        <div className="row" style={{ gap: 0, flexShrink: 0 }}>
          <button className="btn-icon" onClick={onCopy} aria-label={t('Copy hadith {number}', { number: hadithNumber(h) })}>
            <Copy size={16} />
          </button>
          <button
            className="btn-icon"
            onClick={onToggleSaved}
            aria-label={t('Save hadith {number}', { number: hadithNumber(h) })}
            aria-pressed={isSaved}
            style={{ color: isSaved ? 'var(--gold-text)' : undefined }}
          >
            {isSaved ? <BookmarkCheck size={17} /> : <Bookmark size={17} />}
          </button>
        </div>
      </div>

      <p className="ayah-arabic" lang="ar" style={{ fontSize: Math.max(18, settings.arabicFontSize - 5), margin: '4px 0 14px' }}>
        {h.a}
      </p>
      {showEnglish && <p className="text-sm hadith-text">{h.e}</p>}
      {showBangla && <p className="text-sm hadith-text" lang="bn">{h.b}</p>}
      {lang === 'bn' && !h.b && <p className="text-xs faint" style={{ margin: '6px 0 0' }}>{t('No Bangla translation for this hadith.')}</p>}
      {lang === 'en' && !h.e && <p className="text-xs faint" style={{ margin: '6px 0 0' }}>{t('No English translation for this hadith.')}</p>}

      <footer className="hadith-ref text-xs muted">
        <div>
          <span className="fw-600">{t('Reference:')}</span> {hadithReference(book, chapter, h)}
        </div>
        {h.g && (
          <div>
            <span className="fw-600">{t('Grades:')}</span> {h.g.map(([s, grade]) => `${tr(book.scholars[s])}: ${gradeName(grade)}`).join(' • ')}
          </div>
        )}
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer">
            {t('Check on sunnah.com')} <ExternalLink size={13} />
          </a>
        )}
      </footer>
    </article>
  );
}
