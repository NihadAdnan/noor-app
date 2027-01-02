import { Fragment, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import {
  BookOpenText, ChevronDown, ChevronRight, Coins, Droplets, Handshake, Hourglass, HeartHandshake, House, Landmark, RotateCw, ScrollText, ShieldCheck, Sparkles, Utensils
} from 'lucide-react';
import { HADITH_TOPICS, LOOKED_FOR, TOPIC_GROUPS, type HadithTopic, type TopicGroupId } from '../data/hadithTopics';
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
  type Hadith,
  type HadithBook,
  type HadithChapter,
  type HadithFilter,
  type HadithView,
  type SavedHadith
} from '../lib/hadithApi';
import { digits, gradeName, isBangla, num, t, tr } from '../lib/i18n';
import { warmUp } from '../lib/library';
import { useHadithFeed, type FeedChapter } from '../lib/useHadithFeed';
import type { AppSettings } from '../types';
import { HadithCard } from './HadithCard';
import { ChapterCard, HadithSearch } from './HadithSearch';
import { OfflineButton } from './OfflineButton';
import { BackButton, Empty, ReadingOptions, Skeleton, PageTitle } from './ui';

export type LibraryTab = 'topics' | 'books' | 'saved';
export interface TopicView {
  id: string;
  /** Only this book */
  book?: string;
  /** Begins with this chapter, like "muslim/38" */
  chapter?: string;
}

const GROUP_ICONS: Record<TopicGroupId, ReactNode> = {
  faith: <Sparkles size={19} />, quran: <BookOpenText size={19} />, prayer: <Droplets size={19} />, pillars: <Coins size={19} />, character: <HeartHandshake size={19} />,
  family: <House size={19} />, daily: <Utensils size={19} />, dealings: <Handshake size={19} />, history: <ScrollText size={19} />, hereafter: <Hourglass size={19} />
};

/** The chapters of a topic, book after book */
const chaptersOf = (topic: HadithTopic, only?: string): FeedChapter[] =>
  HADITH_BOOKS.filter(b => !only || b.id === only).flatMap(book => (topic.in[book.id] ?? []).flatMap(id => {
    const chapter = book.chapters.find(c => c.id === id);
    return chapter ? [{ book, chapter }] : [];
  }));
const countOf = (chapters: FeedChapter[]) => chapters.reduce((n, c) => n + c.chapter.count, 0);

interface HadithScreenProps {
  settings: AppSettings;
  view: HadithView | null;
  lastRead: HadithView | null;
  saved: SavedHadith[];
  /** The search, its filters and the list page; they stay while a hadith is read */
  search: string;
  filter: HadithFilter | null;
  /** The open topic */
  topic: TopicView | null;
  tab: LibraryTab;
  onKeep: (change: { search?: string; hadithFilter?: HadithFilter | null; hadithTab?: LibraryTab }) => void;
  onOpenTopic: (topic: TopicView) => void;
  /** Another part of the topic, in place of this one */
  onReplaceTopic: (topic: TopicView) => void;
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
  useEffect(warmUp, []);
  const { view } = props;
  const book = view ? getHadithBook(view.book) : undefined;
  const chapter = book?.chapters.find(c => c.id === view?.chapter);
  if (book && chapter) {
    return <ChapterReader key={`${book.id}/${chapter.id}/${view?.target ?? ''}`} {...props} book={book} chapter={chapter} />;
  }
  const topic = props.topic && HADITH_TOPICS.find(x => x.id === props.topic?.id);
  if (topic) return <TopicScreen key={`${topic.id}/${props.topic?.book ?? ''}/${props.topic?.chapter ?? ''}`} {...props} subject={topic} />;
  if (book) return <BookScreen key={book.id} {...props} book={book} />;
  return <Library {...props} />;
}

/* ------------------------------------------------------------- library */

