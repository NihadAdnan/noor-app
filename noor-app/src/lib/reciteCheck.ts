import { useSyncExternalStore } from 'react';
import { findWords, FULL, judgeWords, VOCAL, type Slip } from './reciteAlign';
import { wordShares, type WordMark } from './reciteScore';

/*
 * Checks a recorded recitation on this phone; the recording is never sent.
 * Two listening models are fetched once, only when the user asks for it, and stay on the phone:
 *  - full: quran-fastconformer-ctc-ar by mrmuminov (CC BY 4.0), made from NVIDIA's Arabic FastConformer. Words and letters.
 *  - vocal: quran-recitation-align-v2 by ridloabelian (Apache 2.0), made from OpenAI's Whisper. Vowels.
 */

type Which = 'full' | 'vocal';
interface Model {
  url: string;
  bytes: number;
  hash: string;
}
const MODELS: Record<Which, Model> = {
  vocal: {
    url: 'https://huggingface.co/ridloabelian/quran-recitation-align-v2-onnx/resolve/e0fa27e511db8a3faed4150159925ab090e90404/onnx/quran-recitation-align-v2-int8.onnx',
    bytes: 26161881,
    hash: '3c37ad6d22327fc4cb992b99b14e0c83b2e7107407b54a4368861f6f73c8a97b'
  },
  full: {
    url: 'https://huggingface.co/mrmuminov/quran-fastconformer-ctc-ar/resolve/8610befc93003013c54570f3c0b5319111dc0d35/onnx/model_int8.onnx',
    bytes: 173847393,
    hash: 'acfecea696b8ab2e99cf40cd7463bc3a4e323a4771dd7e54db372d076d51a97c'
  }
};

/** A phone with 2 GB of memory or less cannot hold the big model */
const isSmallPhone = ((navigator as { deviceMemory?: number }).deviceMemory ?? 8) <= 2;
const NEEDED: Which[] = isSmallPhone ? ['vocal'] : ['vocal', 'full'];
export const CHECKER_MB = Math.round(NEEDED.reduce((sum, which) => sum + MODELS[which].bytes, 0) / 1e6);

const STORE = 'noor-recite-v1';
/** '2' = both models. Version 2.5 wrote '1' when it had the small one. */
const READY_KEY = 'noor_recite_v1';
/** How often the big model was started without coming to an end. Twice means that it is too much for this phone. */
const TRY_KEY = 'noor_recite_try_v1';

const read = (key: string) => {
  try { return localStorage.getItem(key); } catch { return null; }
};
const write = (key: string, value: string | null) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch { /* it is only asked again */ }
};

export type CheckerState = { state: 'none' | 'ready' } | { state: 'failed'; why: 'net' | 'space' } | { state: 'loading'; part: number };

