import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import type { Sounds } from './reciteCheck';
import { readLetters } from './reciteScore';

/*
 * Listens to a recitation, in the background so that the page stays smooth. Everything happens on this phone.
 * Both models read 80 bands of pitch for every hundredth of a second: the small one as Whisper does, the big one as NeMo does.
 */

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = { wasm: wasmUrl };

const FFT = 400;
const HOP = 160;
const BINS = FFT / 2 + 1;
const BANDS = 80;

const toMel = (hz: number) => (hz >= 1000 ? 15 + Math.log(hz / 1000) * (27 / Math.log(6.4)) : (3 * hz) / 200);
const toHz = (mel: number) => (mel >= 15 ? 1000 * Math.exp((Math.log(6.4) / 27) * (mel - 15)) : (200 * mel) / 3);
const edges = Array.from({ length: BANDS + 2 }, (_, i) => toHz((toMel(8000) * i) / (BANDS + 1)));
const bandsFor = (bins: number) =>
  Array.from({ length: BANDS }, (_, b) => {
    const [low, mid, high] = [edges[b], edges[b + 1], edges[b + 2]];
    return Array.from({ length: bins }, (_, k) => {
      const hz = (k * 8000) / (bins - 1);
      return Math.max(0, Math.min((hz - low) / (mid - low), (high - hz) / (high - mid))) * (2 / (high - low));
    }).map((weight, k) => [k, weight] as const).filter(([, weight]) => weight > 0);
  });
const bands = bandsFor(BINS);
const hann = Float32Array.from({ length: FFT }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / FFT));
const cos = Float32Array.from({ length: FFT }, (_, i) => Math.cos((2 * Math.PI * i) / FFT));
const sin = Float32Array.from({ length: FFT }, (_, i) => Math.sin((2 * Math.PI * i) / FFT));

function logMel(sound: Float32Array): { mel: Float32Array; frames: number } {
  const pad = FFT / 2;
  const last = sound.length - 1;
  const at = (i: number) => sound[i < 0 ? Math.min(last, -i) : i > last ? Math.max(0, 2 * last - i) : i];
  const frames = Math.floor(sound.length / HOP);
  const mel = new Float32Array(BANDS * frames);
  const even = new Float32Array(BINS);
  const odd = new Float32Array(BINS);
  const power = new Float32Array(BINS);
  let top = -Infinity;
  for (let f = 0; f < frames; f++) {
    const start = f * HOP - pad;
    // The two halves of the frame are folded together: half the work
    const x0 = at(start) * hann[0];
    const xm = at(start + pad) * hann[pad];
    for (let i = 1; i < pad; i++) {
      const a = at(start + i) * hann[i];
      const b = at(start + FFT - i) * hann[FFT - i];
      even[i] = a + b;
      odd[i] = a - b;
    }
    for (let k = 0; k < BINS; k++) {
      let re = x0 + (k % 2 ? -xm : xm);
      let im = 0;
      for (let i = 1, p = k; i < pad; i++, p += k) {
        if (p >= FFT) p -= FFT;
        re += even[i] * cos[p];
        im += odd[i] * sin[p];
      }
      power[k] = re * re + im * im;
    }
    for (let b = 0; b < BANDS; b++) {
      let sum = 0;
      for (const [k, weight] of bands[b]) sum += weight * power[k];
      const value = Math.log10(Math.max(sum, 1e-10));
      mel[b * frames + f] = value;
      if (value > top) top = value;
    }
  }
  for (let i = 0; i < mel.length; i++) mel[i] = (Math.max(mel[i], top - 8) + 4) / 4;
  return { mel, frames };
}

/* ------------------------------------------------------------ the input of the big model */

const BIG = 512;
const BIG_BINS = BIG / 2 + 1;
const bigBands = bandsFor(BIG_BINS);
const window400 = Float32Array.from({ length: FFT }, (_, i) => 0.5 - 0.5 * Math.cos((2 * Math.PI * i) / (FFT - 1)));
const turnRe = Float64Array.from({ length: BIG }, (_, i) => Math.cos((2 * Math.PI * i) / BIG));
const turnIm = Float64Array.from({ length: BIG }, (_, i) => -Math.sin((2 * Math.PI * i) / BIG));

