import { useEffect, useMemo, useRef, useState } from 'react';
import { Mic, Square, Volume2 } from 'lucide-react';
import { feedback } from '../../lib/feedback';
import { HIFZ_RECITER, nextGap, rate, rateNow, useHifz, type Rating, type Span } from '../../lib/hifz';
import { surahName, t } from '../../lib/i18n';
import { getAyahAudioUrl, surahMeta } from '../../lib/quranApi';
import { playVoice, stopVoice } from '../../lib/voice';
import { Empty, Skeleton } from '../ui';
import { useAyahs, wordAt } from './ayahs';
import { CheckResult, useRecitation } from './Checker';
import { Focus, SpeedChoice, Verse } from './parts';
import { Recorder } from './Recorder';

/** Recites a portion from memory: the words appear one by one, and the answer decides the next day */
export function Revise({ span, onClose, onToast }: { span: Span; onClose: () => void; onToast: (text: string) => void }) {
  const { surah, from, to } = span;
  const hifz = useHifz();
  const portion = hifz.portions.find(p => p.surah === surah && p.from === from && p.to === to);
  const all = useAyahs(surah);
  const ayahs = useMemo(() => all?.slice(from - 1, to) ?? [], [all, from, to]);
  const starts = useMemo(() => ayahs.reduce<number[]>((list, a) => [...list, list[list.length - 1] + a.words.length], [0]), [ayahs]);
  const total = starts[starts.length - 1];
  const [seen, setSeen] = useState(0);
  const [missed, setMissed] = useState<string[]>([]);
  const [lit, setLit] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [voice, setVoice] = useState<string | null>(null);
  const [recording, setRecording] = useState(false);
  const [unsure, setUnsure] = useState<string[]>([]);
  const run = useRef(0);
  const recitation = useRecitation(ayahs.flatMap(a => a.words), ({ result, marks }) => {
    if (result !== 'checked') return;
    const ids = ayahs.flatMap(a => a.words.map((_, i) => `${a.numberInSurah}:${i}`));
    setMissed(ids.filter((_, i) => marks[i] === 'missed'));
    setUnsure(ids.filter((_, i) => marks[i] === 'unsure'));
  });
  const now = useRef<HTMLDivElement>(null);
  const isEnd = total > 0 && seen >= total;

  useEffect(() => () => {
    run.current++;
    stopVoice();
  }, []);
  useEffect(() => () => {
    if (voice) URL.revokeObjectURL(voice);
  }, [voice]);
  // The next word stays in view
  useEffect(() => {
    now.current?.scrollIntoView({ block: 'nearest' });
  }, [seen]);

  const title = surahName(surahMeta(surah)!);
  const sub = from === to ? t('Ayah {ayah}', { ayah: from }) : t('Ayahs {from} to {to}', { from, to });
  if (!all || !ayahs.length || !portion) {
    return (
      <Focus title={title} sub={sub} onClose={onClose} dock={null}>
        {all ? <Empty>{t('This surah could not be opened.')}</Empty> : <Skeleton rows={4} />}
      </Focus>
    );
  }

  const stop = () => {
    run.current++;
    stopVoice();
    setPlaying(false);
    setLit(-1);
  };
  const hear = async () => {
    if (playing) return stop();
    const mine = ++run.current;
    setPlaying(true);
    for (const [k, item] of ayahs.entries()) {
      const how = await playVoice(getAyahAudioUrl(surah, item.numberInSurah, HIFZ_RECITER), {
        rate: rateNow(),
        onTime: ms => {
          const i = item.times.length ? wordAt(item.times, ms) : -1;
          setLit(i < 0 ? -1 : starts[k] + i);
        }
      });
      if (mine !== run.current) return;
      if (how !== 'done') {
        stop();
        if (how === 'failed') onToast(t('The recitation could not be loaded. Check your internet connection.'));
        return;
      }
    }
    stop();
  };
  /** One word by the reciter */
  const hearOne = async (index: number) => {
    stop();
    const k = starts.findLastIndex(s => s <= index);
    const { times, numberInSurah, words } = ayahs[k];
    const i = index - starts[k];
    setLit(index);
    const how = await playVoice(getAyahAudioUrl(surah, numberInSurah, HIFZ_RECITER), {
      rate: rateNow(),
      from: times.length ? Math.max(0, times[i] - 40) : 0,
      to: times.length && i < words.length - 1 ? times[i + 1] + 20 : undefined
    });
    setLit(-1);
    if (how === 'failed') onToast(t('The recitation could not be loaded. Check your internet connection.'));
  };
  const answer = (rating: Rating) => {
    stop();
    rate(span, rating, missed);
    feedback('goal');
    onClose();
  };
  const likely: Rating = missed.length === 0 ? 'easy' : missed.length <= 3 ? 'slips' : 'forgot';
  const names: Record<Rating, string> = { easy: t('Easy'), slips: t('A few slips'), forgot: t('I forgot it') };
  const hasWeak = !!portion.weak?.length;

  const dock = isEnd ? (
    <>
      <div className="hz-one">
        <SpeedChoice />
        {voice && <button type="button" className="btn btn-soft" onClick={() => { stop(); void playVoice(voice); }}><Mic size={18} aria-hidden="true" /> {t('My voice')}</button>}
        <button type="button" className="btn btn-soft" onClick={() => void hear()}>
          {playing ? <Square size={16} fill="currentColor" aria-hidden="true" /> : <Volume2 size={18} aria-hidden="true" />} {playing ? t('Stop') : t('Hear the reciter')}
        </button>
      </div>
      <h2 className="hz-ask">{t('How did it go?')}</h2>
      {(['easy', 'slips', 'forgot'] as const).map(rating => {
        const days = nextGap(portion.gap, rating);
        return (
          <button type="button" key={rating} className={`btn hz-rating ${rating === likely ? 'btn-primary' : 'btn-outline'}`} onClick={() => answer(rating)}>
            {names[rating]} <small>{days === 1 ? t('again tomorrow') : t('again in {n} days', { n: days })}</small>
          </button>
        );
      })}
    </>
  ) : (
    <>
      {seen === 0 && <Recorder onStart={stop} onRecording={() => setRecording(true)} onDone={(url, file) => { setVoice(url); setRecording(false); setSeen(total); recitation.setFile(file); }} />}
      {!recording && <button type="button" className="btn btn-primary" onClick={() => setSeen(n => n + 1)}>{t('Show the next word')}</button>}
      {!recording && <button type="button" className="btn btn-outline" onClick={() => setSeen(n => starts.find(s => s > n) ?? total)}>{t('Show the whole ayah')}</button>}
    </>
  );

  return (
    <Focus title={title} sub={sub} onClose={onClose} dock={dock}>
      <div className="hz-say">
        <h2>{isEnd ? t('Did you miss a word?') : t('Recite from memory')}</h2>
        <p>{isEnd ? voice ? t('Tap a word to mark it, or to take its mark away.') : t('Tap the words you missed.') : hasWeak ? t('Say the next word, then show it. Underlined words were hard last time.') : t('Say the next word, then show it to check.')}</p>
      </div>
      <div className="hz-group">
        {ayahs.map((item, k) => (
          <div key={item.numberInSurah} ref={seen >= starts[k] && seen < starts[k + 1] ? now : undefined} className="hz-line">
            <Verse
              ayah={item.numberInSurah}
              words={item.words}
              className="is-m"
              render={(word, i) => {
                const at = starts[k] + i;
                const id = `${item.numberInSurah}:${i}`;
                if (at >= seen) return <button type="button" key={i} className="hz-word is-hidden" tabIndex={at === seen ? 0 : -1} aria-label={t('Show the next word')} onClick={() => setSeen(n => n + 1)}><span className="hz-ink">{word}</span></button>;
                const isMissed = missed.includes(id);
                return (
                  <button type="button" key={i} className={`hz-word${isMissed ? ' is-missed' : ''}${lit === at ? ' is-lit' : ''}${unsure.includes(id) || portion.weak?.includes(id) ? ' is-weak' : ''}`} aria-pressed={isMissed} onClick={() => setMissed(m => (isMissed ? m.filter(x => x !== id) : [...m, id]))}>
                    {word}
                  </button>
                );
              }}
            />
          </div>
        ))}
        {isEnd && <CheckResult recitation={recitation} words={ayahs.flatMap(a => a.words)} onHear={i => void hearOne(i)} onQuiet={stop} />}
      </div>
    </Focus>
  );
}