let state: CheckerState = { state: read(READY_KEY) === '2' ? 'ready' : 'none' };
const listeners = new Set<() => void>();
function set(next: CheckerState) {
  state = next;
  if (next.state === 'ready') write(READY_KEY, '2');
  else if (next.state === 'none') write(READY_KEY, null);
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

/* ------------------------------------------------------------ download */

/** The big file comes in pieces that are kept one by one, so a download that broke off goes on where it was */
const PIECE = 8 * 1024 * 1024;
const pieceUrl = (url: string, i: number) => `${url}?piece=${i}`;
const pieceCount = ({ bytes }: Model) => Math.ceil(bytes / PIECE);

async function assemble(store: Cache, model: Model): Promise<ArrayBuffer | null> {
  const whole = await store.match(model.url);
  if (whole) return whole.arrayBuffer();
  const all = new Uint8Array(model.bytes);
  for (let i = 0; i < pieceCount(model); i++) {
    const piece = await store.match(pieceUrl(model.url, i));
    if (!piece) return null;
    const bytes = new Uint8Array(await piece.arrayBuffer());
    if (i * PIECE + bytes.length > model.bytes) return null;
    all.set(bytes, i * PIECE);
  }
  return all.buffer;
}

async function drop(store: Cache, model: Model) {
  await store.delete(model.url);
  for (let i = 0; i < pieceCount(model); i++) await store.delete(pieceUrl(model.url, i));
}

async function fetchPiece(model: Model, i: number, onBytes: (n: number) => void): Promise<Uint8Array<ArrayBuffer>> {
  const from = i * PIECE;
  const to = Math.min(model.bytes, from + PIECE) - 1;
  const res = await fetch(model.url, { headers: { Range: `bytes=${from}-${to}` } });
  if (res.status !== 206 || !res.body) throw new Error(`HTTP ${res.status}`);
  const bytes = new Uint8Array(to - from + 1);
  let done = 0;
  const reader = res.body.getReader();
  for (;;) {
    const { done: isEnd, value } = await reader.read();
    if (isEnd) break;
    if (done + value.length > bytes.length) throw new Error('Too long');
    bytes.set(value, done);
    done += value.length;
    onBytes(value.length);
  }
  if (done !== bytes.length) throw new Error('Too short');
  return bytes;
}

/** Fetches what is missing, once, and keeps it */
export async function getChecker(): Promise<void> {
  if (state.state === 'loading') return;
  const total = NEEDED.reduce((sum, which) => sum + MODELS[which].bytes, 0);
  let done = 0;
  let shown = 0;
  const add = (n: number) => {
    done += n;
    if (Math.abs(done - shown) < total / 200) return;
    shown = done;
    set({ state: 'loading', part: Math.min(1, done / total) });
  };
  set({ state: 'loading', part: 0 });
  try {
    const store = await caches.open(STORE);
    void navigator.storage?.persist?.().catch(() => false);
    for (const which of NEEDED) {
      const model = MODELS[which];
      if (await store.match(model.url)) {
        add(model.bytes);
        continue;
      }
      for (let i = 0; i < pieceCount(model); i++) {
        const size = Math.min(PIECE, model.bytes - i * PIECE);
        if (await store.match(pieceUrl(model.url, i))) {
          add(size);
          continue;
        }
        for (let turn = 0; ; turn++) {
          let got = 0;
          try {
            const bytes = await fetchPiece(model, i, n => {
              got += n;
              add(n);
            });
            await store.put(pieceUrl(model.url, i), new Response(bytes));
            break;
          } catch (e) {
            add(-got);
            if (turn >= 2 || (e as Error).name === 'QuotaExceededError') throw e;
            await new Promise(next => setTimeout(next, 1500 * (turn + 1)));
          }
        }
      }
      const all = await assemble(store, model);
      const hash = all && [...new Uint8Array(await crypto.subtle.digest('SHA-256', all))].map(b => b.toString(16).padStart(2, '0')).join('');
      if (hash !== model.hash) {
        await drop(store, model);
        throw new Error('Another file');
      }
    }
    write(TRY_KEY, null);
    set({ state: 'ready' });
  } catch (e) {
    set({ state: 'failed', why: (e as Error).name === 'QuotaExceededError' ? 'space' : 'net' });
  }
}

export async function removeChecker(): Promise<void> {
  worker?.terminate();
  worker = undefined;
  loaded.clear();
  write(TRY_KEY, null);
  await caches.delete(STORE);
  set({ state: 'none' });
}

/* ------------------------------------------------------------ listening */

/** What one model heard */
export interface Sounds {
  scores: Float32Array;
  moments: number;
  /** vocal only: its letters as a text */
  letters?: string;
}

let worker: Worker | undefined;
const loaded = new Set<Which>();
let count = 0;

async function listen(which: Which, sound: Float32Array): Promise<Sounds> {
  let model: ArrayBuffer | undefined;
  worker ??= new Worker(new URL('./reciteWorker.ts', import.meta.url), { type: 'module' });
  const mine = worker;
  if (!loaded.has(which)) {
    const saved = await assemble(await caches.open(STORE), MODELS[which]);
    if (!saved) {
      // The phone made room by deleting it
      set({ state: 'none' });
      throw new Error('No model');
    }
    model = saved;
    loaded.add(which);
  }
  const id = ++count;
  return new Promise((resolve, reject) => {
    const fail = (why: unknown) => {
      mine.terminate();
      if (worker === mine) {
        worker = undefined;
        loaded.clear();
      }
      reject(why instanceof Error ? why : new Error(String(why)));
    };
    const onMessage = ({ data }: MessageEvent<{ id: number; heard?: Sounds; error?: string }>) => {
      if (data.id !== id) return;
      mine.removeEventListener('message', onMessage);
      if (!data.heard) fail(data.error);
      else resolve(data.heard);
    };
    mine.addEventListener('message', onMessage);
    mine.addEventListener('error', () => fail('The worker stopped'), { once: true });
    mine.postMessage({ id, which, model, sound }, model ? [model] : []);
  });
}

const RATE = 16000;
/** The longest piece the models can hear at once, in seconds */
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

/** The whole recitation as one model heard it. at: the sample where each moment begins */
export async function hearSound(which: Which, sound: Float32Array): Promise<Sounds & { at: number[] }> {
  const heard: Sounds[] = [];
  const at: number[] = [];
  let from = 0;
  for (const piece of pieces(sound)) {
    if (piece.length > RATE / 5) {
      const one = await listen(which, piece);
      heard.push(one);
      for (let m = 0; m < one.moments; m++) at.push(from + (m * piece.length) / one.moments);
    }
    from += piece.length;
  }
  const scores = new Float32Array(heard.reduce((n, h) => n + h.scores.length, 0));
  let end = 0;
  for (const h of heard) {
    scores.set(h.scores, end);
    end += h.scores.length;
  }
  return { scores, moments: at.length, letters: heard.map(h => h.letters ?? '').join(' '), at };
}

/** One channel at the speed the models need */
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
  /** What exactly was different in each word, when that is clear */
  slips: Slip[][];
  hasVowels: boolean;
  /** Only the small model could run on this phone */
  isSimple: boolean;
  /** Where each word is in the recording, in samples */
  spans: Array<[number, number] | null>;
  sound: Float32Array;
}

