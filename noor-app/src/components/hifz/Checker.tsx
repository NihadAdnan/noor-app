import { useCallback, useEffect, useRef, useState } from 'react';
import { AudioLines, Download, RotateCw } from 'lucide-react';
import { digits, isBangla, t } from '../../lib/i18n';
import { canCheck, checkRecitation, getChecker, useChecker, type Check } from '../../lib/reciteCheck';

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

/** What the checker found, or how to turn it on */
export function CheckResult({ recitation: { file, state, retry } }: { recitation: ReturnType<typeof useRecitation> }) {
  const checker = useChecker();
  if (!file || !canCheck()) return null;

  if (checker.state !== 'ready') {
    const isLoading = checker.state === 'loading';
    return (
      <section className="hz-check" aria-labelledby="hz-check">
        <h3 id="hz-check">{t('Let Noor check your recitation')}</h3>
        <p>{t('Noor listens on this phone and shows the words you missed. Your recording is never sent. The checker is downloaded once.')}</p>
        {checker.state === 'failed' && <p role="alert">{t('The download did not work. Check your internet and try again.')}</p>}
        <button type="button" className="btn btn-primary" disabled={isLoading} onClick={() => void getChecker()}>
          <Download size={18} aria-hidden="true" /> {isLoading ? t('Downloading {n}%', { n: Math.floor(checker.part * 100) }) : t('Download the checker (25 MB)')}
        </button>
      </section>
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

  const { result, marks } = state.check;
  if (result !== 'checked') {
    return (
      <section className="hz-check" role="status">
        <h3>{result === 'quiet' ? t('Noor could not hear you') : t('This did not sound like this ayah')}</h3>
        <p>{result === 'quiet' ? t('Hold the phone closer and recite aloud, in a quiet place.') : t('Listen to the reciter once more, then record again.')}</p>
      </section>
    );
  }
  const heard = marks.filter(m => m === 'heard').length;
  const missed = marks.filter(m => m === 'missed').length;
  const unsure = marks.length - heard - missed;
  return (
    <section className="hz-check" role="status">
      <h3>{missed + unsure === 0 ? t('Every word was heard, alhamdulillah') : t('{heard} of {total} words heard clearly', { heard, total: marks.length })}</h3>
      <span className="hz-check-bar" aria-hidden="true">{marks.map((m, i) => <i key={i} className={`is-${m}`} />)}</span>
      {missed > 0 && <p><b className="is-missed">{digits(missed)}</b>{isBangla() ? '' : ' '}{t('not heard, or said differently: shown in red.')}</p>}
      {unsure > 0 && <p><b className="is-unsure">{digits(unsure)}</b>{isBangla() ? '' : ' '}{t('not clear: underlined. Say it again slowly.')}</p>}
      <p className="hz-check-note">{t('Noor checks the words, not the vowels or tajweed, and it can be wrong. Tap a word to change its mark. Let a teacher hear you too.')}</p>
    </section>
  );
}
