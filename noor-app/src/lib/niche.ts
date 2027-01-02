/*
 * The outline of a mihrab as the way of the day: Fajr at the foot on the left, sunrise where the arch begins, Dhuhr at its point, down
 * again to Maghrib, and the night along the floor back to Fajr. Everything is in percent of the width and the height.
 */

export interface Point {
  x: number;
  y: number;
}

const LEFT = 4;
const SPRING = 54;
const FLOOR = 97;
const CORNER = { x: 5, y: 7 };
/** How much wider than high it is drawn, about. Only for even steps along the line. */
const WIDE = 1.35;

const cubic = (a: Point, b: Point, c: Point, d: Point, n: number): Point[] =>
  Array.from({ length: n }, (_, i) => {
    const t = (i + 1) / n;
    const [p, q, r, s] = [(1 - t) ** 3, 3 * (1 - t) ** 2 * t, 3 * (1 - t) * t * t, t ** 3];
    return { x: p * a.x + q * b.x + r * c.x + s * d.x, y: p * a.y + q * b.y + r * c.y + s * d.y };
  });
const mirrored = ({ x, y }: Point): Point => ({ x: 100 - x, y });

const foot = { x: LEFT, y: 86 };
const spring = { x: LEFT, y: SPRING };
const shoulder = { x: 36, y: 15 };
const top = { x: 50, y: 1 };
/** A full shoulder, and then the point */
const up = [foot, spring, ...cubic(spring, { x: LEFT, y: 31 }, { x: 15, y: 19 }, shoulder, 45), ...cubic(shoulder, { x: 43, y: 13.6 }, { x: 47.5, y: 9 }, top, 20)];
const corner = cubic({ x: LEFT, y: FLOOR - CORNER.y }, { x: LEFT, y: FLOOR }, { x: LEFT, y: FLOOR }, { x: LEFT + CORNER.x, y: FLOOR }, 10);
const around: Point[] = [
  ...up, ...up.slice(0, -1).reverse().map(mirrored),
  { x: 100 - LEFT, y: FLOOR - CORNER.y }, ...corner.map(mirrored), ...[...corner].reverse(), { x: LEFT, y: FLOOR - CORNER.y }, foot
];

const lengths = around.reduce<number[]>((all, p, i) => {
  const before = around[i - 1];
  return [...all, before ? all[i - 1] + Math.hypot((p.x - before.x) * WIDE, p.y - before.y) : 0];
}, []);
/** Once around */
export const AROUND = lengths.at(-1)!;
const wrap = (s: number) => ((s % AROUND) + AROUND) % AROUND;

export function pointAt(s: number): Point {
  const at = wrap(s);
  const i = Math.max(1, lengths.findIndex(l => l >= at));
  const part = (at - lengths[i - 1]) / (lengths[i] - lengths[i - 1] || 1);
  const [a, b] = [around[i - 1], around[i]];
  return { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
}

const write = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${p.x.toFixed(2)} ${p.y.toFixed(2)}`).join('');
export const OUTLINE = `${write(around)}Z`;

/** The line from one place to another, forwards */
export function lineBetween(from: number, to: number): string {
  const end = to < from ? to + AROUND : to;
  const inside = [0, AROUND].flatMap(turn => lengths.map((l, i) => ({ l: l + turn, p: around[i] }))).filter(({ l }) => l > from && l < end).map(({ p }) => p);
  return write([pointAt(from), ...inside, pointAt(end)]);
}

/** Fajr, sunrise, Dhuhr, Asr, Maghrib, Isha, and Fajr again */
const apex = lengths[up.length - 1];
const rise = lengths[1];
export const STOPS = [0, rise, apex, apex + (apex - rise) * 0.56, 2 * apex - rise, 2 * apex, AROUND];

/** Between times and places on the line. times: seven, for the seven stops */
export function placeOf(time: number, times: number[]): number {
  const i = Math.max(0, Math.min(5, times.findLastIndex(t => t <= time)));
  return STOPS[i] + ((time - times[i]) / (times[i + 1] - times[i])) * (STOPS[i + 1] - STOPS[i]);
}
export function timeOf(s: number, times: number[]): number {
  const at = wrap(s);
  const i = Math.max(0, Math.min(5, STOPS.findLastIndex(l => l <= at)));
  return times[i] + ((at - STOPS[i]) / (STOPS[i + 1] - STOPS[i])) * (times[i + 1] - times[i]);
}

/** The place on the line nearest to a finger, not far from where it was: so it never jumps over to the other side */
export function nearest(x: number, y: number, near: number, width: number, height: number, reach = AROUND * 0.14): { s: number; far: number } {
  let best = { s: near, far: Infinity };
  for (let s = near - reach; s <= near + reach; s += 0.8) {
    const p = pointAt(s);
    const far = Math.hypot(((p.x - x) / 100) * width, ((p.y - y) / 100) * height);
    if (far < best.far) best = { s, far };
  }
  return { s: wrap(best.s), far: best.far };
}
/** The shorter way round */
export const wayBetween = (from: number, to: number) => {
  const d = wrap(to - from);
  return d > AROUND / 2 ? d - AROUND : d;
};
