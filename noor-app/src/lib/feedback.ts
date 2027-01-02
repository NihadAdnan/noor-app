import { Capacitor, registerPlugin } from '@capacitor/core';

/**
 * Sound and vibration for taps. One call, feedback('mark'), picks both.
 * - Every button gives a light vibration by itself (watchTaps), without a sound.
 * - The places below that mean something have their own feedback, which then replaces the light one.
 * The files are made by scripts/build-sounds.mjs. On Android NoorFeedbackPlugin.java plays them, so
 * they stay quiet when the phone is on silent; a browser plays the same files itself.
 */

export type Feedback =
  | 'tap'
  /** One tasbih count */
  | 'bead'
  /** Something was marked, saved or switched on… */
  | 'mark'
  /** …and undone or switched off */
  | 'unmark'
  /** A goal was reached */
  | 'goal'
  /** The phone now points at the Qibla: the same sound, but only a gentle touch in the hand */
  | 'qibla'
  /** All five prayers, or the whole after-prayer tasbih */
  | 'complete'
  | 'error';

type Haptic = 'tick' | 'click' | 'done' | 'complete' | 'error';
type SoundName = `ui_${Exclude<Feedback, 'tap' | 'qibla'>}` | 'alert_prayer' | 'alert_forbidden' | 'alert_tahajjud';

const FEEDBACK: Record<Feedback, { sound?: SoundName; haptic: Haptic }> = {
  tap: { haptic: 'tick' },
  bead: { sound: 'ui_bead', haptic: 'click' },
  mark: { sound: 'ui_mark', haptic: 'click' },
  unmark: { sound: 'ui_unmark', haptic: 'tick' },
  goal: { sound: 'ui_goal', haptic: 'done' },
  qibla: { sound: 'ui_goal', haptic: 'tick' },
  complete: { sound: 'ui_complete', haptic: 'complete' },
  error: { sound: 'ui_error', haptic: 'error' }
};
const WEB_VIBRATION: Record<Haptic, number | number[]> = {
  tick: 8,
  click: 18,
  done: [40, 60, 40],
  complete: [40, 60, 40, 60, 80],
  error: [70, 70, 70]
};

const NoorFeedback = registerPlugin<{
  play(options: { sound?: SoundName; haptic?: Haptic }): Promise<void>;
  setBars(options: { light: boolean }): Promise<void>;
}>('NoorFeedback');

/** The strips behind the clock and the buttons of an Android phone take the colours of the page */
export function paintBars(theme: 'dark' | 'light'): void {
  if (Capacitor.getPlatform() === 'android') void NoorFeedback.setBars({ light: theme === 'light' }).catch(() => undefined);
}

const FILES = import.meta.glob<string>('../../android/app/src/main/res/raw/*.wav', { query: '?url', import: 'default', eager: true });

let wanted = { sounds: true, vibration: true };
export function setFeedback(next: { sounds: boolean; vibration: boolean }) {
  wanted = next;
}

/** Recitation is never talked over: true while the app plays the Quran */
const isReciting = () => [...document.querySelectorAll('audio')].some(a => !a.paused);

let context: AudioContext | undefined;
const decoded = new Map<SoundName, Promise<AudioBuffer>>();
async function playInBrowser(name: SoundName) {
  context ??= new AudioContext();
  const ctx = context;
  if (ctx.state === 'suspended') await ctx.resume();
  let file = decoded.get(name);
  if (!file) {
    file = fetch(FILES[`../../android/app/src/main/res/raw/${name}.wav`])
      .then(res => res.arrayBuffer())
      .then(data => ctx.decodeAudioData(data));
    decoded.set(name, file);
  }
  const source = new AudioBufferSourceNode(ctx, { buffer: await file });
  source.connect(ctx.destination);
  source.start();
}

function play(sound: SoundName | undefined, haptic: Haptic | undefined) {
  if (!sound && !haptic) return;
  if (Capacitor.getPlatform() === 'android') {
    void NoorFeedback.play({ sound, haptic }).catch(() => undefined);
    return;
  }
  if (haptic && 'vibrate' in navigator) navigator.vibrate(WEB_VIBRATION[haptic]);
  if (sound) playInBrowser(sound).catch(() => undefined);
}

let lastAt = 0;
export function feedback(kind: Feedback) {
  lastAt = performance.now();
  const { sound, haptic } = FEEDBACK[kind];
  play(wanted.sounds && !isReciting() ? sound : undefined, wanted.vibration ? haptic : undefined);
}

/** Lets the user hear a notification sound in the settings. */
export const playAlertSound = (name: Extract<SoundName, `alert_${string}`>) => play(name, undefined);

/** A light vibration for every button that has no feedback of its own. Returns a function that stops it. */
export function watchTaps(): () => void {
  const onClick = (e: MouseEvent) => {
    if (!(e.target instanceof Element) || !e.target.closest('button, select, a, summary')) return;
    const at = performance.now();
    // After the button's own handler has run
    window.setTimeout(() => {
      if (lastAt < at) feedback('tap');
    });
  };
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
}
