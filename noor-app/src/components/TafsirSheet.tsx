import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Copy, Loader2, Pause, RotateCw, Volume2, X } from 'lucide-react';
import { digits, isBangla, reference, surahName, t } from '../lib/i18n';
import { useSpeech } from '../lib/speech';
import { loadTafsir, paragraphsOf, tafsirFile, tafsirsIn, type Tafsir, type TafsirText } from '../lib/tafsirApi';
import type { AppSettings, AyahDetail, SurahSummary } from '../types';
import { SaveButton } from './OfflineButton';
import { Empty, Skeleton } from './ui';

interface TafsirSheetProps {
  surah: SurahSummary;
  ayahs: AyahDetail[];
  ayah: number;
  settings: AppSettings;
  onAyah: (ayah: number) => void;
  onUpdateSettings: (partial: Partial<AppSettings>) => void;
  onToast: (msg: string) => void;
  /** The voice starts: the recitation must be quiet */
  onSpeak: () => void;
  onClose: () => void;
}

/** What was asked for, and what came: undefined = failed, null = no text for this ayah */
interface Answer {
  key: string;
  text: TafsirText | null | undefined;
}

const ARABIC = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;

/** The voice is explained once */
function firstVoice(): boolean {
  try {
    if (localStorage.getItem('noor_voice_told_v1')) return false;
    localStorage.setItem('noor_voice_told_v1', '1');
    return true;
  } catch {
    return false;
  }
}

