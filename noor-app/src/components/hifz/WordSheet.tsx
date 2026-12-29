import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Volume2, X } from 'lucide-react';
import { RATE, wordAudioUrl, wordMeanings } from '../../lib/hifz';
import { isBangla, t } from '../../lib/i18n';
import { LETTERS } from '../../lib/mouth';
import { pronounce, RULES } from '../../lib/pronounce';
import { playVoice, prepare, stopVoice } from '../../lib/voice';
import { Mouth } from './Mouth';

interface WordSheetProps {
  surah: number;
  ayah: number;
  words: string[];
  at: number;
  onFail: () => void;
  onClose: () => void;
}

/** One word: what it means, and how each of its letters is said */
export function WordSheet({ surah, ayah, words, at, onFail, onClose }: WordSheetProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const { letters, rules } = useMemo(() => pronounce(words, at), [words, at]);
  const [chosen, setChosen] = useState(0);
  const [playing, setPlaying] = useState<number | null>(null);
  const [meaning, setMeaning] = useState('');
  const url = wordAudioUrl(surah, ayah, at + 1);

  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => {
      stopVoice();
      dialog?.close();
    };
  }, []);

  useEffect(() => {
    let active = true;
    prepare(url);
    wordMeanings(surah, ayah, isBangla() ? 'bn' : 'en').then(all => active && all.length === words.length && setMeaning(all[at]), () => {});
    return () => {
      active = false;
    };
  }, [surah, ayah, at, url, words.length]);

  const hear = async (rate: number) => {
    setPlaying(rate);
    const how = await playVoice(url, {
      rate,
      // The recordings begin and end with a little silence; between them the letters share the time
      onTime: (ms, length) => {
        const part = (ms / length - 0.08) / 0.8;
        setChosen(Math.max(0, Math.min(letters.length - 1, Math.floor(part * letters.length))));
      }
    });
    if (how === 'stopped') return;
    setPlaying(null);
    if (how === 'failed') onFail();
  };

  const letter = letters[chosen];
  const { where, how } = LETTERS[letter];
  return (
    <dialog
      ref={ref}
      className="modal-card hz-sheet"
      aria-labelledby="hz-word"
      onCancel={e => {
        e.preventDefault();
        onClose();
      }}
      onClick={e => e.target === e.currentTarget && onClose()}
    >
      <div className="hz-sheet-in">
        <header>
          <h2 id="hz-word" lang="ar" dir="rtl">{words[at]}</h2>
          <p>{meaning}</p>
          <button type="button" className="btn-icon" onClick={onClose} aria-label={t('Close')}><X size={20} /></button>
        </header>
        <Mouth letter={letter} label={`${letter}: ${t(where)}`} />
        <div className="hz-letters" dir="rtl" role="group" aria-label={t('The letters of this word')}>
          {letters.map((l, i) => (
            <button
              type="button"
              key={i}
              lang="ar"
              className={i === chosen ? 'active' : ''}
              aria-pressed={i === chosen}
              onClick={() => {
                stopVoice();
                setPlaying(null);
                setChosen(i);
              }}
            >
              {l}
            </button>
          ))}
        </div>
        <div className="hz-how">
          <strong>{t(where)}</strong>
          <p>{t(how)}</p>
        </div>
        <div className="hz-two">
          {([[RATE.slow, t('Slow')], [RATE.normal, t('Normal')]] as const).map(([rate, name]) => (
            <button type="button" key={rate} className={`btn ${playing === rate ? 'btn-primary' : 'btn-soft'}`} onClick={() => void hear(rate)} aria-label={t('Hear the word: {speed}', { speed: name })}>
              <Volume2 size={18} aria-hidden="true" /> {name}
            </button>
          ))}
        </div>
        {rules.length > 0 && (
          <ul className="hz-rules">{rules.slice(0, 3).map(rule => <li key={rule}>{t(RULES[rule])}</li>)}</ul>
        )}
        <p className="hz-note">{t('The drawing is simplified. Let a teacher hear your recitation.')}</p>
      </div>
    </dialog>
  );
}
