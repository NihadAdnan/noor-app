import { useEffect, useRef, useState } from 'react';
import { Loader2, Pause, Play, X } from 'lucide-react';
import { digits, surahName, t, tr } from '../lib/i18n';
import { usePlayer } from '../lib/player';
import { getReciter, surahMeta } from '../lib/quranApi';

/** The recitation, above the menu on every page for as long as there is one */
export function PlayerBar({ onOpen }: { onOpen: (surah: number, ayah: number) => void }) {
  const { track, state, play, toggle, close } = usePlayer();
  /** The ayah under the finger while the slider moves */
  const [seek, setSeek] = useState<number | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  if (!track) return null;

  const meta = surahMeta(track.surah)!;
  const total = meta.numberOfAyahs;
  const ayah = seek ?? Math.max(1, track.ayah);
  const seekTo = (next: number) => {
    setSeek(next);
    window.clearTimeout(timer.current);
    // Once the slider rests
    timer.current = window.setTimeout(() => {
      setSeek(null);
      play({ ...track, ayah: next, until: undefined });
    }, 350);
  };

  return (
    <section className="audio-bar" aria-label={t('Recitation')}>
      <button
        type="button"
        className="btn btn-primary audio-play"
        onClick={toggle}
        aria-label={state === 'paused' ? t('Play recitation') : t('Pause recitation')}
        aria-busy={state === 'loading'}
      >
        {state === 'loading' ? <Loader2 size={18} className="spin" /> : state === 'playing' ? <Pause size={18} /> : <Play size={18} />}
      </button>
      <div className="audio-text">
        <button type="button" className="audio-name" onClick={() => onOpen(track.surah, Math.max(1, track.ayah))}>
          <strong>{t('Surah {name}', { name: surahName(meta) })} {digits(ayah)}/{digits(total)}</strong>
          <span>{track.loop ? t('Again and again') : tr(getReciter(track.reciter).name)}</span>
          <span className="sr-only">. {t('Open this ayah')}</span>
        </button>
        {!track.loop && (
          <input
            type="range"
            className="audio-progress-range"
            min={1}
            max={total}
            value={ayah}
            aria-label={t('Recitation position')}
            aria-valuetext={t('Ayah {ayah} of {count}', { ayah, count: total })}
            onChange={e => seekTo(Number(e.target.value))}
            style={{ ['--fill' as string]: `${((ayah - 1) / Math.max(1, total - 1)) * 100}%` }}
          />
        )}
      </div>
      <button type="button" className="btn-icon" onClick={close} aria-label={t('Close audio player')}>
        <X size={18} />
      </button>
    </section>
  );
}
