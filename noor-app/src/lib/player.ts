import { createContext, useContext, useEffect, useMemo, useRef, useState, type AudioHTMLAttributes, type RefObject } from 'react';
import { digits, surahName, t, tr, useLang } from './i18n';
import { ayahSource, onPlaybackCommand, showPlayback, type PlaybackCommand } from './playback';
import { firstAyah, getAyahAudioUrl, getReciter, surahMeta } from './quranApi';
import { beforeVoice, stopVoice } from './voice';

/*
 * The recitation of the whole app. There is one, it belongs to no page, and so it goes on while the user walks through Noor, leaves
 * it or locks the phone. The Quran page, the transliteration, the explanation and "Listen on repeat" only tell it what to recite.
 * The short recordings of the Memorize lessons (lib/voice.ts) are apart from it, and the two are never heard together.
 */

export type Recitation = 'loading' | 'playing' | 'paused';

export interface AyahAt {
  surah: number;
  ayah: number;
}

export interface Track extends AyahAt {
  reciter: string;
  rate: number;
  /** Ends after this ayah and not with the surah */
  until?: number;
  /** These ayahs again and again, and which of them it is now */
  loop?: { list: AyahAt[]; at: number };
  /** The surah was recited to its end */
  isOver?: boolean;
}

interface PlayOptions extends AyahAt {
  reciter: string;
  /** 1 = the reciter's own pace */
  rate?: number;
  until?: number;
  loop?: Track['loop'];
  /** Only made ready: it begins when the user taps play */
  isPaused?: boolean;
}

export interface Player {
  track: Track | null;
  state: Recitation;
  /** For the words that light up */
  audio: RefObject<HTMLAudioElement | null>;
  play: (what: PlayOptions) => void;
  /** Pause, or go on from the same word */
  toggle: () => void;
  pause: () => void;
  step: (by: 1 | -1) => void;
  setRate: (rate: number) => void;
  close: () => void;
  /** A pause between two ayahs, while somebody reads along on the screen */
  setBreath: (ms: number) => void;
  /** What the audio element in App needs */
  element: AudioHTMLAttributes<HTMLAudioElement>;
}

export const PlayerContext = createContext<Player | null>(null);
export const usePlayer = () => useContext(PlayerContext)!;

const lastAyah = (surah: number) => surahMeta(surah)?.numberOfAyahs ?? 0;

/** The ayah after or before this one; null = there is none */
function neighbour(track: Track, by: 1 | -1): Track | null {
  if (track.loop) {
    const { list, at } = track.loop;
    const next = (at + by + list.length) % list.length;
    return { ...track, ...list[next], loop: { list, at: next } };
  }
  const ayah = track.ayah + by;
  return ayah < firstAyah(track.surah) || ayah > lastAyah(track.surah) ? null : { ...track, ayah };
}

