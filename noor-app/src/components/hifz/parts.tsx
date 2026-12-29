import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { RATE, setSpeed, useHifz, type Speed } from '../../lib/hifz';
import { digits, t } from '../../lib/i18n';
import { setVoiceRate } from '../../lib/voice';

/** Both speeds are always in view, so that it is clear which one is on */
export function SpeedChoice() {
  const { speed } = useHifz();
  const choose = (next: Speed) => {
    setSpeed(next);
    setVoiceRate(RATE[next]);
  };
  return (
    <div className="segmented" role="group" aria-label={t('Speed of the recitation')}>
      {(['slow', 'normal'] as const).map(id => (
        <button type="button" key={id} className={speed === id ? 'active' : ''} aria-pressed={speed === id} onClick={() => choose(id)}>
          {id === 'slow' ? t('Slow') : t('Normal')}
        </button>
      ))}
    </div>
  );
}

/** A lesson fills the screen: nothing else is there to tap by mistake */
export function Focus({ title, sub, onClose, steps, dock, children }: { title: string; sub: ReactNode; onClose: () => void; steps?: ReactNode; dock: ReactNode; children: ReactNode }) {
  return (
    <div className="hz-focus">
      <header className="hz-top">
        <button type="button" className="btn-icon" onClick={onClose} aria-label={t('Leave the lesson')}><X size={22} /></button>
        <div>
          <h1>{title}</h1>
          <p>{sub}</p>
        </div>
      </header>
      {steps}
      <div className="hz-body">{children}</div>
      <div className="hz-dock">{dock}</div>
    </div>
  );
}

/** The words of an ayah. Its number stays beside the last word. */
export function Verse({ ayah, words, className = '', render }: { ayah: number; words: string[]; className?: string; render: (word: string, index: number) => ReactNode }) {
  const last = words.length - 1;
  return (
    <div className={`hz-verse ${className}`} lang="ar" dir="rtl">
      {words.slice(0, last).map((word, i) => render(word, i))}
      <span className="hz-last">
        {render(words[last], last)}
        <span className="hz-num">{digits(ayah)}</span>
      </span>
    </div>
  );
}