/** The explanation of an ayah, on top of the surah, so the place in the surah is kept */
export function TafsirSheet({ surah, ayahs, ayah, settings, onAyah, onUpdateSettings, onToast, onSpeak, onClose }: TafsirSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [attempt, setAttempt] = useState(0);

  const lang = settings.translationLang;
  const choices = tafsirsIn(lang);
  const own = isBangla() ? 'bn' : 'en';
  const book = choices.find(x => x.id === settings.tafsir) ?? choices.find(x => x.lang === own) ?? choices[0];
  const sameKind = choices.filter(x => x.kind === book.kind);
  const showKind = (kind: Tafsir['kind']) => {
    const options = choices.filter(x => x.kind === kind);
    const next = options.find(x => x.id === settings.tafsirFull) ?? options.find(x => x.lang === book.lang) ?? options[0];
    onUpdateSettings({ tafsir: next.id });
  };
  const [showAyah, setShowAyah] = useState(false);
  const verse = ayahs[ayah - 1];
  const key = `${book.id}/${surah.number}/${ayah}/${attempt}`;

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  useLayoutEffect(() => {
    body.current?.scrollTo(0, 0);
  }, [ayah, book.id]);

  useEffect(() => {
    let active = true;
    loadTafsir(book.id, surah.number, ayah).then(
      text => {
        if (!active) return;
        setAnswer({ key, text });
        // The next one is probably read next
        const next = (text?.[1] ?? ayah) + 1;
        if (next <= ayahs.length) void loadTafsir(book.id, surah.number, next).catch(() => {});
      },
      () => active && setAnswer({ key, text: undefined })
    );
    return () => {
      active = false;
    };
  }, [key, book.id, surah.number, ayah, ayahs.length]);

  const current = answer?.key === key ? answer : null;
  const text = current?.text;
  const passage = !!text && text[1] > text[0];
  // A passage is read once: the arrows go to the ayah before it and after it
  const before = (text?.[0] ?? ayah) - 1;
  const after = (text?.[1] ?? ayah) + 1;
  const title = `${surahName(surah)} ${digits(`${surah.number}:${ayah}`)}`;

  const paragraphs = useMemo(() => (text ? paragraphsOf(text[2]) : []), [text]);
  const speech = useSpeech(key, paragraphs, book.lang, why =>
    onToast(why === 'failed'
      ? t('The voice stopped. Try again.')
      : book.lang === 'bn'
        ? t('This phone has no Bangla voice yet. Add it in the phone settings, under Text-to-speech.')
        : t('This phone has no English voice yet. Add it in the phone settings, under Text-to-speech.'))
  );
  const speaking = speech.state === 'speaking';

  // The page follows the voice, unless the reader has scrolled away from it
  const { at: spokenAt } = speech;
  useEffect(() => {
    if (!speaking) return;
    const box = body.current?.getBoundingClientRect();
    const all = body.current?.querySelectorAll('.tafsir-text > p');
    const p = all?.[spokenAt]?.getBoundingClientRect();
    const last = all?.[spokenAt - 1]?.getBoundingClientRect();
    if (!box || !p || (last && (last.bottom < box.top || last.top > box.bottom))) return;
    if (p.top < box.top || p.bottom > box.bottom) {
      const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      body.current?.scrollBy({ top: p.top - box.top - 14, behavior: calm ? 'auto' : 'smooth' });
    }
  }, [speaking, spokenAt]);

  const copy = async () => {
    if (!text) return;
    const range = passage ? `${text[0]}-${text[1]}` : text[0];
    try {
      await navigator.clipboard.writeText(`${text[2]}\n\n[${t(book.name)}, ${reference(`${surah.englishName} ${surah.number}:${range}`)}]`);
      onToast(t('Tafsir copied with its reference'));
    } catch {
      onToast(t('Could not copy'));
    }
  };

  return (
    <dialog
      ref={ref}
      className="modal-card tafsir"
      aria-labelledby="tafsir-title"
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="tafsir-frame">
        <header className="tafsir-head">
          <div className="row-between">
            <h2 id="tafsir-title" className="sub-title">{t('Explanation')}: {title}</h2>
            <button type="button" className="btn-icon" onClick={onClose} aria-label={t('Close')}>
              <X size={20} />
            </button>
          </div>
          <div className="segmented" role="group" aria-label={t('Short explanation or detailed')}>
            {(['short', 'full'] as const).map(kind => (
              <button type="button" key={kind} className={book.kind === kind ? 'active' : ''} aria-pressed={book.kind === kind} onClick={() => book.kind !== kind && showKind(kind)}>
                {kind === 'short' ? t('Short explanation') : t('Detailed')}
              </button>
            ))}
          </div>
        </header>

        <div className="tafsir-body" ref={body} tabIndex={0} role="region" aria-labelledby="tafsir-title">
          <div className="tafsir-line">
            <button type="button" className="tafsir-show" aria-expanded={showAyah} onClick={() => setShowAyah(on => !on)}>
              {showAyah ? t('Hide the ayah') : t('Show the ayah')} <ChevronDown size={16} aria-hidden="true" />
            </button>
            {sameKind.length > 1 && (
              <label>
                <select value={book.id} aria-label={t('Choose a tafsir')} onChange={e => onUpdateSettings({ tafsir: e.target.value, ...(book.kind === 'full' && { tafsirFull: e.target.value }) })}>
                  {sameKind.map(x => (
                    <option key={x.id} value={x.id}>{x.kind === 'short' ? t(x.name) : t(x.label)}{lang === 'both' ? ` (${x.lang === 'bn' ? 'বাংলা' : 'English'})` : ''}</option>
                  ))}
                </select>
                <ChevronDown size={16} aria-hidden="true" />
              </label>
            )}
          </div>
          {showAyah && (
            <div className="tafsir-verse">
              <p className="ayah-arabic" lang="ar" style={{ fontSize: Math.max(20, settings.arabicFontSize - 3) }}>{verse.arabic}</p>
              {lang !== 'bn' && verse.english && <p className="ayah-translation" lang="en">{verse.english}</p>}
              {lang !== 'en' && verse.bangla && <p className="ayah-translation" lang="bn">{verse.bangla}</p>}
            </div>
          )}

          {!current ? (
            <Skeleton rows={4} height={64} />
          ) : text === undefined ? (
            <Empty action={<button type="button" className="btn btn-soft" onClick={() => setAttempt(n => n + 1)}><RotateCw size={16} /> {t('Try again')}</button>}>
              {t('The tafsir could not be opened. Check your internet and try again.')}
            </Empty>
          ) : text === null ? (
            <Empty action={<button type="button" className="btn btn-soft" onClick={() => showKind('full')}>{t('Read the detailed one')}</button>}>
              {t('There is no short explanation for this ayah in our source.')}
            </Empty>
          ) : (
            <>
              {passage && <p className="tafsir-range">{t('Explains ayahs {from} to {to} together', { from: digits(text[0]), to: digits(text[1]) })}</p>}
              <div className="tafsir-text" lang={book.lang}>
                {paragraphs.map((p, i) =>
                  (p.match(ARABIC)?.length ?? 0) > p.length * 0.45
                    ? <p key={i} className="tafsir-arabic" lang="ar" dir="rtl">{p}</p>
                    : <p key={i} dir="ltr" className={speaking && i === spokenAt ? 'is-spoken' : undefined}>{p}</p>
                )}
              </div>
              <div className="tafsir-end">
                <div className="tafsir-source">
                  <p>{t(book.name)}</p>
                  <p>{t(book.by)}</p>
                  {book.note && <p>{t(book.note)}</p>}
                </div>
                <div className="tafsir-tools">
                  <button type="button" className="btn btn-outline" onClick={() => void copy()}>
                    <Copy size={16} /> {t('Copy')}
                  </button>
                  <SaveButton name={tafsirFile(book.id, surah.number)} files={[tafsirFile(book.id, surah.number)]} label={t('Save this surah offline')} />
                </div>
              </div>
            </>
          )}
        </div>

        <footer className="tafsir-foot">
          <button type="button" className="tafsir-step" disabled={before < 1} onClick={() => onAyah(before)}>
            <ChevronLeft size={18} /> {t('Previous')}
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={!text}
            onClick={() => {
              if (speech.state !== 'off') return speech.stop();
              onSpeak();
              if (firstVoice()) onToast(t('Read by the voice of your phone. Arabic is left out.'));
              void speech.start();
            }}
          >
            {speech.state === 'off' ? <Volume2 size={17} /> : speaking ? <Pause size={17} /> : <Loader2 size={17} className="spin" />}
            {speech.state === 'off' ? t('Listen') : t('Pause')}
          </button>
          <button type="button" className="tafsir-step" disabled={after > ayahs.length} onClick={() => onAyah(after)}>
            {t('Next')} <ChevronRight size={18} />
          </button>
        </footer>
      </div>
    </dialog>
  );
}
