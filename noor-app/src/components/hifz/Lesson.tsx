import { useEffect, useRef, useState } from 'react';
import { Check, EyeOff, Mic, Play, RotateCcw, Speech, Square, Volume2 } from 'lucide-react';
import { feedback } from '../../lib/feedback';
import { HIFZ_RECITER, isKnown, knownIn, markLearned, nextAyahs, rateNow, todaysWork, useHifz } from '../../lib/hifz';
import { digits, isBangla, surahName, t } from '../../lib/i18n';
import { getAyahAudioUrl, surahMeta } from '../../lib/quranApi';
import { phrases } from '../../lib/quranWords';
import { playVoice, prepare, stopVoice } from '../../lib/voice';
import { Empty, Skeleton } from '../ui';
import { useAyahs, verseSize, wordAt, type HifzAyah } from './ayahs';
import { Focus, SpeedChoice, Verse } from './parts';
import { CheckResult, useRecitation } from './Checker';
import { Recorder } from './Recorder';
import { WordSheet } from './WordSheet';

interface LessonProps {
  surah: number;
  ayah: number;
  onClose: () => void;
  onNext: (surah: number, ayah: number) => void;
  onToast: (text: string) => void;
}

const TIMES = [3, 5, 10];
/** Which words are hidden: a few, half, then all */
const isHidden = (i: number, count: number, level: number) =>
  level === 0 ? false : level === 1 ? (count > 2 ? i % 3 === 1 : i === count - 1) : level === 2 ? i % 2 === 1 || (count > 3 && i === 0) : true;

/** One new ayah in four steps: listen, repeat, hide, recite */
export function Lesson(props: LessonProps) {
  const { surah, ayah, onClose } = props;
  const ayahs = useAyahs(surah);
  if (ayahs?.[ayah - 1]) return <Steps {...props} ayahs={ayahs} />;
  return (
    <Focus title={surahName(surahMeta(surah)!)} sub={t('Ayah {ayah}', { ayah })} onClose={onClose} dock={null}>
      {ayahs ? <Empty>{t('This surah could not be opened.')}</Empty> : <Skeleton rows={3} />}
    </Focus>
  );
}

