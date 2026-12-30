import { useSyncExternalStore } from 'react';
import { wordShares, type WordMark } from './reciteScore';

/*
 * Checks a recorded recitation on this phone; the recording is never sent.
 * The listening model (25 MB) is fetched once, only when the user asks for it, and stays on the phone:
 * quran-recitation-align-v2 by ridloabelian, Apache 2.0, made from OpenAI's Whisper.
 */

const MODEL = 'https://huggingface.co/ridloabelian/quran-recitation-align-v2-onnx/resolve/e0fa27e511db8a3faed4150159925ab090e90404/onnx/quran-recitation-align-v2-int8.onnx';
const MODEL_HASH = '3c37ad6d22327fc4cb992b99b14e0c83b2e7107407b54a4368861f6f73c8a97b';
const MODEL_BYTES = 26161881;
const STORE = 'noor-recite-v1';
const READY_KEY = 'noor_recite_v1';

export type CheckerState = { state: 'none' | 'ready' | 'failed' } | { state: 'loading'; part: number };

const isReady = () => {
  try { return localStorage.getItem(READY_KEY) === '1'; } catch { return false; }
};
let state: CheckerState = { state: isReady() ? 'ready' : 'none' };
const listeners = new Set<() => void>();
function set(next: CheckerState) {
  state = next;
  try {
    if (next.state === 'ready') localStorage.setItem(READY_KEY, '1');
    else localStorage.removeItem(READY_KEY);
  } catch { /* it is only asked again */ }
  listeners.forEach(tell => tell());
}
export function useChecker(): CheckerState {
  return useSyncExternalStore(
    tell => {
      listeners.add(tell);
      return () => listeners.delete(tell);
    },
    () => state
  );
}

export const canCheck = () => typeof WebAssembly === 'object' && 'caches' in window && !!crypto.subtle;

/** Fetches the model once and keeps it */
export async function getChecker(): Promise<void> {
  if (state.state === 'loading') return;
  set({ state: 'loading', part: 0 });
  try {
    const res = await fetch(MODEL);
    if (!res.ok || !res.body) throw new Error(`HTTP ${res.status}`);
    const bytes = new Uint8Array(MODEL_BYTES);
    let done = 0;
    const reader = res.body.getReader();
    for (let shown = 0; ; ) {
      const { done: isEnd, value } = await reader.read();
      if (isEnd) break;
      if (done + value.length > MODEL_BYTES) throw new Error('Too long');
      bytes.set(value, done);
      done += value.length;
      if (done - shown > MODEL_BYTES / 50) set({ state: 'loading', part: (shown = done) / MODEL_BYTES });
    }
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))].map(b => b.toString(16).padStart(2, '0')).join('');
    if (hash !== MODEL_HASH) throw new Error('Another file');
    await (await caches.open(STORE)).put(MODEL, new Response(bytes));
    void navigator.storage?.persist?.().catch(() => false);
    set({ state: 'ready' });
  } catch {
    set({ state: 'failed' });
  }
}

let worker: Worker | undefined;
let count = 0;

/** The letters that are heard in a sound of 16,000 samples a second */
async function listen(sound: Float32Array): Promise<string> {
  let model: ArrayBuffer | undefined;
  if (!worker) {
    const saved = await (await caches.open(STORE)).match(MODEL);
    if (!saved) {
      // The phone made room by deleting it
      set({ state: 'none' });
      throw new Error('No model');
    }
    model = await saved.arrayBuffer();
    worker = new Worker(new URL('./reciteWorker.ts', import.meta.url), { type: 'module' });
  }
  const mine = worker;
  const id = ++count;
  return new Promise((resolve, reject) => {
    const fail = (why: unknown) => {
      mine.terminate();
      if (worker === mine) worker = undefined;
      reject(why instanceof Error ? why : new Error(String(why)));
    };
    const onMessage = ({ data }: MessageEvent<{ id: number; heard?: string; error?: string }>) => {
      if (data.id !== id) return;
      mine.removeEventListener('message', onMessage);
      if (data.heard === undefined) fail(data.error);
      else resolve(data.heard);
    };
    mine.addEventListener('message', onMessage);
    mine.addEventListener('error', fail, { once: true });
    mine.postMessage({ id, model, sound }, model ? [model] : []);
  });
}

const RATE = 16000;
/** The longest piece the model can hear at once, in seconds */
const LONGEST = 28;

/** A long recitation is parted where it is quietest */
export function pieces(sound: Float32Array): Float32Array[] {
  const out: Float32Array[] = [];
  let from = 0;
  while (sound.length - from > LONGEST * RATE) {
    const step = RATE / 10;
    let best = from + LONGEST * RATE;
    let least = Infinity;
    for (let at = from + 14 * RATE; at + step <= from + LONGEST * RATE; at += step) {
      let sum = 0;
      for (let i = at; i < at + step; i++) sum += sound[i] ** 2;
      if (sum < least) {
        least = sum;
        best = at + step / 2;
      }
    }
    out.push(sound.slice(from, best));
    from = best;
  }
  out.push(sound.slice(from));
  return out;
}

export async function hearSound(sound: Float32Array): Promise<string> {
  const heard: string[] = [];
  for (const piece of pieces(sound)) if (piece.length > RATE / 5) heard.push(await listen(piece));
  return heard.join(' ');
}

/** One channel at the speed the model needs */
export async function decode(file: ArrayBuffer): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, 1, RATE);
  const audio = await context.decodeAudioData(file);
  const mono = new Float32Array(audio.length);
  for (let c = 0; c < audio.numberOfChannels; c++) audio.getChannelData(c).forEach((x, i) => (mono[i] += x / audio.numberOfChannels));
  return mono;
}

export interface Check {
  /** 'quiet' = nothing was heard; 'other' = it does not sound like this ayah */
  result: 'checked' | 'quiet' | 'other';
  marks: WordMark[];
}

export function judge(words: string[], heard: string): Check {
  const shares = wordShares(words, heard);
  const marks = shares.map((s): WordMark => (s >= 0.6 ? 'heard' : s > 0.3 ? 'unsure' : 'missed'));
  const result = heard.length < 2 ? 'quiet' : marks.filter(m => m === 'heard').length < words.length * 0.3 ? 'other' : 'checked';
  return { result, marks };
}

export async function checkRecitation(file: Blob, words: string[]): Promise<Check> {
  return judge(words, await hearSound(await decode(await file.arrayBuffer())));
}