function Library({ lastRead, saved, search, filter, settings, tab, onKeep, onOpen, onOpenTopic }: HadithScreenProps) {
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
        {([['topics', t('Topics')], ['books', t('Books')], ['saved', saved.length ? t('Saved {count}', { count: saved.length }) : t('Saved')]] as Array<[LibraryTab, string]>).map(([id, label]) => (
          <button type="button" key={id} className={tab === id ? 'active' : ''} aria-pressed={tab === id} onClick={() => onKeep({ hadithTab: id })}>{label}</button>
        ))}
      </div>

      {tab === 'topics' ? (
        <>
          <div className="topic-groups">
            {TOPIC_GROUPS.map(group => (
              <section key={group.id} className="card topic-group" aria-labelledby={`topics-${group.id}`}>
                <h2 id={`topics-${group.id}`}><span aria-hidden="true">{GROUP_ICONS[group.id]}</span> {t(group.name)}</h2>
                <div className="topic-chips">
                  {group.topics.map(topic => (
                    <button type="button" key={topic.id} onClick={() => onOpenTopic({ id: topic.id })}>
                      {t(topic.name)} <small className="tabular-nums">{num(countOf(chaptersOf(topic)))}</small>
                    </button>
                  ))}
                </div>
              </section>
            ))}
            <section className="card topic-group" aria-labelledby="topics-words">
              <h2 id="topics-words"><span aria-hidden="true"><Landmark size={19} /></span> {t('Hadiths that mention…')}</h2>
              <div className="topic-chips">
                {LOOKED_FOR.map(word => {
                  const text = isBangla() ? word.bn : word.en;
                  return <button type="button" key={word.en} onClick={() => { onKeep({ search: text }); window.scrollTo({ top: 0 }); }}>{text}</button>;
                })}
              </div>
            </section>
          </div>
          <p className="text-sm muted topic-note">{t('The topics are the chapters in which the collectors of these books placed their own hadiths.')}</p>
        </>
      ) : tab === 'books' ? (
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
        <div className="stack-sm">
          {saved.map(s => {
            const b = getHadithBook(s.book);
            if (!b) return null;
            return (
              <button
                type="button"
                key={`${s.book}/${s.key}`}
                className="card hadith-list-item"
                data-jump={`${tr(b.name)} ${digits(s.key.replace(/^x/, ''))}`}
                onClick={() => onOpen({ book: s.book, chapter: s.chapter, target: s.key })}
              >
                <div className="fw-600 text-sm" style={{ color: 'var(--primary)' }}>{tr(b.name)} {digits(s.key.replace(/^x/, ''))}</div>
                <div className="text-sm muted hadith-snippet">{s.snippet}</div>
              </button>
            );
          })}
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
  onKeep,
  onOpen,
  onBack,
  lastRead
}: HadithScreenProps & { book: HadithBook }) {
  const lastAt = lastRead?.book === book.id ? book.chapters.findIndex(c => c.id === lastRead.chapter) : -1;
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
          <div className="card">
            <OfflineButton name={bookDownload(book.id)} files={bookFiles(book)} title={t('Download the whole book')} size={t('{mb} MB', { mb: digits(book.mb) })} />
          </div>
          <div className="grid-2">
            {book.chapters.map(c => <ChapterCard key={c.id} book={book} chapter={c} onOpen={() => openChapter(c)} />)}
          </div>
      </HadithSearch>
    </div>
  );
}

/* --------------------------------------------------------------- topic */

function TopicScreen({ subject, topic, settings, onReplaceTopic, onBack, onUpdateSettings, ...rest }: HadithScreenProps & { subject: HadithTopic }) {
  const all = useMemo(() => chaptersOf(subject), [subject]);
  const chapters = useMemo(() => chaptersOf(subject, topic?.book), [subject, topic?.book]);
  const books = HADITH_BOOKS.filter(b => subject.in[b.id]);
  // Where the chosen chapter begins in the list
  const at = chapters.findIndex(c => `${c.book.id}/${c.chapter.id}` === topic?.chapter);
  const start = at > 0 ? countOf(chapters.slice(0, at)) : 0;

  return (
    <div className="stack-md">
      <PageTitle title={t(subject.name)} sub={t(books.length === 1 ? '{count} hadiths in 1 book' : '{count} hadiths in {books} books', { count: num(countOf(all)), books: books.length })} onBack={onBack} />
      {books.length > 1 && (
        <div className="topic-books" role="group" aria-label={t('Books')} ref={row => {
          const chosen = row?.querySelector<HTMLElement>('.active');
          if (row && chosen) row.scrollLeft = chosen.offsetLeft - row.offsetLeft - 16;
        }}>
          <button type="button" className={topic?.book ? '' : 'active'} aria-pressed={!topic?.book} onClick={() => onReplaceTopic({ id: subject.id })}>{t('All')}</button>
          {books.map(b => (
            <button type="button" key={b.id} className={topic?.book === b.id ? 'active' : ''} aria-pressed={topic?.book === b.id} onClick={() => onReplaceTopic({ id: subject.id, book: b.id })}>
              {tr(b.name)} <small className="tabular-nums">{num(countOf(chaptersOf(subject, b.id)))}</small>
            </button>
          ))}
        </div>
      )}
      {all.length > 1 && (
        <details className="card read-options">
          <summary>
            <ScrollText size={18} aria-hidden="true" />
            <span className="fw-600">{t('Chapters of this topic')}</span>
            <span className="read-options-now">{num(all.length)}</span>
            <ChevronDown size={18} aria-hidden="true" />
          </summary>
          <div className="topic-chapters">
            {all.map(({ book, chapter }) => (
              <button type="button" key={`${book.id}/${chapter.id}`} onClick={() => onReplaceTopic({ id: subject.id, chapter: `${book.id}/${chapter.id}` })}>
                <span>{chapterName(book.id, chapter)}<small>{tr(book.name)}</small></span>
                <small className="tabular-nums">{num(chapter.count)}</small>
              </button>
            ))}
          </div>
        </details>
      )}
      <ReadingOptions settings={settings} onUpdateSettings={onUpdateSettings} />
      <HadithFeed chapters={chapters} start={start} withHeadings settings={settings} {...rest} />
    </div>
  );
}

