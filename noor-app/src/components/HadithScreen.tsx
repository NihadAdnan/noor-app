import { useEffect, useRef, useState } from 'react';
import {
  ChevronRight,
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
  hadithReference,
  loadHadithPart,
  type Hadith,
  type HadithBook,
  type HadithChapter,
  type HadithFilter,
  type HadithView,
  type SavedHadith
} from '../lib/hadithApi';
import { digits, gradeName, num, t, tr } from '../lib/i18n';
import { useListPageSize } from '../lib/useListPageSize';
import { useParts } from '../lib/useParts';
import type { AppSettings } from '../types';
import { HadithCard } from './HadithCard';
import { ChapterCard, HadithSearch } from './HadithSearch';
import { OfflineButton } from './OfflineButton';
import { Pager } from './Pager';
import { BackButton, Empty, ReadingOptions, Skeleton, PageTitle } from './ui';

interface HadithScreenProps {
  settings: AppSettings;
  view: HadithView | null;
  lastRead: HadithView | null;
  saved: SavedHadith[];
  /** The search, its filters and the list page; they stay while a hadith is read */
  search: string;
  filter: HadithFilter | null;
  listPage: number | null;
  onKeep: (change: { search?: string; hadithFilter?: HadithFilter | null; listPage?: number }) => void;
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

function Library({ lastRead, saved, search, filter, settings, onKeep, onOpen }: HadithScreenProps) {
  const [subTab, setSubTab] = useState<'books' | 'saved'>('books');
  const [savedPage, setSavedPage] = useState(0);
  const savedAt = Math.min(savedPage, Math.max(0, Math.ceil(saved.length / PAGE) - 1));
  const savedTop = useRef<HTMLDivElement>(null);
  const lastBook = lastRead ? getHadithBook(lastRead.book) : undefined;
  const lastChapter = lastBook?.chapters.find(c => c.id === lastRead?.chapter);

  return (
    <div className="stack-md">
      <PageTitle title={t('Hadith')} sub={t('{count} authentic hadiths', { count: num(HADITH_TOTAL) })} />

      <HadithSearch search={search} filter={filter} lang={settings.translationLang} onKeep={onKeep} onOpen={onOpen}>
      {lastBook && lastChapter && (
        <button
          className="hero-card"
          style={{ width: '100%', textAlign: 'left', padding: '18px 22px' }}
          onClick={() => lastRead && onOpen(lastRead)}
        >
          <div className="hero-content row-between">
            <div style={{ minWidth: 0 }}>
              <div style={{ fontSize: 'calc(12px * var(--type))', opacity: 0.82 }}>{t('Continue Reading')}</div>
              <div style={{ fontSize: 'calc(19px * var(--type))', fontWeight: 700, marginTop: 2 }}>{chapterName(lastBook.id, lastChapter)}</div>
              <div style={{ fontSize: 'calc(13px * var(--type))', opacity: 0.88, marginTop: 2 }}>{tr(lastBook.name)}</div>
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
                  <div className="fw-600" style={{ fontSize: 'calc(15px * var(--type))' }}>{tr(b.name)}</div>
                  <div className="text-xs muted" style={{ marginTop: 2 }}>{tr(b.author)}</div>
                  <div className="text-xs muted tabular-nums" style={{ marginTop: 2 }}>
                    {t('{count} hadiths • {chapters} chapters', { count: num(b.count), chapters: b.chapters.length })}
                  </div>
                </div>
                <div className="font-arabic" style={{ fontSize: 'calc(19px * var(--type))', color: 'var(--text-muted)', flexShrink: 0 }}>{b.arabic}</div>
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
      </HadithSearch>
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

function BookScreen({
  book,
  search,
  filter,
  settings,
  listPage,
  onKeep,
  onOpen,
  onBack,
  lastRead
}: HadithScreenProps & { book: HadithBook }) {
  // Open on the page with the chapter that was read last
  const lastAt = lastRead?.book === book.id ? book.chapters.findIndex(c => c.id === lastRead.chapter) : -1;
  const pageSize = useListPageSize();
  const chosenPage = listPage ?? Math.floor(Math.max(0, lastAt) / pageSize);
  // Fewer pages when the window becomes wider
  const page = Math.min(chosenPage, Math.ceil(book.chapters.length / pageSize) - 1);
  const topRef = useRef<HTMLDivElement>(null);
  const shownChapters = book.chapters.slice(page * pageSize, (page + 1) * pageSize);
  const openChapter = (c: HadithChapter) => onOpen({ book: book.id, chapter: c.id });

  return (
    <div className="stack-md">
      <BackButton onClick={onBack} />

      <div className="hero-card" style={{ padding: '20px 24px', textAlign: 'center' }}>
        <div className="hero-content">
          <div className="font-arabic" style={{ fontSize: 'calc(28px * var(--type))', lineHeight: 1.4 }}>{book.arabic}</div>
          <h1 style={{ fontSize: 'calc(20px * var(--type))', fontWeight: 700, margin: '2px 0 0' }}>{tr(book.name)}</h1>
          <div style={{ fontSize: 'calc(13px * var(--type))', opacity: 0.88, marginTop: 4 }}>
            {t('{author} • {count} hadiths', { author: tr(book.author), count: num(book.count) })}
          </div>
        </div>
      </div>

      {lastAt >= 0 && lastRead && !search && (
        <button type="button" className="card row-between hadith-list-item" onClick={() => onOpen(lastRead)}>
          <span style={{ minWidth: 0 }}>
            <span className="text-xs fw-600" style={{ color: 'var(--gold-text)', display: 'block' }}>{t('Continue reading')}</span>
            <span className="fw-600" style={{ fontSize: 'calc(14px * var(--type))' }}>{chapterName(book.id, book.chapters[lastAt])}</span>
          </span>
          <ChevronRight size={18} style={{ flexShrink: 0, color: 'var(--text-faint)' }} />
        </button>
      )}

      <HadithSearch book={book} search={search} filter={filter} lang={settings.translationLang} onKeep={onKeep} onOpen={onOpen}>
          <div className="grid-2 list-top" ref={topRef}>
            {shownChapters.map(c => <ChapterCard key={c.id} book={book} chapter={c} onOpen={() => openChapter(c)} />)}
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
      </HadithSearch>
    </div>
  );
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
      (settings.translationLang !== 'bn' || !h.b || h.part) && h.e,
      (settings.translationLang !== 'en' || !h.e) && h.b,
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
          <h1 style={{ fontSize: 'calc(19px * var(--type))', fontWeight: 700, margin: 0 }}>{chapterName(book.id, chapter)}</h1>
          <div style={{ fontSize: 'calc(13px * var(--type))', opacity: 0.88, marginTop: 4 }}>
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
                chosen={key === target}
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
