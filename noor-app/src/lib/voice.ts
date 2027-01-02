/*
 * The recordings of the Memorize pages. One at a time: a new one stops the one before it.
 * A file is fetched once and then played from memory, so repeating it needs no internet and starts at once.
 */

import { savedFile } from './library';

const files = new Map<string, Promise<string>>();
const KEEP = 24;

function load(url: string): Promise<string> {
  const hit = files.get(url);
  if (hit) return hit;
  // A surah that was saved for offline is not fetched again
  const file = savedFile(url).catch(() => undefined).then(async saved => {
    if (saved) return URL.createObjectURL(saved);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return URL.createObjectURL(await res.blob());
  });
  files.set(url, file);
  file.catch(() => files.delete(url));
  if (files.size > KEEP) {
    const [oldest, old] = files.entries().next().value!;
    files.delete(oldest);
    void old.then(URL.revokeObjectURL, () => {});
  }
  return file;
}

export const prepare = (url: string) => void load(url).catch(() => {});

let element: HTMLAudioElement | undefined;
let job = 0;
let finish: (() => void) | undefined;

function player(): HTMLAudioElement {
  if (!element) {
    element = document.createElement('audio');
    element.preservesPitch = true;
    // In the page, so that the sounds of the app know when a recitation is playing
    document.body.append(element);
  }
  return element;
}

let quiet = () => {};
/** Called before anything is played or recorded here, so that the recitation of the app is quiet (lib/player.ts) */
export function beforeVoice(tell: () => void): () => void {
  quiet = tell;
  return () => void (quiet = () => {});
}
/** Everything that is heard stops: before the microphone is used */
export function silence() {
  quiet();
  stopVoice();
}

export function stopVoice() {
  job++;
  element?.pause();
  const end = finish;
  finish = undefined;
  end?.();
}

/** The speed can change while a recording plays */
export function setVoiceRate(rate: number) {
  if (element) element.playbackRate = rate;
}

interface PlayOptions {
  /** Only this part, in milliseconds */
  from?: number;
  to?: number;
  rate?: number;
  onTime?: (ms: number, length: number) => void;
}

/** Plays a recording to its end: 'done'. 'stopped' if something else came in between, 'failed' without internet. */
export async function playVoice(url: string, { from = 0, to = Infinity, rate = 1, onTime }: PlayOptions = {}): Promise<'done' | 'stopped' | 'failed'> {
  silence();
  const mine = job;
  const audio = player();
  let src: string;
  try {
    src = url.startsWith('blob:') ? url : await load(url);
  } catch {
    return mine === job ? 'failed' : 'stopped';
  }
  if (mine !== job) return 'stopped';

  return new Promise(resolve => {
    let timer = 0;
    const end = (how: 'done' | 'stopped' | 'failed') => {
      clearInterval(timer);
      audio.onended = audio.onerror = audio.onloadedmetadata = null;
      if (mine === job) {
        finish = undefined;
        audio.pause();
      }
      resolve(how);
    };
    finish = () => end('stopped');
    // A timer and not animation frames: listening goes on while the screen is off
    const tick = () => {
      const ms = audio.currentTime * 1000;
      if (ms >= to) end('done');
      else onTime?.(ms, audio.duration * 1000);
    };
    audio.onended = () => end('done');
    audio.onerror = () => end('failed');
    audio.onloadedmetadata = () => {
      audio.currentTime = from / 1000;
      audio.playbackRate = rate;
      audio.play().then(() => {
        if (mine === job) timer = window.setInterval(tick, 40);
      }, () => end(mine === job ? 'failed' : 'stopped'));
    };
    audio.src = src;
    audio.load();
  });
}