/** The big model, unless it was too much for this phone before */
async function hearFull(sound: Float32Array) {
  if (isSmallPhone || Number(read(TRY_KEY)) >= 2) return null;
  write(TRY_KEY, String(Number(read(TRY_KEY) ?? 0) + 1));
  try {
    const heard = await hearSound('full', sound);
    write(TRY_KEY, null);
    return heard;
  } catch (e) {
    if (state.state !== 'ready') {
      write(TRY_KEY, null);
      throw e;
    }
    return null;
  }
}

/** Whether there is nothing but silence or an even noise: the big model "hears" words in that. A voice goes up and down. */
function isSilent(sound: Float32Array): boolean {
  const step = RATE / 10;
  const loud: number[] = [];
  for (let at = 0; at + step <= sound.length; at += step) {
    let sum = 0;
    for (let i = at; i < at + step; i++) sum += sound[i] ** 2;
    loud.push(Math.sqrt(sum / step));
  }
  loud.sort((a, b) => a - b);
  const part = (share: number) => loud[Math.floor(share * (loud.length - 1))];
  return loud.length < 3 || part(1) < 0.0015 || part(0.95) < part(0.1) * 1.5;
}

export async function checkSound(sound: Float32Array, words: string[]): Promise<Check> {
  if (isSilent(sound)) {
    return { result: 'quiet', marks: words.map(() => 'missed'), slips: words.map(() => []), hasVowels: false, isSimple: false, spans: words.map(() => null), sound };
  }
  const full = await hearFull(sound);
  const vocal = await hearSound('vocal', sound);
  const found = full && findWords(words, { ...full, signs: FULL });
  const byVowels = findWords(words, { ...vocal, signs: VOCAL });
  const { words: judged, hasVowels } = judgeWords(found, byVowels);
  let marks = judged.map(w => w.mark);
  if (!full) {
    // The small model alone doubts too much in ordinary voices, so only its letters are compared, as a whole
    const shares = wordShares(words, vocal.letters ?? '');
    marks = shares.map((s, i) => (s < 0.3 ? 'missed' : s < 0.6 || judged[i].slips.some(x => x.kind === 'vowel') ? 'unsure' : 'heard'));
  }
  const at = (full ?? vocal).at;
  const heardWords = marks.filter(m => m !== 'missed').length;
  // Nothing but silence, or words that are not in these ayahs
  const isQuiet = (vocal.letters ?? '').replace(/ /g, '').length < 2 && heardWords === 0;
  return {
    result: isQuiet ? 'quiet' : heardWords < words.length * 0.3 ? 'other' : 'checked',
    marks,
    slips: judged.map(w => (full ? w.slips : w.slips.filter(s => s.kind === 'vowel'))),
    hasVowels,
    isSimple: !full,
    spans: judged.map(({ from, to }) => (from === null || to === null ? null : [at[from], (at[to + 1] ?? sound.length) as number])),
    sound
  };
}

export async function checkRecitation(file: Blob, words: string[]): Promise<Check> {
  return checkSound(await decode(await file.arrayBuffer()), words);
}

/** A part of the recording as a sound file: recordings of a browser cannot be started in the middle */
export function clip(sound: Float32Array, [from, to]: [number, number]): Blob {
  // A little before and after, so that no letter is cut off
  const part = sound.subarray(Math.max(0, Math.round(from - 0.12 * RATE)), Math.min(sound.length, Math.round(to + 0.15 * RATE)));
  const view = new DataView(new ArrayBuffer(44 + part.length * 2));
  const text = (at: number, s: string) => [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, 'RIFF');
  view.setUint32(4, 36 + part.length * 2, true);
  text(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, 'data');
  view.setUint32(40, part.length * 2, true);
  part.forEach((x, i) => view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, x)) * 0x7fff, true));
  return new Blob([view.buffer], { type: 'audio/wav' });
}