/** In place, 512 points */
function fft(re: Float64Array, im: Float64Array) {
  for (let i = 1, j = 0; i < BIG; i++) {
    let bit = BIG >> 1;
    for (; j & bit; bit >>= 1) j ^= bit;
    j ^= bit;
    if (i < j) {
      [re[i], re[j]] = [re[j], re[i]];
      [im[i], im[j]] = [im[j], im[i]];
    }
  }
  for (let size = 2; size <= BIG; size <<= 1) {
    const half = size >> 1;
    const step = BIG / size;
    for (let i = 0; i < BIG; i += size) {
      for (let k = 0; k < half; k++) {
        const [a, b] = [i + k, i + k + half];
        const [c, d] = [turnRe[k * step], turnIm[k * step]];
        const x = re[b] * c - im[b] * d;
        const y = re[b] * d + im[b] * c;
        re[b] = re[a] - x;
        im[b] = im[a] - y;
        re[a] += x;
        im[a] += y;
      }
    }
  }
}

/** Each band is brought to the same middle and spread, so that the loudness of the phone does not matter */
function evenMel(sound: Float32Array): { mel: Float32Array; frames: number; used: number } {
  const used = Math.floor(sound.length / HOP);
  const frames = used + 1;
  const mel = new Float32Array(BANDS * frames);
  const re = new Float64Array(BIG);
  const im = new Float64Array(BIG);
  const power = new Float64Array(BIG_BINS);
  // The high tones are raised a little: every sample minus 0.97 of the one before
  const at = (i: number) => (i < 0 || i >= sound.length ? 0 : i === 0 ? sound[0] : sound[i] - 0.97 * sound[i - 1]);
  const pad = (BIG - FFT) / 2;
  for (let f = 0; f < used; f++) {
    re.fill(0);
    im.fill(0);
    const start = f * HOP - BIG / 2 + pad;
    for (let i = 0; i < FFT; i++) re[pad + i] = at(start + i) * window400[i];
    fft(re, im);
    for (let k = 0; k < BIG_BINS; k++) power[k] = re[k] ** 2 + im[k] ** 2;
    for (let b = 0; b < BANDS; b++) {
      let sum = 0;
      for (const [k, weight] of bigBands[b]) sum += weight * power[k];
      mel[b * frames + f] = Math.log(sum + 2 ** -24);
    }
  }
  for (let b = 0; b < BANDS; b++) {
    const row = mel.subarray(b * frames, b * frames + used);
    const mean = row.reduce((sum, x) => sum + x, 0) / used;
    const spread = Math.sqrt(row.reduce((sum, x) => sum + (x - mean) ** 2, 0) / Math.max(1, used - 1)) + 1e-5;
    row.forEach((x, i) => (row[i] = (x - mean) / spread));
  }
  return { mel, frames, used };
}

/** Logarithms of how likely each sign is */
function toLogs(raw: Float32Array, size: number): Float32Array {
  const out = new Float32Array(raw.length);
  for (let at = 0; at < raw.length; at += size) {
    let top = -Infinity;
    for (let c = 0; c < size; c++) top = Math.max(top, raw[at + c]);
    let sum = 0;
    for (let c = 0; c < size; c++) sum += Math.exp(raw[at + c] - top);
    const all = top + Math.log(sum);
    for (let c = 0; c < size; c++) out[at + c] = raw[at + c] - all;
  }
  return out;
}

const sessions: Partial<Record<'full' | 'vocal', Promise<ort.InferenceSession>>> = {};

export type Job = { id: number; which: 'full' | 'vocal'; model?: ArrayBuffer; sound: Float32Array };

self.onmessage = async ({ data }: MessageEvent<Job>) => {
  const { id, which, model, sound } = data;
  try {
    if (model) sessions[which] = ort.InferenceSession.create(model);
    const run = await sessions[which];
    if (!run) throw new Error('No model');
    let heard: Sounds;
    if (which === 'full') {
      const { mel, frames, used } = evenMel(sound);
      const { log_probs: out } = await run.run({
        features: new ort.Tensor('float32', mel, [1, BANDS, frames]),
        lengths: new ort.Tensor('int64', BigInt64Array.from([BigInt(used)]), [1])
      });
      heard = { scores: Float32Array.from(out.data as Float32Array), moments: out.dims[1] };
    } else {
      const { mel, frames } = logMel(sound);
      const { ctc_logits: letters, harakat_logits: vowels } = await run.run({
        log_mel: new ort.Tensor('float32', mel, [1, BANDS, frames]),
        mel_mask: new ort.Tensor('int64', new BigInt64Array(frames).fill(1n), [1, frames])
      });
      heard = { scores: toLogs(vowels.data as Float32Array, vowels.dims[2]), moments: vowels.dims[1], letters: readLetters(letters.data as Float32Array, letters.dims[1]) };
    }
    self.postMessage({ id, heard }, { transfer: [heard.scores.buffer] });
  } catch (e) {
    delete sessions[which];
    self.postMessage({ id, error: String(e) });
  }
};
