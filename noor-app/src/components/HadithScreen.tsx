import { useEffect, useRef, useState, type Ref, type RefObject } from 'react';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  ChevronRight,
  Copy,
  ExternalLink,
  Minus,
  Plus,
  Search,
  ShieldCheck
} from 'lucide-react';
import {
  getHadithBook,
  HADITH_BOOKS,
  HADITH_TOTAL,
  hadithKey,
  hadithNumber,
  hadithReference,
  loadHadithChapter,
  SEARCH_LIMIT,
  searchHadithBook,
  sunnahUrl,
  type Hadith,
  type HadithBook,
  type HadithChapter,
  type HadithHit,
  type HadithView,
  type SavedHadith
} from '../lib/hadithApi';
import { useListPageSize } from '../lib/useListPageSize';
import type { AppSettings, TranslationLang } from '../types';
import { Pager } from './Pager';

interface HadithScreenProps {
  settings: AppSettings;
  view: HadithView | null;
  lastRead: HadithView | null;
  saved: SavedHadith[];
  onViewChange: (view: HadithView | null) => void;
  onToggleSaved: (item: SavedHadith) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onToast: (msg: string) => void;
}

const PAGE = 12;

export function HadithScreen(props: HadithScreenProps) {
  const { view } = props;
  // The screen before this one. Children read it in their effects, which run before this one updates it.
  const previousView = useRef<HadithView | null>(null);
  useEffect(() => {
    previousView.current = view;
  }, [view]);
  const book = view ? getHadithBook(view.book) : undefined;
  const chapter = book?.chapters.find(c => c.id === view?.chapter);
  if (book && chapter) {
    return <ChapterReader key={`${book.id}/${chapter.id}/${view?.target ?? ''}`} {...props} book={book} chapter={chapter} />;
  }
  if (book) return <BookScreen key={book.id} {...props} book={book} previousView={previousView} />;
  return <Library {...props} />;
}

/* ------------------------------------------------------------- library */

