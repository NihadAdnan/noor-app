import { useEffect, useState } from 'react';
import { wordTimes } from '../../lib/hifz';
import { fetchSurahDetail } from '../../lib/quranApi';
import { splitWords } from '../../lib/quranWords';
import type { AyahDetail } from '../../types';

export interface HifzAyah extends AyahDetail {
  words: string[];
  /** Where each word starts and the last one ends, in ms; empty when it is not known */
  times: number[];
}

/** The ayahs of a surah with their words. null while loading, [] when it could not be opened. */
export function useAyahs(surah: number): HifzAyah[] | null {
  const [ayahs, setAyahs] = useState<{ surah: number; list: HifzAyah[] } | null>(null);
  useEffect(() => {
    let active = true;
    void Promise.all([fetchSurahDetail(surah), wordTimes(surah).catch(() => [])]).then(([detail, times]) => {
      if (active) setAyahs({ surah, list: detail.ayahs.map((a, i) => ({ ...a, words: splitWords(a.arabic), times: times[i] ?? [] })) });
    });
    return () => {
      active = false;
    };
  }, [surah]);
  return ayahs?.surah === surah ? ayahs.list : null;
}

/** Which word is recited at this moment; -1 for none */
export function wordAt(times: number[], ms: number): number {
  if (ms < times[0] || ms > times[times.length - 1]) return -1;
  let i = 0;
  while (i < times.length - 2 && ms >= times[i + 1]) i++;
  return times.length ? i : -1;
}

/** Long ayahs get smaller letters, so that they stay in view as a whole */
export const verseSize = (words: number) => (words <= 4 ? 'is-xl' : words <= 9 ? 'is-l' : words <= 22 ? 'is-m' : 'is-s');