function Steps({ surah, ayah, ayahs, onClose, onNext, onToast }: LessonProps & { ayahs: HifzAyah[] }) {
  const hifz = useHifz();
  const meta = surahMeta(surah)!;
  const [step, setStep] = useState(0);
  const [times, setTimes] = useState(3);
  const [heard, setHeard] = useState(0);
  const [busy, setBusy] = useState(false);
  const [repeated, setRepeated] = useState(false);
  const [lit, setLit] = useState(-1);
  /** The words of this moment in “Repeat” */
  const [part, setPart] = useState<{ from: number; to: number; turn: number } | null>(null);
  const [level, setLevel] = useState(0);
  const [peek, setPeek] = useState(-1);
  const [checking, setChecking] = useState(false);
  const [missed, setMissed] = useState<string[]>([]);
  /** Words to practise again, after a slip */
  const [drill, setDrill] = useState<{ ayah: number; words: number[] } | null>(null);
  const [voice, setVoice] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  /** Recorded in “Hide”: only the new ayah, without the ones before it */
  const [alone, setAlone] = useState(false);
  const [unsure, setUnsure] = useState<string[]>([]);
  const [open, setOpen] = useState<number | null>(null);
  const [learned, setLearned] = useState(false);
  const run = useRef(0);

  const shown = ayahs[(step === 2 && drill ? drill.ayah : ayah) - 1];
  const { words } = shown;
  // The new ayah is recited together with the ones before it
  let first = ayah;
  for (let n = words.length; first > 1 && ayah - first < 4 && isKnown(hifz.portions, surah, first - 1); first--) {
    n += ayahs[first - 2].words.length;
    if (n > 40) break;
  }
  if (alone) first = ayah;
  const group = ayahs.slice(first - 1, ayah);
  const recitation = useRecitation(group.flatMap(a => a.words), ({ result, marks }) => {
    if (result !== 'checked') return;
    const ids = group.flatMap(a => a.words.map((_, i) => `${a.numberInSurah}:${i}`));
    setMissed(ids.filter((_, i) => marks[i] === 'missed'));
    setUnsure(ids.filter((_, i) => marks[i] === 'unsure'));
  });
  const recorded = (url: string, file: Blob, isAlone: boolean) => {
    setVoice(url);
    setRecording(false);
    setAlone(isAlone);
    setMissed([]);
    setUnsure([]);
    setStep(3);
    setChecking(true);
    recitation.setFile(file);
  };

  const url = (n: number) => getAyahAudioUrl(surah, n, HIFZ_RECITER);
  const current = getAyahAudioUrl(surah, ayah, HIFZ_RECITER);
  useEffect(() => {
    prepare(current);
    return () => {
      run.current++;
      stopVoice();
    };
  }, [current]);
  useEffect(() => () => {
    if (voice) URL.revokeObjectURL(voice);
  }, [voice]);

  const stop = () => {
    run.current++;
    stopVoice();
    setBusy(false);
    setLit(-1);
    setPart(null);
  };
  const fail = () => {
    stop();
    onToast(t('The recitation could not be loaded. Check your internet connection.'));
  };
  /** Recites an ayah, or some of its words, and lights each word. offset: the words before it on the screen */
  const recite = async (item: HifzAyah, offset = 0, range?: [number, number]) => {
    const { times: marks } = item;
    const how = await playVoice(url(item.numberInSurah), {
      rate: rateNow(),
      from: marks.length ? Math.max(0, marks[range?.[0] ?? 0] - (range?.[0] ? 40 : 150)) : 0,
      to: range && marks.length && range[1] < item.words.length - 1 ? marks[range[1] + 1] + 20 : undefined,
      onTime: ms => {
        const i = marks.length ? wordAt(marks, ms) : -1;
        setLit(i < 0 ? -1 : offset + i);
      }
    });
    setLit(-1);
    if (how === 'failed') fail();
    return how === 'done';
  };
  const wait = (ms: number) => new Promise(done => setTimeout(done, ms));

  const go = (next: number) => {
    stop();
    setStep(next);
    setHeard(0);
    setRepeated(false);
    setLevel(0);
    setChecking(false);
    setRecording(false);
    setAlone(false);
    setMissed([]);
    setUnsure([]);
    recitation.clear();
    if (next !== 2) setDrill(null);
  };

  const listen = async () => {
    if (busy) return stop();
    const mine = ++run.current;
    setBusy(true);
    let n = heard >= times ? 0 : heard;
    setHeard(n);
    while (n < times) {
      if (!(await recite(ayahs[ayah - 1])) || mine !== run.current) return;
      setHeard(++n);
      await wait(500);
      if (mine !== run.current) return;
    }
    setBusy(false);
  };

  const repeat = async () => {
    if (busy) return stop();
    const mine = ++run.current;
    setBusy(true);
    setRepeated(false);
    const item = ayahs[ayah - 1];
    const marks = item.times;
    const whole: [number, number] = [0, words.length - 1];
    const parts = marks.length ? phrases(item.arabic) : [];
    if (parts.length !== 1) parts.push(whole);
    else parts.push(whole, whole);
    for (const [from, to] of parts) {
      setPart({ from, to, turn: 0 });
      if (!(await recite(item, 0, [from, to])) || mine !== run.current) return;
      // Time to say it in one's own pace: a little longer than the reciter took
      const length = marks.length ? marks[to + 1] - marks[from] : words.length * 1200;
      const turn = (length / rateNow()) * 1.3 + 900;
      setPart({ from, to, turn });
      await wait(turn);
      if (mine !== run.current) return;
    }
    setPart(null);
    setBusy(false);
    setRepeated(true);
  };

  const hearAll = async () => {
    const mine = ++run.current;
    let offset = 0;
    for (const item of group) {
      if (!(await recite(item, offset)) || mine !== run.current) return;
      offset += item.words.length;
    }
  };

  /** One word of what was recited, by the reciter */
  const hearOne = async (index: number) => {
    run.current++;
    let offset = 0;
    for (const item of group) {
      if (index < offset + item.words.length) return void (await recite(item, offset, [index - offset, index - offset]));
      offset += item.words.length;
    }
  };

  const finish = () => {
    stop();
    if (missed.length > 0) {
      const at = Math.min(...missed.map(m => Number(m.split(':')[0])));
      setStep(2);
      setChecking(false);
      setUnsure([]);
      recitation.clear();
      setDrill({ ayah: at, words: missed.filter(m => Number(m.split(':')[0]) === at).map(m => Number(m.split(':')[1])) });
      setMissed([]);
      return;
    }
    markLearned(surah, ayah);
    feedback('goal');
    setLearned(true);
  };

  const title = surahName(meta);
  const sub = t('Ayah {ayah} of {count}', { ayah, count: meta.numberOfAyahs });

  if (learned) {
    const wholeSurah = knownIn(hifz.portions, { surah, from: 1, to: meta.numberOfAyahs }) === meta.numberOfAyahs;
    const following = ayah < meta.numberOfAyahs && !isKnown(hifz.portions, surah, ayah + 1) ? { surah, ayah: ayah + 1 } : nextAyahs(hifz, 1).at(0);
    const isGoalMet = todaysWork(hifz).fresh.length === 0;
    const next = following && (
      <button type="button" key="next" className={`btn ${isGoalMet ? 'btn-outline' : 'btn-primary'}`} onClick={() => onNext(following.surah, following.ayah)}>
        {isGoalMet ? t('One more ayah') : t('Next ayah')}
      </button>
    );
    const enough = (
      <button type="button" key="enough" className={`btn ${isGoalMet || !next ? 'btn-primary' : 'btn-outline'}`} onClick={onClose}>
        {t('Enough for now')}
      </button>
    );
    return (
      <Focus title={title} sub={sub} onClose={onClose} dock={isGoalMet ? <>{enough}{next}</> : <>{next}{enough}</>}>
        <div className="hz-done" role="status">
          <span className="hz-done-mark"><Check size={44} strokeWidth={3} aria-hidden="true" /></span>
          <h2>{wholeSurah ? t('{surah} is memorized, alhamdulillah', { surah: title }) : t('Ayah {ayah} is learned', { ayah })}</h2>
          <p>{isGoalMet && hifz.plan ? t('That was today’s goal. Tomorrow Noor asks you these ayahs again, so that they stay.') : t('Tomorrow Noor asks you this again, so that it stays.')}</p>
        </div>
      </Focus>
    );
  }

  const names = [t('Listen'), t('Repeat'), t('Hide'), t('Recite')];
  const steps = (
    <nav className="hz-steps" aria-label={t('Steps')}>
      {names.map((name, i) => (
        <button type="button" key={name} className={i < step ? 'is-past' : i === step ? 'is-now' : ''} aria-current={i === step ? 'step' : undefined} onClick={() => go(i)}>
          {name}
        </button>
      ))}
    </nav>
  );
  const [head, help] =
    step === 0 ? [t('Listen and follow'), t('The word being recited lights up.')]
    : step === 1 ? [t('Say it after the reciter'), t('He says a few words, then it is your turn.')]
    : step === 2 ? drill ? [t('Practise what you missed'), t('Say the hidden words. Tap one to peek.')] : [t('Read with words missing'), t('Hide a few more each time. Tap a hidden word to peek.')]
    : checking ? [t('Did you miss a word?'), voice ? t('Tap a word to mark it, or to take its mark away.') : t('Tap the words you missed.')]
    : [t('Now from memory'), group.length > 1 ? t('Recite ayahs {from} to {to} aloud, then check yourself.', { from: first, to: ayah }) : t('Recite aloud, then check yourself.')];

  const next = (to: number, isMain: boolean, label = t('Next')) => (
    <button type="button" className={`btn ${isMain ? 'btn-primary' : 'btn-outline'}`} onClick={() => go(to)}>{label}</button>
  );
  const isFilled = heard >= times;
  const recorder = (isAlone: boolean) => <Recorder key="recorder" onStart={stop} onRecording={() => setRecording(true)} onDone={(url, file) => recorded(url, file, isAlone)} />;
  const dock = [
    <>
      <div className="hz-two">
        <SpeedChoice />
        <div className="segmented" role="group" aria-label={t('How many times')}>
          {TIMES.map(n => (
            <button type="button" key={n} className={times === n ? 'active' : ''} aria-pressed={times === n} aria-label={t('{n} times', { n })} onClick={() => { stop(); setTimes(n); setHeard(0); }}>
              {digits(n)}×
            </button>
          ))}
        </div>
      </div>
      <button type="button" className={`btn ${isFilled ? 'btn-outline' : 'btn-primary'}`} onClick={() => void listen()}>
        {busy ? <Square size={17} fill="currentColor" aria-hidden="true" /> : <Play size={18} fill="currentColor" aria-hidden="true" />}
        {busy ? t('Stop') : isFilled ? t('Listen again') : t('Listen')}
        <span className="hz-dots" role="img" aria-label={t('Heard {n} of {times} times', { n: heard, times })}>{Array.from({ length: times }, (_, i) => <i key={i} className={i < heard ? 'is-on' : ''} />)}</span>
      </button>
      {next(1, isFilled)}
    </>,
    <>
      <div className="hz-turn" role="status">
        {part && (part.turn > 0 ? <><strong>{t('Your turn')}</strong><i key={part.from + part.to * 1000}><b style={{ animationDuration: `${part.turn}ms` }} /></i></> : t('Listen…'))}
      </div>
      <SpeedChoice />
      <button type="button" className={`btn ${repeated ? 'btn-outline' : 'btn-primary'}`} onClick={() => void repeat()}>
        {busy ? t('Stop') : repeated ? t('Once more') : t('Start')}
      </button>
      {next(2, repeated)}
    </>,
    drill ? next(3, true, t('I can say it')) : recording ? recorder(true) : level >= 3 ? (
      <>
        {next(3, true, t('I can say it'))}
        {recorder(true)}
        <button type="button" className="btn btn-outline" onClick={() => setLevel(0)}>{t('Show all words')}</button>
      </>
    ) : (
      <>
        <button type="button" className="btn btn-primary" onClick={() => setLevel(l => l + 1)}><EyeOff size={18} aria-hidden="true" /> {t('Hide more words')}</button>
        {recorder(true)}
        {next(3, false, t('I can say it'))}
      </>
    ),
    checking ? (
      <>
        <div className={voice ? 'hz-two is-three' : 'hz-one'}>
          {voice && <button type="button" className="btn btn-soft" onClick={() => { run.current++; setLit(-1); void playVoice(voice); }}><Mic size={18} aria-hidden="true" /> {t('My voice')}</button>}
          <button type="button" className="btn btn-soft" onClick={() => void hearAll()}><Volume2 size={18} aria-hidden="true" /> {t('The reciter')}</button>
          {voice && <button type="button" className="btn btn-soft" onClick={() => { stop(); recitation.clear(); setMissed([]); setUnsure([]); setChecking(false); }}><RotateCcw size={18} aria-hidden="true" /> {t('Record again')}</button>}
        </div>
        <button type="button" className="btn btn-primary" onClick={finish}>{missed.length > 0 ? t('Practise {n} missed', { n: missed.length }) : t('No mistakes')}</button>
      </>
    ) : (
      <>
        {recorder(false)}
        {!recording && <button type="button" className="btn btn-primary" onClick={() => { stop(); setVoice(null); recitation.clear(); setChecking(true); }}>{t('Show the words and check')}</button>}
      </>
    )
  ][step];

  const tapWord = (i: number, isHiddenNow: boolean) => {
    if (step === 2 && isHiddenNow) {
      setPeek(i);
      window.setTimeout(() => setPeek(p => (p === i ? -1 : p)), 1400);
      return;
    }
    stop();
    setOpen(i);
  };

  return (
    <Focus title={title} sub={sub} onClose={onClose} steps={steps} dock={dock}>
      <div className="hz-say">
        <h2>{head}</h2>
        <p>{help}</p>
      </div>
      {step === 3 ? (
        <div className="hz-group">
          {group.map((item, k) => {
            const offset = group.slice(0, k).reduce((n, g) => n + g.words.length, 0);
            return (
              <Verse
                key={item.numberInSurah}
                ayah={item.numberInSurah}
                words={item.words}
                className={verseSize(group.reduce((n, g) => n + g.words.length, 0) + group.length)}
                render={(word, i) => {
                  if (!checking) return <span key={i} className="hz-word is-hidden"><span className="hz-ink">{word}</span></span>;
                  const id = `${item.numberInSurah}:${i}`;
                  const isMissed = missed.includes(id);
                  return (
                    <button type="button" key={i} className={`hz-word${isMissed ? ' is-missed' : unsure.includes(id) ? ' is-weak' : ''}${lit === offset + i ? ' is-lit' : ''}`} aria-pressed={isMissed} onClick={() => setMissed(m => (isMissed ? m.filter(x => x !== id) : [...m, id]))}>
                      {word}
                    </button>
                  );
                }}
              />
            );
          })}
          {checking && <CheckResult recitation={recitation} words={group.flatMap(a => a.words)} onHear={i => void hearOne(i)} onQuiet={() => { run.current++; setLit(-1); }} />}
        </div>
      ) : (
        <>
          <Verse
            ayah={shown.numberInSurah}
            words={words}
            className={verseSize(words.length)}
            render={(word, i) => {
              const hides = step === 2 && (drill ? drill.words.includes(i) : isHidden(i, words.length, level));
              const isAway = hides && peek !== i;
              const inPart = !part || (i >= part.from && i <= part.to);
              return (
                <button
                  type="button"
                  key={i}
                  className={`hz-word${isAway ? ' is-hidden' : ''}${lit === i && !isAway ? ' is-lit' : ''}${inPart ? '' : ' is-dim'}${part && inPart && part.turn > 0 ? ' is-turn' : ''}`}
                  aria-label={isAway ? t('Hidden word, tap to peek') : undefined}
                  onClick={() => tapWord(i, hides)}
                >
                  <span className="hz-ink">{word}</span>
                </button>
              );
            }}
          />
          <p className="hz-meaning">{isBangla() ? shown.bangla : shown.english}</p>
          {step < 2 && (
            <button type="button" className="hz-hint" onClick={() => { stop(); setOpen(0); }}><Speech size={18} aria-hidden="true" /> {t('Tap a word to see how to say it')}</button>
          )}
        </>
      )}
      {open !== null && <WordSheet key={open} surah={surah} ayah={shown.numberInSurah} words={words} at={open} onFail={fail} onClose={() => setOpen(null)} />}
    </Focus>
  );
}