function Library({ lastRead, saved, onViewChange }: HadithScreenProps) {
  const [subTab, setSubTab] = useState<'books' | 'saved'>('books');
  const lastBook = lastRead ? getHadithBook(lastRead.book) : undefined;
  const lastChapter = lastBook?.chapters.find(c => c.id === lastRead?.chapter);

  return (
    <div className="stack-md">
      <div className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-title">Hadith</h1>
          <p className="page-subtitle">
            {HADITH_TOTAL.toLocaleString('en-US')} authentic hadiths • Arabic, English & Bangla
          </p>
        </div>
      </div>

      {lastBook && lastChapter && (
        <button
          className="hero-card"
          style={{ width: '100%', textAlign: 'left', padding: '18px 22px' }}
          onClick={() => onViewChange(lastRead)}
        >
          <div className="hero-content row-between">
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 12, opacity: 0.82 }}>Continue Reading</div>
              <div style={{ fontSize: 19, fontWeight: 700, marginTop: 2 }}>{lastChapter.name}</div>
              <div style={{ fontSize: 13, opacity: 0.88, marginTop: 2 }}>{lastBook.name}</div>
            </div>
            <ChevronRight size={20} style={{ flexShrink: 0 }} />
          </div>
        </button>
      )}

      <div className="segmented">
        <button className={subTab === 'books' ? 'active' : ''} onClick={() => setSubTab('books')}>
          Books ({HADITH_BOOKS.length})
        </button>
        <button className={subTab === 'saved' ? 'active' : ''} onClick={() => setSubTab('saved')}>
          Saved ({saved.length})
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
                onClick={() => onViewChange({ book: b.id })}
              >
                <div style={{ minWidth: 0 }}>
                  <div className="fw-600" style={{ fontSize: 15 }}>{b.name}</div>
                  <div className="text-xs muted" style={{ marginTop: 2 }}>{b.author}</div>
                  <div className="text-xs muted tabular-nums" style={{ marginTop: 2 }}>
                    {b.count.toLocaleString('en-US')} hadiths • {b.chapters.length} chapters
                  </div>
                </div>
                <div className="font-arabic" style={{ fontSize: 19, color: 'var(--primary)', flexShrink: 0 }}>{b.arabic}</div>
              </button>
            ))}
          </div>
          <AboutSelection />
        </>
      ) : saved.length === 0 ? (
        <div className="card" style={{ padding: 32, textAlign: 'center' }}>
          <div className="muted text-sm">Tap the bookmark on a hadith to keep it here.</div>
        </div>
      ) : (
        <div className="stack-sm">
          {saved.map(s => {
            const b = getHadithBook(s.book);
            if (!b) return null;
            return (
              <button
                type="button"
                key={`${s.book}/${s.key}`}
                className="card hadith-list-item"
                onClick={() => onViewChange({ book: s.book, chapter: s.chapter, target: s.key })}
              >
                <div className="fw-600 text-sm" style={{ color: 'var(--primary)' }}>{b.name} {s.key.replace(/^x/, '')}</div>
                <div className="text-sm muted hadith-snippet">{s.snippet}</div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AboutSelection() {
  return (
    <details className="card hadith-about">
      <summary className="row text-sm fw-600">
        <ShieldCheck size={16} color="var(--primary)" /> How these hadiths were chosen
      </summary>
      <div className="text-sm muted stack-sm" style={{ marginTop: 12, lineHeight: 1.65 }}>
        <p>
          <strong>Bukhari and Muslim:</strong> included as a whole, because scholars accept both collections as sahih.
          About 55 numbers of Muslim have no text in our source, so they are missing here.
        </p>
        <p>
          <strong>Abu Dawud, Tirmidhi, Nasa’i and Ibn Majah:</strong> only hadiths that Al-Albani graded sahih or hasan,
          and that more than half of the scholars listed for the hadith also accepted. Weak, rejected, fabricated and
          ungraded narrations are left out.
        </p>
        <p>
          <strong>Muwatta Malik:</strong> only narrations that Salim al-Hilali graded sahih or hasan. Many are statements
          of Companions or their Successors, and are labelled that way.
        </p>
        <p>
          Scholars sometimes differ, so every hadith from these five books shows each scholar’s grade. Numbers skip where
          a hadith was left out. For rulings, please ask a scholar.
        </p>
        <p>Texts and grades: the open hadith-api collection. Translations can contain mistakes; the Arabic is the reference.</p>
      </div>
    </details>
  );
}

/* ---------------------------------------------------------------- book */

function BookScreen({
  book,
  onViewChange,
  lastRead,
  previousView
}: HadithScreenProps & { book: HadithBook; previousView: RefObject<HadithView | null> }) {
  const [search, setSearch] = useState('');
  const [result, setResult] = useState<{ query: string; hits: HadithHit[]; state: 'searching' | 'done' | 'error' } | null>(null);
  const query = search.trim();
  // A single letter would match nearly everything
  const searching = query.length >= 2 || /^[\d০-৯]$/.test(query);

  // Open on the page with the chapter that was read last
  const lastAt = lastRead?.book === book.id ? book.chapters.findIndex(c => c.id === lastRead.chapter) : -1;
  const pageSize = useListPageSize();
  const [chosenPage, setPage] = useState(() => Math.floor(Math.max(0, lastAt) / pageSize));
  // Fewer pages when the window becomes wider
  const page = Math.min(chosenPage, Math.ceil(book.chapters.length / pageSize) - 1);
  const topRef = useRef<HTMLDivElement>(null);
  const shownChapters = book.chapters.slice(page * pageSize, (page + 1) * pageSize);
  const matchingChapters = searching ? book.chapters.filter(c => c.name.toLowerCase().includes(query.toLowerCase())) : [];
  const openChapter = (c: HadithChapter) => onViewChange({ book: book.id, chapter: c.id });

  // Coming back from a chapter: show the list where the reader left it
  useEffect(() => {
    const from = previousView.current?.chapter;
    if (from === undefined) return;
    document.getElementById(`hadith-chapter-${from}`)?.scrollIntoView({ block: 'center' });
  }, [previousView]);

  useEffect(() => {
    if (!searching) return;
    const abort = new AbortController();
    const timer = window.setTimeout(() => {
      setResult({ query, hits: [], state: 'searching' });
      searchHadithBook(book, query, abort.signal, hits => {
        if (!abort.signal.aborted) setResult({ query, hits, state: 'searching' });
      })
        .then(() => {
          if (!abort.signal.aborted) setResult(prev => (prev ? { ...prev, state: 'done' } : prev));
        })
        .catch(() => {
          if (!abort.signal.aborted) setResult(prev => (prev ? { ...prev, state: 'error' } : prev));
        });
    }, 350);
    return () => {
      window.clearTimeout(timer);
      abort.abort();
    };
  }, [book, query, searching]);

  const current = result?.query === query ? result : null;

  return (
    <div className="stack-md">
      <div>
        <button className="btn btn-outline" onClick={() => onViewChange(null)}>
          <ArrowLeft size={15} /> All books
        </button>
      </div>

      <div className="hero-card" style={{ padding: '20px 24px', textAlign: 'center' }}>
        <div className="hero-content">
          <div className="font-arabic" style={{ fontSize: 28, lineHeight: 1.4 }}>{book.arabic}</div>
          <h1 style={{ fontSize: 20, fontWeight: 700, margin: '2px 0 0' }}>{book.name}</h1>
          <div style={{ fontSize: 13, opacity: 0.88, marginTop: 4 }}>
            {book.author} • {book.count.toLocaleString('en-US')} hadiths
          </div>
        </div>
      </div>

      {lastAt >= 0 && lastRead && !searching && (
        <button type="button" className="card row-between hadith-list-item" onClick={() => onViewChange(lastRead)}>
          <span style={{ minWidth: 0 }}>
            <span className="text-xs fw-600" style={{ color: 'var(--gold)', display: 'block' }}>Continue reading</span>
            <span className="fw-600" style={{ fontSize: 14 }}>{book.chapters[lastAt].name}</span>
          </span>
          <ChevronRight size={18} style={{ flexShrink: 0, color: 'var(--text-faint)' }} />
        </button>
      )}

      <div style={{ position: 'relative' }} className="list-top" ref={topRef}>
        <Search
          size={16}
          style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-faint)' }}
        />
        <input
          className="input-field"
          style={{ paddingLeft: 40 }}
          placeholder="Chapter, hadith number or words…"
          aria-label={`Search ${book.name}`}
          value={search}
          onChange={e => setSearch(e.target.value)}
        />
      </div>

      {searching ? (
        <>
          {matchingChapters.length > 0 && (
            <div className="grid-2">
              {matchingChapters.map(c => <ChapterCard key={c.id} chapter={c} onOpen={() => openChapter(c)} />)}
            </div>
          )}
          <div className="text-sm muted" role="status">
            {!current || current.state === 'searching'
              ? `Searching… ${current?.hits.length ? `${current.hits.length} found` : ''}`
              : current.state === 'error'
                ? 'The search stopped because a chapter could not be opened.'
                : current.hits.length === 0
                  ? 'No matching hadith in this book.'
                  : current.hits.length >= SEARCH_LIMIT
                    ? `First ${SEARCH_LIMIT} matches. Add a word to narrow it down.`
                    : `${current.hits.length} found`}
          </div>
          <div className="stack-sm">
            {current?.hits.map(({ chapter, hadith }) => (
              <button
                type="button"
                key={hadithKey(hadith)}
                className="card hadith-list-item"
                onClick={() => onViewChange({ book: book.id, chapter: chapter.id, target: hadithKey(hadith) })}
              >
                <div className="fw-600 text-sm" style={{ color: 'var(--primary)' }}>
                  {hadithNumber(hadith)} <span className="muted" style={{ fontWeight: 500 }}>• {chapter.name}</span>
                </div>
                <div className="text-sm muted hadith-snippet">{snippetFor(hadith, query)}</div>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <div className="grid-2">
            {shownChapters.map(c => <ChapterCard key={c.id} chapter={c} onOpen={() => openChapter(c)} />)}
          </div>
          <Pager
            page={page}
            pageSize={pageSize}
            total={book.chapters.length}
            label="Pages of chapters"
            top={topRef}
            onPage={setPage}
          />
        </>
      )}
    </div>
  );
}

function ChapterCard({ chapter: c, onOpen }: { chapter: HadithChapter; onOpen: () => void }) {
  return (
    <button type="button" id={`hadith-chapter-${c.id}`} className="card row hadith-list-item" style={{ gap: 12 }} onClick={onOpen}>
      <span className="hadith-badge tabular-nums">{c.id || '•'}</span>
      <span style={{ minWidth: 0 }}>
        <span className="fw-600" style={{ fontSize: 14, display: 'block' }}>{c.name}</span>
        <span className="text-xs muted tabular-nums">
          {c.count} {c.count === 1 ? 'hadith' : 'hadiths'} • No. {c.from === c.to ? c.from : `${c.from}–${c.to}`}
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
  onViewChange,
  onToggleSaved,
  onUpdateSettings,
  onToast
}: HadithScreenProps & { book: HadithBook; chapter: HadithChapter }) {
  const target = view?.target;
  const [list, setList] = useState<Hadith[] | null>(null);
  const [failed, setFailed] = useState(false);
  // Only a window of the chapter is on the page: some chapters have hundreds of long hadiths
  const [range, setRange] = useState({ from: 0, to: PAGE });
  const moreRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<HTMLElement>(null);

  useEffect(() => {
    let mounted = true;
    loadHadithChapter(book.id, chapter.id)
      .then(items => {
        if (!mounted) return;
        const at = target ? Math.max(0, items.findIndex(h => hadithKey(h) === target)) : 0;
        setRange({ from: at, to: at + PAGE });
        setList(items);
      })
      .catch(() => {
        if (mounted) setFailed(true);
      });
    return () => {
      mounted = false;
    };
  }, [book.id, chapter.id, target]);

  useEffect(() => {
    if (list && target) targetRef.current?.scrollIntoView({ block: 'start' });
  }, [list, target]);

  const hasMore = !!list && range.to < list.length;
  useEffect(() => {
    const el = moreRef.current;
    if (!el || !hasMore) return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) setRange(r => ({ ...r, to: r.to + PAGE }));
      },
      { rootMargin: '1200px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [hasMore, range.to]);

  const position = book.chapters.indexOf(chapter);
  const next = book.chapters[position + 1];

  const copy = async (h: Hadith) => {
    const parts = [
      h.a,
      settings.translationLang !== 'bn' && h.e,
      settings.translationLang !== 'en' && h.b,
      `[${hadithReference(book, chapter, h)}${h.q ? ` • ${h.q}` : ''}]`
    ];
    try {
      await navigator.clipboard.writeText(parts.filter(Boolean).join('\n\n'));
      onToast('Hadith copied with its reference');
    } catch {
      onToast('Could not copy');
    }
  };

  return (
    <div className="stack-md">
      <div>
        <button className="btn btn-outline" onClick={() => onViewChange({ book: book.id })}>
          <ArrowLeft size={15} /> {book.name}
        </button>
      </div>

      <div className="hero-card" style={{ padding: '18px 22px', textAlign: 'center' }}>
        <div className="hero-content">
          <h1 style={{ fontSize: 19, fontWeight: 700, margin: 0 }}>{chapter.name}</h1>
          <div style={{ fontSize: 13, opacity: 0.88, marginTop: 4 }}>
            {book.name}
            {chapter.id > 0 && ` • Book ${chapter.id}`} • {chapter.count} {chapter.count === 1 ? 'hadith' : 'hadiths'}
          </div>
        </div>
      </div>

      <div className="card row-between" style={{ padding: '12px 16px', flexWrap: 'wrap', gap: 12 }}>
        <div className="row" style={{ gap: 6 }}>
          <span className="text-xs muted fw-600">Translation:</span>
          {(['en', 'bn', 'both'] as TranslationLang[]).map(lang => (
            <button
              key={lang}
              className={`btn ${settings.translationLang === lang ? 'btn-soft' : 'btn-outline'}`}
              style={{ padding: '5px 10px', fontSize: 12 }}
              aria-pressed={settings.translationLang === lang}
              onClick={() => onUpdateSettings({ translationLang: lang })}
            >
              {lang === 'en' ? 'English' : lang === 'bn' ? 'বাংলা' : 'Both'}
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 6 }}>
          <span className="text-xs muted fw-600">Arabic Size:</span>
          <button
            className="btn btn-outline"
            style={{ padding: '5px 9px' }}
            onClick={() => onUpdateSettings({ arabicFontSize: Math.max(20, settings.arabicFontSize - 2) })}
            aria-label="Decrease Arabic font size"
          >
            <Minus size={13} />
          </button>
          <button
            className="btn btn-outline"
            style={{ padding: '5px 9px' }}
            onClick={() => onUpdateSettings({ arabicFontSize: Math.min(40, settings.arabicFontSize + 2) })}
            aria-label="Increase Arabic font size"
          >
            <Plus size={13} />
          </button>
        </div>
      </div>

      {!list ? (
        <div className="card" style={{ padding: 36, textAlign: 'center' }}>
          <div className="muted text-sm">{failed ? 'This chapter could not be opened. Please go back and try again.' : 'Loading…'}</div>
        </div>
      ) : (
        <div className="stack-sm">
          {range.from > 0 && (
            <button className="btn btn-outline" onClick={() => setRange(r => ({ ...r, from: Math.max(0, r.from - PAGE) }))}>
              Show earlier hadiths
            </button>
          )}
          {list.slice(range.from, range.to).map(h => {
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
          {hasMore ? (
            <div ref={moreRef} className="muted text-sm" style={{ padding: 16, textAlign: 'center' }}>Loading more…</div>
          ) : (
            next && (
              <button className="btn btn-soft" onClick={() => onViewChange({ book: book.id, chapter: next.id })}>
                Next: {next.name} <ChevronRight size={15} />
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
          <span className="pill pill-primary">{h.q ?? 'Sahih'}</span>
          {h.k && <span className="pill pill-gold">{h.k === 'c' ? 'Companion’s statement' : 'Successor’s statement'}</span>}
        </div>
        <div className="row" style={{ gap: 0, flexShrink: 0 }}>
          <button className="btn-icon" onClick={onCopy} aria-label={`Copy hadith ${hadithNumber(h)}`}>
            <Copy size={16} />
          </button>
          <button
            className="btn-icon"
            onClick={onToggleSaved}
            aria-label={`Save hadith ${hadithNumber(h)}`}
            aria-pressed={isSaved}
            style={{ color: isSaved ? 'var(--gold)' : undefined }}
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
      {lang === 'bn' && !h.b && <p className="text-xs faint" style={{ margin: '6px 0 0' }}>No Bangla translation for this hadith.</p>}
      {lang === 'en' && !h.e && <p className="text-xs faint" style={{ margin: '6px 0 0' }}>No English translation for this hadith.</p>}

      <footer className="hadith-ref text-xs muted">
        <div>
          <span className="fw-600">Reference:</span> {hadithReference(book, chapter, h)}
        </div>
        {h.g && (
          <div>
            <span className="fw-600">Grades:</span> {h.g.map(([s, grade]) => `${book.scholars[s]}: ${grade}`).join(' • ')}
          </div>
        )}
        {url && (
          <a href={url} target="_blank" rel="noopener noreferrer">
            Check on sunnah.com <ExternalLink size={11} />
          </a>
        )}
      </footer>
    </article>
  );
}
