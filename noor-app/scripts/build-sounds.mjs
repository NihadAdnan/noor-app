/**
 * Makes every sound of the app: node scripts/build-sounds.mjs
 * They are drawn from plain sine waves here, so they are our own and need no licence. Soft wooden
 * taps on purpose: no bells and no melodies.
 *
 * Output: android/app/src/main/res/raw/*.wav (the web version loads the same files).
 */
import { mkdirSync, writeFileSync } from 'node:fs';

const OUT = new URL('../android/app/src/main/res/raw/', import.meta.url);
const RATE = 32000;

/**
 * One tap on wood: a low tone that fades quickly, with a much shorter higher one on top.
 * at and fade in seconds, attack in seconds (long = no tap, the tone swells up instead)
 */
const tap = (at, freq, level, fade, attack = 0.004) => ({ at, freq, level, fade, attack });

function render(seconds, peak, notes) {
  const data = new Float64Array(Math.round(seconds * RATE));
  for (const { at, freq, level, fade, attack } of notes) {
    for (let i = Math.round(at * RATE); i < data.length; i++) {
      const t = i / RATE - at;
      const start = t < attack ? 0.5 - 0.5 * Math.cos((Math.PI * t) / attack) : 1;
      const wave =
        Math.sin(2 * Math.PI * freq * t) * Math.exp(-t / fade) +
        0.22 * Math.sin(2 * Math.PI * freq * 2 * t) * Math.exp(-t / (fade * 0.5)) +
        0.16 * Math.sin(2 * Math.PI * freq * 3.93 * t) * Math.exp(-t / (fade * 0.14));
      data[i] += level * start * wave;
    }
  }
  const loudest = data.reduce((max, v) => Math.max(max, Math.abs(v)), 0);
  const end = 0.03 * RATE;
  // The last moment fades to nothing, otherwise the cut can be heard as a click
  return data.map((v, i) => (v / loudest) * peak * Math.min(1, (data.length - 1 - i) / end));
}

function wav(samples) {
  const file = Buffer.alloc(44 + samples.length * 2);
  file.write('RIFF', 0);
  file.writeUInt32LE(36 + samples.length * 2, 4);
  file.write('WAVEfmt ', 8);
  file.writeUInt32LE(16, 16);
  file.writeUInt16LE(1, 20); // PCM
  file.writeUInt16LE(1, 22); // mono
  file.writeUInt32LE(RATE, 24);
  file.writeUInt32LE(RATE * 2, 28);
  file.writeUInt16LE(2, 32);
  file.writeUInt16LE(16, 34);
  file.write('data', 36);
  file.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((v, i) => file.writeInt16LE(Math.round(v * 32767), 44 + i * 2));
  return file;
}

const D4 = 293.66, E4 = 329.63, A4 = 440, B4 = 493.88, D5 = 587.33, E5 = 659.26, A5 = 880;

const SOUNDS = {
  // Notifications
  alert_prayer: [2.6, 0.8, [
    tap(0, D4, 1, 0.55), tap(0.24, A4, 0.95, 0.6), tap(0.48, D5, 1, 0.8),
    tap(1.05, A4, 0.6, 0.6), tap(1.29, D5, 0.75, 0.7)
  ]],
  alert_forbidden: [1.5, 0.6, [tap(0, A4, 1, 0.35), tap(0.28, E4, 1, 0.5)]],
  alert_tahajjud: [3, 0.34, [tap(0, D4, 1, 0.9, 0.35), tap(0.7, A4, 0.7, 0.9, 0.35)]],
  // Taps in the app
  ui_bead: [0.09, 0.4, [tap(0, 740, 1, 0.014, 0.001)]],
  ui_mark: [0.26, 0.42, [tap(0, A4, 0.7, 0.05, 0.002), tap(0.06, E5, 1, 0.07, 0.002)]],
  ui_unmark: [0.22, 0.32, [tap(0, B4, 0.8, 0.04, 0.002), tap(0.06, E4, 1, 0.06, 0.002)]],
  ui_goal: [0.6, 0.5, [tap(0, A4, 0.9, 0.12, 0.002), tap(0.11, D5, 1, 0.18, 0.002)]],
  ui_complete: [1.1, 0.55, [
    tap(0, D4, 0.8, 0.16, 0.002), tap(0.12, A4, 0.9, 0.18, 0.002),
    tap(0.24, D5, 1, 0.22, 0.002), tap(0.4, A5, 0.45, 0.26, 0.002)
  ]],
  ui_error: [0.32, 0.4, [tap(0, 220, 1, 0.06, 0.003), tap(0.13, 196, 1, 0.08, 0.003)]]
};

mkdirSync(OUT, { recursive: true });
for (const [name, args] of Object.entries(SOUNDS)) {
  const file = wav(render(...args));
  writeFileSync(new URL(`${name}.wav`, OUT), file);
  console.log(name, `${(file.length / 1024).toFixed(0)} KB`);
}
