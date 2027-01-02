import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Copy, RotateCw, X } from 'lucide-react';
import { digits, isBangla, reference, surahName, t } from '../lib/i18n';
import { getAyahAudioUrl } from '../lib/quranApi';
import { loadTafsir, paragraphsOf, tafsirFile, tafsirsIn, type Tafsir, type TafsirText } from '../lib/tafsirApi';
import type { AppSettings, AyahDetail, SurahSummary } from '../types';
import { useAwake } from '../lib/useAwake';
import { PACES, useReadingPace, type Pace } from '../lib/useReadingPace';
import { playVoice, prepare, stopVoice } from '../lib/voice';
import { AutoFoot } from './AutoFoot';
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
  /** An ayah is recited here: the recitation of the surah must be quiet */
  onSpeak: () => void;
  onClose: () => void;
}

/** What was asked for, and what came: undefined = failed, null = no text for this ayah */
interface Answer {
  key: string;
  text: TafsirText | null | undefined;
}

const ARABIC = /[\u0600-\u06FF\uFB50-\uFDFF\uFE70-\uFEFF]/g;

const PACE_KEY = 'noor_pace_v1';
function savedPace(): Pace {
  try {
    const kept = localStorage.getItem(PACE_KEY);
    return kept && kept in PACES ? kept as Pace : 'normal';
  } catch {
    return 'normal';
  }
}

/** Before the next ayah begins */
const BREATH_MS = 1200;

/**
 * The explanation of an ayah, on top of the surah, so the place in the surah is kept. It goes on by itself: the ayah is recited,
 * then its explanation moves past at the pace of reading, and then comes the next ayah.
 */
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
  const [showAyah, setShowAyah] = useState(true);
  const [isOn, setOn] = useState(true);
  const [pace, setPace] = useState(savedPace);
  const [progress, setProgress] = useState(0);
  /** The text whose ayahs have been recited, so that it is read now */
  const [readNow, setReadNow] = useState('');
  /** The text that was read to its end */
  const [finished, setFinished] = useState('');
  /** The ayah that is recited, for an explanation of several */
  const [recited, setRecited] = useState(ayah);
  const words = useRef<HTMLDivElement>(null);
  const key = `${book.id}/${surah.number}/${ayah}/${attempt}`;

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      stopVoice();
      dialog?.close();
    };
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
  const last = text?.[1] ?? ayah;
  const place = `${surah.number}/${ayah}`;
  // Another book for the same ayah is read at once: the ayah was just heard
  const isReading = readNow === place;
  const verse = ayahs[(isReading || recited < ayah || recited > last ? ayah : recited) - 1];

  const goTo = (next: number) => {
    setProgress(0);
    setRecited(next);
    setReadNow('');
    setFinished('');
    onAyah(next);
  };
  const goOn = () => {
    if (after <= ayahs.length) return goTo(after);
    setOn(false);
    onToast(t('That was the last ayah of this surah.'));
  };
  const calls = useRef({ onSpeak, onToast, goOn });
  useEffect(() => {
    calls.current = { onSpeak, onToast, goOn };
  });
  useAwake(isOn);

  // First the ayahs are recited, when it is known how many are explained together
  const isKnown = current !== null;
  useEffect(() => {
    if (!isOn || !isKnown || isReading) return;
    let active = true;
    void (async () => {
      calls.current.onSpeak();
      for (let n = ayah; n <= last; n++) {
        setRecited(n);
        if (n < last) prepare(getAyahAudioUrl(surah.number, n + 1, settings.reciter));
        const how = await playVoice(getAyahAudioUrl(surah.number, n, settings.reciter), {
          onTime: (ms, length) => active && length > 0 && setProgress((n - ayah + ms / length) / (last - ayah + 1))
        });
        if (!active) return;
        if (how === 'failed') {
          calls.current.onToast(t('The recitation could not be loaded. Check your internet connection.'));
          break;
        }
        if (how === 'stopped') return setOn(false);
      }
      setProgress(0);
      setReadNow(place);
    })();
    return () => {
      active = false;
      stopVoice();
    };
  }, [isOn, isKnown, isReading, ayah, last, surah.number, settings.reciter, place]);

  // Then the explanation is read
  const hasText = paragraphs.length > 0;
  const fromStart = useReadingPace({ body, text: words, isOn: isOn && isReading && hasText, lang: book.lang, pace, onProgress: setProgress, onEnd: () => {
    setProgress(1);
    setFinished(key);
  } });
  useEffect(() => fromStart(), [fromStart, key]);
  // After the text, or where there is none
  const isOver = isOn && isReading && isKnown && text !== undefined && (finished === key || !hasText);
  useEffect(() => {
    if (!isOver) return;
    const timer = window.setTimeout(() => calls.current.goOn(), BREATH_MS);
    return () => window.clearTimeout(timer);
  }, [isOver]);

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
            <label>
              <select value={pace} aria-label={t('Pace of the text')} onChange={e => {
                const next = e.target.value as Pace;
                setPace(next);
                try { localStorage.setItem(PACE_KEY, next); } catch { /* for this time only */ }
              }}>
                <option value="slow">{t('Slow reading')}</option>
                <option value="normal">{t('Calm reading')}</option>
                <option value="fast">{t('Quick reading')}</option>
              </select>
              <ChevronDown size={16} aria-hidden="true" />
            </label>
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
              <div className="tafsir-text" lang={book.lang} ref={words}>
                {paragraphs.map((p, i) =>
                  (p.match(ARABIC)?.length ?? 0) > p.length * 0.45
                    ? <p key={i} className="tafsir-arabic" lang="ar" dir="rtl">{p}</p>
                    : <p key={i} dir="ltr">{p}</p>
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

        <AutoFoot
          isOn={isOn}
          progress={progress}
          status={`${t('Ayah {ayah} of {count}', { ayah: verse.numberInSurah, count: ayahs.length })}${!isOn || !isKnown ? '' : ` • ${isReading ? t('Reading') : t('Recitation')}`}`}
          disabled={!isKnown}
          onToggle={() => {
            // At the end of the surah it begins again with this ayah
            if (!isOn && finished === key) {
              fromStart();
              setFinished('');
              setReadNow('');
            }
            setOn(on => !on);
          }}
          onBefore={before >= 1 ? () => goTo(before) : undefined}
          onAfter={after <= ayahs.length ? () => goTo(after) : undefined}
        />
      </div>
    </dialog>
  );
}
