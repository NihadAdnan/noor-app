import { flushSync } from 'react-dom';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, Copy, X } from 'lucide-react';
import { allSigns, signsIn, type Script } from '../data/soundSigns';
import { HIFZ_RECITER, RATE, rateNow, setSpeed, useHifz, wordAudioUrl, wordMeanings, type Speed } from '../lib/hifz';
import { digits, isBangla, reference, surahName, t, tr } from '../lib/i18n';
import { getAyahAudioUrl } from '../lib/quranApi';
import { LETTERS, spell, spellAlone, spellAyah } from '../lib/transliterate';
import { playVoice, prepare, setVoiceRate, stopVoice } from '../lib/voice';
import type { SurahSummary } from '../types';
import { useAwake } from '../lib/useAwake';
import { AutoFoot } from './AutoFoot';
import { useAyahs, wordAt } from './hifz/ayahs';
import { WordSheet } from './hifz/WordSheet';
import { Empty, Skeleton } from './ui';

interface SoundSheetProps {
  surah: SurahSummary;
  ayah: number;
  /** How many ayahs the surah has */
  count: number;
  arabicSize: number;
  onAyah: (ayah: number) => void;
  onToast: (msg: string) => void;
  /** The voice starts: the recitation must be quiet */
  onSpeak: () => void;
  onClose: () => void;
}

const LETTERS_KEY = 'noor_letters_v1';
const appScript = (): Script => (isBangla() ? 'bn' : 'en');

/** The letters of the app's language, unless others were chosen here since */
function savedScript(): Script {
  try {
    const [app, chosen] = (localStorage.getItem(LETTERS_KEY) ?? '').split(':');
    if (app === appScript() && (chosen === 'bn' || chosen === 'en')) return chosen;
  } catch {
    // Without storage it is the language of the app
  }
  return appScript();
}

/** A letter of Arabic in a sentence has the Arabic font and stays beside the word before it */
const withArabic = (text: string) =>
  text.replace(/ (?=[\u0621-\u064A])/g, '\u00A0').split(/([\u0621-\u064A])/).map((part, i) => (i % 2 ? <bdi key={i} lang="ar">{part}</bdi> : part));

/** Between two ayahs */
const BREATH_MS = 700;

/**
 * An ayah in Bangla or English letters, under the Arabic. It begins by itself: the words light up while they are recited, and
 * then comes the next ayah. A word that is tapped is heard alone; the recitation waits meanwhile.
 */
