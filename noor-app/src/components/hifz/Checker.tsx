import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioLines, Mic, RotateCw, Volume2 } from 'lucide-react';
import { digits, isBangla, t, type TKey } from '../../lib/i18n';
import type { Slip, Vowel } from '../../lib/reciteAlign';
import { canCheck, checkRecitation, clip, useChecker, type Check } from '../../lib/reciteCheck';
import { playVoice } from '../../lib/voice';
import { CheckerDialog } from './CheckerDialog';

type State = { at: 'none' } | { at: 'busy' } | { at: 'failed' } | { at: 'done'; check: Check };

/** Checks one recording against the words that should be in it. onChecked gets the result once, to mark the words. */
export function useRecitation(words: string[], onChecked: (check: Check) => void) {
  const checker = useChecker();
  const [file, setFile] = useState<Blob | null>(null);
  const [state, setState] = useState<State>({ at: 'none' });
  const run = useRef(0);
  const now = useRef({ words, onChecked });
  useEffect(() => {
    now.current = { words, onChecked };
  });

  const check = useCallback(async (blob: Blob) => {
    const mine = ++run.current;
    setState({ at: 'busy' });
    try {
      const result = await checkRecitation(blob, now.current.words);
      if (mine !== run.current) return;
      setState({ at: 'done', check: result });
      now.current.onChecked(result);
    } catch {
      if (mine === run.current) setState({ at: 'failed' });
    }
  }, []);

  // As soon as there is a recording and the checker is on the phone
  const isReady = checker.state === 'ready';
  useEffect(() => {
    if (file && isReady) void Promise.resolve().then(() => check(file));
  }, [file, isReady, check]);
  useEffect(() => () => void run.current++, []);

  const clear = useCallback(() => {
    run.current++;
    setFile(null);
    setState({ at: 'none' });
  }, []);
  return { file, state, setFile, clear, retry: () => file && void check(file) };
}

const VOWEL_NAMES: Record<Vowel, TKey> = { a: 'fatha', u: 'damma', i: 'kasra' };
/** Arabic inside a sentence of another direction */
const apart = (letter: string) => `\u2068${letter}\u2069`;
const describeSlip = (slip: Slip) =>
  slip.kind === 'vowel'
    ? t('On {letter} there is a {right}, but a {heard} was heard.', { letter: apart(slip.letter), right: t(VOWEL_NAMES[slip.vowel]), heard: t(VOWEL_NAMES[slip.heard]) })
    : t('The letter {letter} sounded like another one.', { letter: apart(slip.letter) });

const FIRST = 5;

interface CheckResultProps {
  recitation: ReturnType<typeof useRecitation>;
  words: string[];
  /** Plays one word by the reciter */
  onHear: (index: number) => void;
  onQuiet: () => void;
}

