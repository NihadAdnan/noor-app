import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react';
import { Bookmark, BookmarkCheck, ChevronDown, ChevronUp, Copy, ExternalLink } from 'lucide-react';
import { hadithNumber, hadithReference, sunnahUrl, type Hadith, type HadithBook, type HadithChapter } from '../lib/hadithApi';
import { arabicPieces, splitNarrator, splitNote, tidyEnglish } from '../lib/hadithText';
import { gradeName, t, tr } from '../lib/i18n';
import { paragraphsOf } from '../lib/tafsirApi';
import type { AppSettings } from '../types';

interface HadithCardProps {
  book: HadithBook;
  chapter: HadithChapter;
  hadith: Hadith;
  settings: AppSettings;
  isSaved: boolean;
  /** Opened by the reader from a search or a bookmark: shown in full */
  chosen: boolean;
  cardRef?: Ref<HTMLElement>;
  onCopy: () => void;
  onToggleSaved: () => void;
}

export function HadithCard({ book, chapter, hadith: h, settings, isSaved, chosen, cardRef, onCopy, onToggleSaved }: HadithCardProps) {
  const [open, setOpen] = useState(chosen);
  const [tall, setTall] = useState<Record<string, boolean>>({});
  const textRef = useRef<HTMLDivElement>(null);
  const lang = settings.translationLang;
  const url = sunnahUrl(book, h);
  const missing = !h.b && !h.e
    ? t('No translation for this hadith.')
    : lang !== 'en' && !h.b
      ? t('No Bangla translation for this hadith.')
      : lang !== 'bn' && !h.e
        ? t('No English translation for this hadith.')
        : lang !== 'en' && h.part
          ? t('The Bangla here may be only a part of this hadith. The full text is in English above.')
          : '';
  const { hadith, note } = splitNote(book.id, h.a);
  const isLong = Object.values(tall).some(Boolean);
  const fold = (id: string) => ({
    folded: !open,
    onTall: (is: boolean) => setTall(now => (!!now[id] === is ? now : { ...now, [id]: is }))
  });

  const close = () => {
    setOpen(false);
    // The reader was at the end of a long text: back to its beginning
    if ((textRef.current?.getBoundingClientRect().top ?? 0) < 0) {
      requestAnimationFrame(() => textRef.current?.closest('article')?.scrollIntoView({ block: 'start' }));
    }
  };

  return (
    <article ref={cardRef} className="card hadith-card">
      <div className="row-between">
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <span className="hadith-number tabular-nums">{hadithNumber(h)}</span>
          <span className="pill pill-primary">{gradeName(h.q ?? 'Sahih')}</span>
          {h.k && <span className="pill pill-gold">{h.k === 'c' ? t('Companion’s statement') : t('Successor’s statement')}</span>}
        </div>
        <div className="row hadith-tools">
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

      <div ref={textRef}>
        <Fold {...fold('ar')} lines={4}>
          <Arabic text={hadith} size={Math.max(18, settings.arabicFontSize - 6)} />
        </Fold>
        {h.e && (lang !== 'bn' || !h.b || h.part) && (
          <Fold {...fold('en')} lines={6}>
            <Translation text={tidyEnglish(h.e)} lang="en" />
          </Fold>
        )}
        {h.b && (lang !== 'en' || !h.e) && (
          <Fold {...fold('bn')} lines={6}>
            <Translation text={h.b} lang="bn" />
          </Fold>
        )}
        {missing && <p className="hadith-missing">{missing}</p>}
      </div>

      {isLong && (
        <button type="button" className="btn btn-soft hadith-more" aria-expanded={open} onClick={() => (open ? close() : setOpen(true))}>
          {open ? <>{t('Show less')} <ChevronUp size={17} /></> : <>{t('Read the full hadith')} <ChevronDown size={17} /></>}
        </button>
      )}

      {note && (
        <details className="hadith-note">
          <summary>
            <span>{book.id === 'tirmidhi' ? t('Imam Tirmidhi’s note (Arabic)') : t('Imam Abu Dawud’s note (Arabic)')}</span>
            <ChevronDown size={17} aria-hidden="true" />
          </summary>
          <Arabic text={note} size={Math.max(17, settings.arabicFontSize - 9)} />
        </details>
      )}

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

function Arabic({ text, size }: { text: string; size: number }) {
  return (
    <p className="hadith-arabic" lang="ar" dir="rtl" style={{ fontSize: size }}>
      {arabicPieces(text).map((piece, i) => (piece.quoted ? <span key={i} className="hadith-quote">{piece.text}</span> : piece.text))}
    </p>
  );
}

function Translation({ text, lang }: { text: string; lang: 'en' | 'bn' }) {
  const { narrator, rest } = splitNarrator(text);
  return (
    <div className="hadith-text" lang={lang}>
      {narrator && <p className="hadith-narrator">{narrator}</p>}
      {paragraphsOf(rest).map((paragraph, i) => <p key={i}>{paragraph}</p>)}
    </div>
  );
}

interface FoldProps {
  folded: boolean;
  /** Lines that stay visible */
  lines: number;
  onTall: (tall: boolean) => void;
  children: ReactNode;
}

/** Shows the beginning of a long text. A text that is only a little longer is never cut. */
function Fold({ folded, lines, onTall, children }: FoldProps) {
  const inner = useRef<HTMLDivElement>(null);
  const [cut, setCut] = useState<number | null>(null);
  const report = useRef(onTall);
  useEffect(() => {
    report.current = onTall;
  });

  useEffect(() => {
    const el = inner.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      const line = parseFloat(getComputedStyle(el.querySelector('p') ?? el).lineHeight);
      const isTall = el.offsetHeight > line * (lines + 2.5);
      setCut(isTall ? Math.round(line * lines) : null);
      report.current(isTall);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [lines]);

  const isCut = folded && cut !== null;
  return (
    <div className={`hadith-fold ${isCut ? 'is-cut' : ''}`} style={isCut ? { maxHeight: cut } : undefined}>
      <div ref={inner}>{children}</div>
    </div>
  );
}