export function SoundSheet({ surah, ayah, count, arabicSize, onAyah, onToast, onSpeak, onClose }: SoundSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const ayahs = useAyahs(surah.number);
  const verse = ayahs?.[ayah - 1];
  const spelled = useMemo(() => (verse ? spell(verse.arabic) : []), [verse]);
  const [script, setScript] = useState(savedScript);
  const { speed } = useHifz();
  const [playing, setPlaying] = useState(true);
  const [progress, setProgress] = useState(0);
  /** The word that is heard now */
  const [lit, setLit] = useState(-1);
  /** The word that was tapped */
  const [chosen, setChosen] = useState<number | null>(null);
  const [learning, setLearning] = useState(false);
  const [meanings, setMeanings] = useState<{ key: string; list: string[] } | null>(null);
  const key = `${surah.number}:${ayah}`;
  const url = getAyahAudioUrl(surah.number, ayah, HIFZ_RECITER);
  const title = `${surahName(surah)} ${digits(key)}`;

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
  }, [ayah]);
  useEffect(() => prepare(url), [url]);

  const isChosen = chosen !== null;
  useEffect(() => {
    if (!isChosen) return;
    let active = true;
    wordMeanings(surah.number, ayah, isBangla() ? 'bn' : 'en').then(list => active && setMeanings({ key, list }), () => {});
    return () => {
      active = false;
    };
  }, [isChosen, surah.number, ayah, key]);

  const quiet = () => {
    stopVoice();
    setPlaying(false);
    setLit(-1);
  };
  useAwake(playing);
  const fail = () => onToast(t('The recitation could not be loaded. Check your internet connection.'));
  const goTo = (next: number) => {
    setChosen(null);
    setProgress(0);
    onAyah(next);
  };

  // One ayah after the other, for as long as it is on
  const calls = useRef({ onSpeak, fail, goTo, onToast });
  useEffect(() => {
    calls.current = { onSpeak, fail, goTo, onToast };
  });
  useEffect(() => {
    if (!playing || !verse) return;
    let active = true;
    let timer = 0;
    const { times } = verse;
    calls.current.onSpeak();
    void playVoice(url, {
      rate: rateNow(),
      onTime: (ms, length) => {
        if (!active) return;
        setLit(times.length ? wordAt(times, ms) : -1);
        if (length > 0) setProgress(ms / length);
      }
    }).then(how => {
      if (!active || how === 'stopped') return;
      setLit(-1);
      if (how === 'failed') {
        setPlaying(false);
        calls.current.fail();
      } else if (ayah < count) {
        prepare(getAyahAudioUrl(surah.number, ayah + 1, HIFZ_RECITER));
        timer = window.setTimeout(() => calls.current.goTo(ayah + 1), BREATH_MS);
      } else {
        setPlaying(false);
        setProgress(1);
        calls.current.onToast(t('That was the last ayah of this surah.'));
      }
    });
    return () => {
      active = false;
      window.clearTimeout(timer);
      setLit(-1);
      stopVoice();
    };
  }, [playing, verse, url, ayah, count, surah.number]);

  const hearWord = async (at: number) => {
    onSpeak();
    // Flushed first, so that the recitation is over before the word begins
    flushSync(() => setPlaying(false));
    setChosen(at);
    setLit(at);
    const how = await playVoice(wordAudioUrl(surah.number, ayah, at + 1), { rate: rateNow() });
    if (how === 'stopped') return;
    setLit(-1);
    if (how === 'failed') fail();
  };

  // The page follows the voice
  useEffect(() => {
    if (!playing || lit < 0) return;
    const box = body.current?.getBoundingClientRect();
    const word = body.current?.querySelector(`.snd-part:not(:first-child) [data-word="${lit}"]`)?.getBoundingClientRect();
    if (!box || !word || (word.top >= box.top && word.bottom <= box.bottom)) return;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    body.current?.scrollBy({ top: word.top - box.top - 40, behavior: calm ? 'auto' : 'smooth' });
  }, [playing, lit]);

  const chooseScript = (next: Script) => {
    setScript(next);
    try {
      localStorage.setItem(LETTERS_KEY, `${appScript()}:${next}`);
    } catch {
      // It is then chosen for this time only
    }
  };
  const chooseSpeed = (next: Speed) => {
    setSpeed(next);
    setVoiceRate(RATE[next]);
  };

  const copy = async () => {
    if (!verse) return;
    const text = [verse.arabic, spellAyah(spelled, script), `[${reference(`${surah.englishName} ${key}`)}]`];
    try {
      await navigator.clipboard.writeText(text.join('\n\n'));
      onToast(t('Ayah copied with its reference'));
    } catch {
      onToast(t('Could not copy'));
    }
  };

  const word = (at: number, text: string) => (
    <button type="button" data-word={at} className={lit === at || chosen === at ? 'is-now' : undefined} onClick={() => void hearWord(at)}>
      {text}
    </button>
  );
  const lang = script === 'bn' ? 'bn' : 'ar-Latn';
  const alone = verse && chosen !== null ? spellAlone(verse.words, chosen) : null;

  return (
    <dialog
      ref={ref}
      className="modal-card tafsir"
      aria-labelledby="sound-title"
      onCancel={e => {
        // The word that is open over this sheet closes by itself
        if (e.target !== e.currentTarget) return;
        e.preventDefault();
        onClose();
      }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="tafsir-frame">
        <header className="tafsir-head">
          <div className="row-between">
            <h2 id="sound-title" className="sub-title">{t('Transliteration')}: {title}</h2>
            <button type="button" className="btn-icon" onClick={onClose} aria-label={t('Close')}><X size={20} /></button>
          </div>
          <div className="segmented" role="group" aria-label={t('Letters of the transliteration')}>
            {(['bn', 'en'] as const).map(id => (
              <button type="button" key={id} lang={id} className={script === id ? 'active' : ''} aria-pressed={script === id} onClick={() => chooseScript(id)}>
                {id === 'bn' ? 'বাংলা' : 'English'}
              </button>
            ))}
          </div>
        </header>

        <div className="tafsir-body" ref={body} tabIndex={0} role="region" aria-labelledby="sound-title">
          {!ayahs ? (
            <Skeleton rows={3} height={90} />
          ) : !verse ? (
            <Empty>{t('This surah could not be opened.')}</Empty>
          ) : (
            <>
              <div className="tafsir-line">
                <p className="snd-hint">{t('Tap a word to hear it and to see its signs.')}</p>
                <label>
                  <select value={speed} aria-label={t('Speed of the recitation')} onChange={e => chooseSpeed(e.target.value as Speed)}>
                    <option value="slow">{t('Slow')}</option>
                    <option value="normal">{t('Normal speed')}</option>
                  </select>
                  <ChevronDown size={16} aria-hidden="true" />
                </label>
              </div>
              <section className="snd-part">
                <p className="snd-words" lang="ar" dir="rtl" style={{ fontSize: arabicSize }}>
                  {verse.words.map((text, i) => <span key={i}>{word(i, text)} </span>)}
                </p>
              </section>
              <section className="snd-part">
                <p className="snd-words" lang={lang} dir="ltr">
                  {spelled.map((x, i) => (
                    <span key={i}>{i > 0 && !x.joined && ' '}{word(i, x[script])}{x.stops && ','}</span>
                  ))}
                </p>
              </section>

              <details className="snd-key">
                <summary>{t('Guide to the signs and letters')} <ChevronDown size={18} aria-hidden="true" /></summary>
                <div className="snd-signs">
                  <p>{t('Arabic has sounds that Bangla and English letters do not have. A sign shows the right one, because another sound can be another word: {summer} means summer, but {sword} means sword.', script === 'bn' ? { summer: 'স\u09BCাইফ', sword: 'সাইফ' } : { summer: 'ṣayf', sword: 'sayf' })}</p>
                  <ul>
                    {allSigns(script).map(s => (
                      <li key={s.sign}>
                        <strong lang={lang}>{s.sign}</strong>
                        <span className="snd-ar" lang="ar">{s.ar}</span>
                        <span>{withArabic(t(s.why))}</span>
                      </li>
                    ))}
                  </ul>
                </div>
                <h3>{t('All the letters')}</h3>
                <div className="snd-letters">
                  {LETTERS.map(l => (
                    <div key={l.ar}><span lang="ar">{l.ar}</span><span lang={lang}>{l[script]}</span></div>
                  ))}
                </div>
                <ul>
                  <li>{t('It is written as the ayah sounds in one breath, with a stop at its end.')}</li>
                  {script === 'bn' && <li>{t('In Bangla letters, a consonant without a vowel sign has no vowel at all.')}</li>}
                  <li>{t('This is a help for beginners. No other letters can carry every sound of the Quran: read the Arabic, listen, and learn from a teacher.')}</li>
                </ul>
              </details>
              <div className="tafsir-end">
                <div className="tafsir-source">
                  <p>{t('Made from the marks of the Tanzil text, in the reading of Hafs. Every ayah was compared with two independent works.')}</p>
                  <p>{t('Reciter: {name}', { name: tr('Mishary Rashid Alafasy') })}</p>
                </div>
                <div className="tafsir-tools">
                  <button type="button" className="btn btn-outline" onClick={() => void copy()}><Copy size={16} /> {t('Copy')}</button>
                </div>
              </div>
            </>
          )}
        </div>

        {verse && alone && chosen !== null && (
          <div className="snd-one">
            <div role="status">
              <p><span lang="ar" dir="rtl">{verse.words[chosen]}</span> • <span lang={lang}>{alone[script]}</span></p>
              <p>{(meanings?.key === key && meanings.list.length === verse.words.length && meanings.list[chosen]) || t('This word by itself')}</p>
              {signsIn([spelled[chosen]], script).map(s => (
                <p key={s.sign} className="snd-why"><strong lang={lang}>{s.sign}</strong> {withArabic(t(s.why))}</p>
              ))}
            </div>
            <button type="button" className="btn btn-soft" onClick={() => { quiet(); setLearning(true); }}>{t('Letters')}</button>
          </div>
        )}

        <AutoFoot
          isOn={playing}
          progress={progress}
          status={t('Ayah {ayah} of {count}', { ayah, count })}
          disabled={!verse}
          onToggle={() => {
            setChosen(null);
            if (playing) quiet();
            else setPlaying(true);
          }}
          onBefore={ayah > 1 ? () => goTo(ayah - 1) : undefined}
          onAfter={ayah < count ? () => goTo(ayah + 1) : undefined}
        />
      </div>

      {learning && verse && chosen !== null && (
        <WordSheet surah={surah.number} ayah={ayah} words={verse.words} at={chosen} onFail={fail} onClose={() => setLearning(false)} />
      )}
    </dialog>
  );
}