/** What the checker found: a summary, and every word to look at again with both voices */
export function CheckResult({ recitation: { file, state, retry }, words, onHear, onQuiet }: CheckResultProps) {
  const checker = useChecker();
  const isDone = state.at === 'done';
  const box = useRef<HTMLElement>(null);
  useEffect(() => {
    if (isDone) box.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [isDone]);
  // The first recording is the right moment to ask for the download
  const [isAsking, setAsking] = useState(false);
  const wasAsked = useRef(false);
  useEffect(() => {
    if (!file || !canCheck() || checker.state !== 'none' || wasAsked.current) return;
    wasAsked.current = true;
    void Promise.resolve().then(() => setAsking(true));
  }, [file, checker.state]);
  const [showAll, setShowAll] = useState(false);
  if (!file || !canCheck()) return null;

  const dialog = isAsking && <CheckerDialog onClose={() => setAsking(false)} />;
  if (checker.state !== 'ready') {
    return (
      <>
        <button type="button" className="btn btn-soft hz-check-start" onClick={() => setAsking(true)}>
          <AudioLines size={18} aria-hidden="true" /> {checker.state === 'loading' ? t('The checker is downloading: {n}%', { n: Math.floor(checker.part * 100) }) : t('Check this recording')}
        </button>
        {dialog}
      </>
    );
  }
  if (state.at === 'failed') {
    return (
      <section className="hz-check" role="alert">
        <p>{t('The recording could not be checked.')}</p>
        <button type="button" className="btn btn-soft" onClick={retry}><RotateCw size={17} aria-hidden="true" /> {t('Try again')}</button>
      </section>
    );
  }
  if (state.at !== 'done') {
    return <section className="hz-check is-busy" role="status"><AudioLines size={22} aria-hidden="true" /> {t('Listening to your recitation…')}</section>;
  }

  const { result, marks, slips, spans, sound, hasVowels, isSimple } = state.check;
  if (result !== 'checked') {
    return (
      <section className="hz-check" role="status" ref={box}>
        <h3>{result === 'quiet' ? t('Noor could not hear you') : t('This did not sound like this ayah')}</h3>
        <p>{result === 'quiet' ? t('Hold the phone closer and recite aloud, in a quiet place.') : t('Listen to the reciter once more, then record again.')}</p>
      </section>
    );
  }
  const heard = marks.filter(m => m === 'heard').length;
  const missed = marks.filter(m => m === 'missed').length;
  const unsure = marks.length - heard - missed;
  const list = marks.flatMap((mark, i) => (mark === 'heard' ? [] : [i]));
  const hearMe = async (span: [number, number]) => {
    onQuiet();
    const url = URL.createObjectURL(clip(sound, span));
    await playVoice(url);
    URL.revokeObjectURL(url);
  };
  return (
    <section className="hz-check" aria-label={t('What Noor heard')} ref={box}>
      <div role="status">
        <h3>{list.length === 0 ? t('Every word was heard, alhamdulillah') : t('{heard} of {total} words heard clearly', { heard, total: marks.length })}</h3>
        <span className="hz-check-bar" aria-hidden="true">{marks.map((m, i) => <i key={i} className={`is-${m}`} />)}</span>
        {list.length > 0 && (
          <p>
            {missed > 0 && <><b className="is-missed">{digits(missed)}</b>{isBangla() ? '' : ' '}{t('missed')}</>}
            {missed > 0 && unsure > 0 && ' • '}
            {unsure > 0 && <><b className="is-unsure">{digits(unsure)}</b>{isBangla() ? '' : ' '}{t('to say again')}</>}
          </p>
        )}
      </div>
      {list.length > 0 && (
        <ul className="hz-slips">
          {(showAll ? list : list.slice(0, FIRST)).map(i => {
            const span = spans[i];
            return (
              <li key={i} className={`is-${marks[i]}`}>
                <strong lang="ar" dir="rtl">{words[i]}</strong>
                <p>{slips[i].length > 0 ? slips[i].map(describeSlip).join(' ') : marks[i] === 'missed' ? t('Not heard, or another word was said.') : t('Not clear. Say it again slowly.')}</p>
                <span>
                  {span && <button type="button" className="btn btn-outline" onClick={() => void hearMe(span)} aria-label={t('Your voice at this word')}><Mic size={16} aria-hidden="true" /> {t('You')}</button>}
                  <button type="button" className="btn btn-soft" onClick={() => onHear(i)} aria-label={t('The reciter at this word')}><Volume2 size={16} aria-hidden="true" /> {t('Reciter')}</button>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {list.length > FIRST && !showAll && <button type="button" className="btn btn-outline" onClick={() => setShowAll(true)}>{t('Show all {n}', { n: list.length })}</button>}
      <p className="hz-check-note">
        {isSimple
          ? t('This phone has little memory, so Noor used the simple check.')
          : hasVowels
            ? t('Words, letters and vowels were checked.')
            : t('Words and letters were checked. The vowels could not be followed in this recording: recite slowly, close to the phone.')}{' '}
        {t('Noor can be wrong, and it does not judge tajweed. Tap a word to change its mark, and let a teacher hear you.')}
      </p>
    </section>
  );
}
