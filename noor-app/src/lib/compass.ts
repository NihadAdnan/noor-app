/*
 * The heading of the phone in a browser, and when it counts as facing the Qibla.
 */

/** Facing the Kaaba itself, as exactly as the compass of a phone can tell. Two limits, so that it does not flicker at the edge. */
export const EXACT_IN = 3;
export const EXACT_OUT = 5;
/**
 * Away from Makkah the direction of the Kaaba is what must be faced, not the building itself: "What is between the east and the
 * west is Qiblah" (Tirmidhi 342, Ibn Majah 1011, said to the people of Madinah, who face south). Scholars measure this as less
 * than 45° to either side, because from there on one faces another side: Dar al-Ifta of Egypt (fatwa 6453), IslamQA (101449).
 */
export const WITHIN_IN = 43;
export const WITHIN_OUT = 45;
/** So near to the Kaaba, the Kaaba itself is to be faced, and the compass helps little */
export const NEAR_KM = 20;

export type Facing = 'exact' | 'within' | 'away';

/** off = degrees to the Kaaba, without a sign */
export function facingAt(off: number, before: Facing | null, isNear: boolean): Facing {
  if (off <= (before === 'exact' ? EXACT_OUT : EXACT_IN)) return 'exact';
  if (isNear) return 'away';
  return off < (before === null || before === 'away' ? WITHIN_IN : WITHIN_OUT) ? 'within' : 'away';
}

export interface Reading {
  /** Degrees from magnetic north to the way the top of the screen points */
  heading: number;
  /** How far it may be wrong, in degrees; null = the phone does not say */
  error: number | null;
}

type Orientation = DeviceOrientationEvent & { webkitCompassHeading?: number; webkitCompassAccuracy?: number };
const RAD = Math.PI / 180;

/** null when the event has no compass in it: most browsers also send angles that count from wherever the phone was first */
export function readingOf(event: Orientation, screenAngle: number): Reading | null {
  const { webkitCompassHeading: ready, webkitCompassAccuracy: accuracy } = event;
  if (typeof ready === 'number' && !Number.isNaN(ready)) {
    // iPhones count from the top of the phone, also while it is held sideways
    if (typeof accuracy === 'number' && accuracy < 0) return null;
    return { heading: (ready + screenAngle + 360) % 360, error: typeof accuracy === 'number' ? accuracy : null };
  }
  if (!(event.absolute || event.type === 'deviceorientationabsolute') || event.alpha === null || event.beta === null || event.gamma === null) return null;
  const [a, b, g] = [event.alpha * RAD, event.beta * RAD, event.gamma * RAD];
  const s = screenAngle * RAD;
  // Where the right side and the top of the phone point, seen from above: [east, north]
  const right = [Math.cos(a) * Math.cos(g) - Math.sin(a) * Math.sin(b) * Math.sin(g), Math.sin(a) * Math.cos(g) + Math.cos(a) * Math.sin(b) * Math.sin(g)];
  const top = [-Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b)];
  // And the back of it. Held up like a picture, the top points to the sky, and only then the back shows the way
  const back = [-(Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g)), -(Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g))];
  const up = [0, 1].map(i => Math.sin(s) * right[i] + Math.cos(s) * top[i]);
  const upright = Math.min(1, Math.max(0, (0.5 - Math.hypot(up[0], up[1])) / 0.3));
  const [east, north] = up.map((v, i) => v + upright * back[i]);
  if (Math.hypot(east, north) < 0.05) return null;
  return { heading: (Math.atan2(east, north) / RAD + 360) % 360, error: null };
}