/* -------------------------------------------------------------- reader */

function ChapterReader({
  book,
  chapter,
  view,
  settings,
  onOpen,
  onReplace,
  onBack,
  onUpdateSettings,
  ...rest
}: HadithScreenProps & { book: HadithBook; chapter: HadithChapter }) {
  const chapters = useMemo(() => [{ book, chapter }], [book, chapter]);
  const next = book.chapters[book.chapters.indexOf(chapter) + 1];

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

      <HadithFeed
        chapters={chapters}
        target={view?.target}
        settings={settings}
        {...rest}
        end={next && (
          <button type="button" className="btn btn-soft" onClick={() => onReplace({ book: book.id, chapter: next.id })}>
            {t('Next: {name}', { name: chapterName(book.id, next) })} <ChevronRight size={15} />
          </button>
        )}
      />
    </div>
  );
}

/* ---------------------------------------------------------------- feed */

interface HadithFeedProps extends Pick<HadithScreenProps, 'settings' | 'saved' | 'onToggleSaved' | 'onToast'> {
  chapters: FeedChapter[];
  /** Place in the list to begin with */
  start?: number;
  /** Begins with this hadith of the first chapter */
  target?: string;
  /** Says where the next chapter begins */
  withHeadings?: boolean;
  /** After the last one */
  end?: ReactNode;
}

/** Hadiths below each other, without pages: the next ones are there before the reader comes to them. */
function HadithFeed({ chapters, start = 0, target, withHeadings, end, settings, saved, onToggleSaved, onToast }: HadithFeedProps) {
  const [{ book, chapter }] = chapters;
  // Only a window of the chapter is on the page: some chapters have hundreds of long hadiths.
  // null = still looking for the place of the target
  const [range, setRange] = useState(target ? null : { from: start, to: start + PAGE });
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
  const { at, total, failed, retry } = useHadithFeed(chapters, from, to);
  const rows = range ? Array.from({ length: Math.max(0, Math.min(to, total) - from) }, (_, i) => at(from + i)) : [];
  const missing = rows.some(r => !r.hadith);
  const opened = !!rows[0]?.hadith;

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

  const copy = async ({ book, chapter }: FeedChapter, h: Hadith) => {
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

  if ((failed || lost) && !opened) {
    return (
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
    );
  }
  if (!opened) return <Skeleton rows={3} height={200} />;
  return (
    <div className="stack-sm">
      {from > 0 && (
        <button type="button" className="btn btn-outline" onClick={() => setRange(r => r && { ...r, from: Math.max(0, r.from - PAGE) })}>
          {t('Show earlier hadiths')}
        </button>
      )}
      {rows.map((row, i) => {
        const h = row.hadith;
        if (!h) return failed ? null : <span key={`wait-${from + i}`} className="skeleton" style={{ height: 200 }} />;
        const key = hadithKey(h);
        return (
          <Fragment key={`${row.book.id}/${row.chapter.id}/${key}`}>
            {withHeadings && (i === 0 || row.isFirst) && (
              <h2 className="feed-chapter">
                {chapterName(row.book.id, row.chapter)}
                <small>{tr(row.book.name)}</small>
              </h2>
            )}
            <HadithCard
              cardRef={key === target ? targetRef : undefined}
              chosen={key === target}
              book={row.book}
              chapter={row.chapter}
              hadith={h}
              settings={settings}
              isSaved={saved.some(s => s.book === row.book.id && s.key === key)}
              onCopy={() => void copy(row, h)}
              onToggleSaved={() => onToggleSaved({ book: row.book.id, chapter: row.chapter.id, key, snippet: (h.e || h.b).slice(0, 180) })}
            />
          </Fragment>
        );
      })}
      {failed && missing ? (
        <Empty action={<button type="button" className="btn btn-soft" onClick={retry}><RotateCw size={16} /> {t('Try again')}</button>}>
          {t('The next hadiths could not be opened. Check your internet and try again.')}
        </Empty>
      ) : hasMore ? (
        <div ref={moreRef}><Skeleton rows={1} height={180} /></div>
      ) : (
        end
      )}
    </div>
  );
}
