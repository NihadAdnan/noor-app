import * as ort from 'onnxruntime-web/wasm';
import wasmUrl from 'onnxruntime-web/ort-wasm-simd-threaded.wasm?url';
import { readLetters } from './reciteScore';

/*
 * Listens to a recitation, in the background so that the page stays smooth. Everything happens on this phone.
 * The model reads the sound as Whisper does: 80 bands of pitch for every hundredth of a second.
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
const bands = Array.from({ length: BANDS }, (_, b) => {
  const [low, mid, high] = [edges[b], edges[b + 1], edges[b + 2]];
  return Array.from({ length: BINS }, (_, k) => {
    const hz = (k * 8000) / (BINS - 1);
    return Math.max(0, Math.min((hz - low) / (mid - low), (high - hz) / (high - mid))) * (2 / (high - low));
  }).map((weight, k) => [k, weight] as const).filter(([, weight]) => weight > 0);
});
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

let session: Promise<ort.InferenceSession> | undefined;

self.onmessage = async ({ data }: MessageEvent<{ id: number; model?: ArrayBuffer; sound: Float32Array }>) => {
  const { id, model, sound } = data;
  try {
    if (model) session = ort.InferenceSession.create(model);
    if (!session) throw new Error('No model');
    const run = await session;
    const { mel, frames } = logMel(sound);
    const out = await run.run({
      log_mel: new ort.Tensor('float32', mel, [1, BANDS, frames]),
      mel_mask: new ort.Tensor('int64', new BigInt64Array(frames).fill(1n), [1, frames])
    });
    const { data: scores, dims } = out.ctc_logits;
    self.postMessage({ id, heard: readLetters(scores as Float32Array, dims[1]) });
  } catch (e) {
    session = undefined;
    self.postMessage({ id, error: String(e) });
  }
};