export function useAppPlayer(onFail: () => void): Player {
  const audio = useRef<HTMLAudioElement | null>(null);
  const following = useRef<HTMLAudioElement | null>(null);
  const [track, setTrack] = useState<Track | null>(null);
  const [state, setState] = useState<Recitation>('paused');
  const lang = useLang();
  const breath = useRef(0);
  const timer = useRef(0);
  /** The newest wish: a file that is found later than the next one was chosen is not played */
  const wish = useRef(0);

  const start = (isNext = false) => {
    const el = audio.current;
    if (!el) return;
    stopVoice();
    if (!isNext) setState('loading');
    // After a problem the file must be asked for again
    if (el.error) el.load();
    el.play().catch((err: unknown) => {
      // Another recitation was started meanwhile
      if (err instanceof DOMException && err.name === 'AbortError') return;
      setState('paused');
      onFail();
    });
  };

  const put = (next: Track, then: 'play' | 'follow' | 'wait') => {
    const el = audio.current;
    if (!el) return;
    window.clearTimeout(timer.current);
    const mine = ++wish.current;
    setTrack(next);
    if (then === 'wait') {
      el.pause();
      setState('paused');
    }
    const url = getAyahAudioUrl(next.surah, next.ayah, next.reciter);
    const ready = (src: string) => {
      if (mine !== wish.current) return;
      // A new file goes back to the default speed
      el.defaultPlaybackRate = next.rate;
      el.src = src;
      el.playbackRate = next.rate;
      if (then === 'play') start();
      // In the background timers sleep, so there it goes on at once
      else if (then === 'follow' && (breath.current === 0 || document.visibilityState !== 'visible')) start(true);
      else if (then === 'follow') timer.current = window.setTimeout(() => start(true), breath.current);
    };
    // Without a wait in between: an iPhone only plays right after the tap
    const src = ayahSource(next.surah, next.ayah, next.reciter);
    if (typeof src === 'string') ready(src);
    else void src.then(ready, () => ready(url));
    const after = neighbour(next, 1);
    if (after && navigator.onLine && next.ayah !== next.until) {
      // The next ayah is fetched now, so there is no wait before it
      const el2 = new Audio();
      el2.preload = 'auto';
      el2.src = getAyahAudioUrl(after.surah, after.ayah, after.reciter);
      following.current = el2;
    }
  };

  const play = ({ rate = 1, isPaused, ...what }: PlayOptions) => put({ rate, ...what }, isPaused ? 'wait' : 'play');
  const pause = () => {
    window.clearTimeout(timer.current);
    audio.current?.pause();
    setState('paused');
  };
  const toggle = () => {
    if (!track) return;
    if (state !== 'paused') pause();
    else if (track.isOver) put({ ...track, ayah: firstAyah(track.surah), isOver: undefined }, 'play');
    else start();
  };
  const step = (by: 1 | -1) => {
    const next = track && neighbour(track, by);
    if (next) put({ ...next, until: undefined, isOver: undefined }, state === 'paused' ? 'wait' : 'play');
  };
  const setRate = (rate: number) => {
    if (audio.current) audio.current.defaultPlaybackRate = audio.current.playbackRate = rate;
    setTrack(now => now && { ...now, rate });
  };
  const close = () => {
    wish.current++;
    window.clearTimeout(timer.current);
    const el = audio.current;
    if (el) {
      el.pause();
      el.removeAttribute('src');
      el.load();
    }
    following.current = null;
    setState('paused');
    setTrack(null);
  };
  const ended = () => {
    if (!track) return;
    const isLast = track.ayah === track.until;
    const next = isLast ? null : neighbour(track, 1);
    if (next) return put(next, 'follow');
    setState('paused');
    setTrack({ ...track, until: undefined, isOver: !isLast });
  };

  // A lesson, a single word or the microphone: the recitation is quiet, and waits where it is
  useEffect(() => beforeVoice(() => {
    window.clearTimeout(timer.current);
    audio.current?.pause();
    setState('paused');
  }), []);

  // The same recitation on the lock screen
  const isPlaying = state !== 'paused';
  useEffect(() => {
    if (!track) return showPlayback(null);
    const { surah, ayah, reciter } = track;
    showPlayback({
      title: `${t('Surah {name}', { name: surahName(surahMeta(surah)!) })} ${digits(Math.max(1, ayah))}/${digits(lastAyah(surah))}`,
      reciter: tr(getReciter(reciter).name),
      playing: isPlaying
    });
  }, [track, isPlaying, lang]);
  const command = useRef<(what: PlaybackCommand) => void>(() => {});
  useEffect(() => {
    command.current = what => {
      if (what === 'stop') close();
      else if (what === 'next') step(1);
      else if (what === 'previous') step(-1);
      else if ((what === 'play') === (state === 'paused')) toggle();
    };
  });
  useEffect(() => onPlaybackCommand(what => command.current(what)), []);

  const setBreath = useMemo(() => (ms: number) => void (breath.current = ms), []);

  return {
    track, state, audio, play, toggle, pause, step, setRate, close, setBreath,
    element: {
      onPlaying: () => setState('playing'),
      onWaiting: () => setState('loading'),
      onPause: e => {
        // At the end of an ayah the next one follows. This also hears of it when the phone pauses for a call.
        if (!e.currentTarget.ended && e.currentTarget.paused && e.currentTarget.currentTime > 0) setState('paused');
      },
      onError: e => {
        if (e.currentTarget.getAttribute('src')) setState('paused');
      },
      onEnded: ended
    }
  };
}
