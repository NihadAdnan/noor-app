import { useSyncExternalStore } from 'react';
import { surahMeta } from './quranApi';

/*
 * Memorizing the Quran. Everything stays on this phone, no login is needed.
 *
 * What is memorized is kept in portions of a few ayahs. Each portion has a day on which it is revised next,
 * and the time between two revisions grows as long as it goes well: 1, 3, 7, 15, 30 days.
 */

export type Speed = 'slow' | 'normal';
export type Rating = 'easy' | 'slips' | 'forgot';

export interface Plan {
  by: 'surah' | 'juz';
  n: number;
  /** Surah by surah from the end, as most people learn juz 30 */
  fromEnd: boolean;
  /** New ayahs a day */
  day: number;
}

export interface Portion {
  surah: number;
  from: number;
  to: number;
  /** YYYY-MM-DD */
  due: string;
  gap: number;
  /** Words that went wrong last time, as "ayah:word" */
  weak?: string[];
}

interface HifzState {
  plan: Plan | null;
  portions: Portion[];
  /** What was done on a day; it starts again the next day */
  today: { day: string; learned: number; revised: number };
  speed: Speed;
}

export type HifzView =
  | { page: 'home' }
  /** juz: begin the plan with this one */
  | { page: 'plan'; juz?: number }
  | { page: 'progress'; by?: 'surah' | 'juz'; list?: number }
  | { page: 'juz'; juz: number }
  | { page: 'surah'; surah: number }
  | { page: 'learn'; surah: number; ayah: number }
  | { page: 'revise'; surah: number; from: number; to: number };

/* ---------------------------------------------------------------- days */

const dayOf = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
export const todayKey = () => dayOf(new Date());
export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayOf(new Date(y, m - 1, d + n));
}

/* --------------------------------------------------------------- store */

const KEY = 'noor_hifz_v1';
const EMPTY: HifzState = { plan: null, portions: [], today: { day: '', learned: 0, revised: 0 }, speed: 'normal' };

function read(): HifzState {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Partial<HifzState> | null;
    return saved && Array.isArray(saved.portions) && saved.today !== null ? { ...EMPTY, ...saved } : EMPTY;
  } catch {
    return EMPTY;
  }
}

let state = read();
const listeners = new Set<() => void>();

function save(next: HifzState) {
  state = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* a full or private storage: it lasts until the app closes */ }
  listeners.forEach(tell => tell());
}

export function useHifz(): HifzState {
  return useSyncExternalStore(
    tell => {
      listeners.add(tell);
      return () => listeners.delete(tell);
    },
    () => state
  );
}

const doneToday = () => (state.today.day === todayKey() ? state.today : { day: todayKey(), learned: 0, revised: 0 });

/* --------------------------------------------------------------- Quran */

/** The first ayah of each juz */
const JUZ_STARTS = [
  [1, 1], [2, 142], [2, 253], [3, 93], [4, 24], [4, 148], [5, 82], [6, 111], [7, 88], [8, 41], [9, 93], [11, 6], [12, 53], [15, 1], [17, 1],
  [18, 75], [21, 1], [23, 1], [25, 21], [27, 56], [29, 46], [33, 31], [36, 28], [39, 32], [41, 47], [46, 1], [51, 31], [58, 1], [67, 1], [78, 1]
];

export interface Span {
  surah: number;
  from: number;
  to: number;
}

const lengthOf = (surah: number) => surahMeta(surah)?.numberOfAyahs ?? 0;

/** The surahs of a juz, with the ayahs that belong to it */
export function juzSpans(juz: number): Span[] {
  const [surah, ayah] = JUZ_STARTS[juz - 1];
  const [endSurah, endAyah] = JUZ_STARTS[juz] ?? [115, 1];
  const spans: Span[] = [];
  for (let s = surah; s <= Math.min(114, endSurah); s++) {
    const from = s === surah ? ayah : 1;
    const to = s === endSurah ? endAyah - 1 : lengthOf(s);
    if (to >= from) spans.push({ surah: s, from, to });
  }
  return spans;
}

export function planSpans(plan: Pick<Plan, 'by' | 'n' | 'fromEnd'>): Span[] {
  if (plan.by === 'surah') return [{ surah: plan.n, from: 1, to: lengthOf(plan.n) }];
  const spans = juzSpans(plan.n);
  return plan.fromEnd ? spans.reverse() : spans;
}

export const countAyahs = (spans: Span[]) => spans.reduce((n, s) => n + s.to - s.from + 1, 0);

/* ------------------------------------------------------------ progress */

/** How many ayahs of this part are memorized */
export function knownIn(portions: Portion[], { surah, from, to }: Span): number {
  return portions.reduce((n, p) => (p.surah === surah ? n + Math.max(0, Math.min(to, p.to) - Math.max(from, p.from) + 1) : n), 0);
}
export const isKnown = (portions: Portion[], surah: number, ayah: number) => knownIn(portions, { surah, from: ayah, to: ayah }) > 0;

export const knownSurahs = (portions: Portion[]) =>
  [...new Set(portions.map(p => p.surah))].filter(s => knownIn(portions, { surah: s, from: 1, to: lengthOf(s) }) === lengthOf(s)).length;

/** The next ayahs of the plan that are not memorized yet */
export function nextAyahs(hifz: Pick<HifzState, 'plan' | 'portions'>, count: number): Array<{ surah: number; ayah: number }> {
  const found: Array<{ surah: number; ayah: number }> = [];
  if (!hifz.plan) return found;
  for (const { surah, from, to } of planSpans(hifz.plan)) {
    for (let ayah = from; ayah <= to && found.length < count; ayah++) if (!isKnown(hifz.portions, surah, ayah)) found.push({ surah, ayah });
    if (found.length >= count) break;
  }
  return found;
}

export interface Today {
  /** Learned a short time ago, or forgotten: revised first */
  recent: Portion[];
  /** New ayahs that are left today */
  fresh: Array<{ surah: number; ayah: number }>;
  /** Memorized longer ago */
  old: Portion[];
  learned: number;
  revised: number;
}

export function todaysWork(hifz: HifzState): Today {
  const day = todayKey();
  const { learned, revised } = hifz.today.day === day ? hifz.today : { learned: 0, revised: 0 };
  const due = hifz.portions.filter(p => p.due <= day).sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  return {
    recent: due.filter(p => p.gap <= 3),
    fresh: nextAyahs(hifz, Math.max(0, (hifz.plan?.day ?? 0) - learned)),
    old: due.filter(p => p.gap > 3),
    learned,
    revised
  };
}

/* ------------------------------------------------------------- changes */

/** A portion stays short enough to be recited in one go */
const MOST_AYAHS = 10;

export const setPlan = (plan: Plan) => save({ ...state, plan });
export const setSpeed = (speed: Speed) => save({ ...state, speed });

export function markLearned(surah: number, ayah: number) {
  if (isKnown(state.portions, surah, ayah)) return;
  const tomorrow = addDays(todayKey(), 1);
  // Today's ayahs of one surah are revised together
  const open = state.portions.find(p => p.surah === surah && p.to === ayah - 1 && p.gap === 1 && p.due === tomorrow && p.to - p.from + 1 < MOST_AYAHS);
  const portions = open
    ? state.portions.map(p => (p === open ? { ...p, to: ayah } : p))
    : [...state.portions, { surah, from: ayah, to: ayah, due: tomorrow, gap: 1 }];
  const done = doneToday();
  save({ ...state, portions, today: { ...done, learned: done.learned + 1 } });
}

/** Days until the next revision */
export const nextGap = (gap: number, rating: Rating): number =>
  rating === 'forgot' ? 1 : rating === 'slips' ? 2 : gap < 3 ? 3 : gap < 7 ? 7 : gap < 15 ? 15 : 30;

/** Neighbours that are revised on the same day become one portion again */
function joined(portions: Portion[]): Portion[] {
  const out: Portion[] = [];
  for (const p of [...portions].sort((a, b) => a.surah - b.surah || a.from - b.from)) {
    const last = out.at(-1);
    if (last && last.surah === p.surah && last.to + 1 === p.from && last.due === p.due && last.gap === p.gap && p.to - last.from < MOST_AYAHS) {
      out[out.length - 1] = { ...last, to: p.to, weak: [...(last.weak ?? []), ...(p.weak ?? [])] };
    } else out.push(p);
  }
  return out;
}

export function rate({ surah, from, to }: Span, rating: Rating, weak: string[]) {
  const done = doneToday();
  const portions = state.portions.map(p => {
    if (p.surah !== surah || p.from !== from || p.to !== to) return p;
    const gap = nextGap(p.gap, rating);
    return { surah, from, to, gap, due: addDays(todayKey(), gap), ...(weak.length > 0 && { weak }) };
  });
  save({ ...state, portions: joined(portions), today: { ...done, revised: done.revised + 1 } });
}

/** For what somebody knew before. The first revisions are spread, a few a day, so that they do not all come at once. */
export function markKnown({ surah, from, to }: Span) {
  const day = todayKey();
  const load = new Map<string, number>();
  for (const p of state.portions) load.set(p.due, (load.get(p.due) ?? 0) + 1);
  const added: Portion[] = [];
  let start = 0;
  for (let ayah = from; ayah <= to + 1; ayah++) {
    const open = ayah <= to && !isKnown(state.portions, surah, ayah);
    if (open && !start) start = ayah;
    if (start && (!open || ayah - start === MOST_AYAHS)) {
      let due = addDays(day, 1);
      while ((load.get(due) ?? 0) >= 3) due = addDays(due, 1);
      load.set(due, (load.get(due) ?? 0) + 1);
      added.push({ surah, from: start, to: ayah - 1, due, gap: 7 });
      start = open ? ayah : 0;
    }
  }
  save({ ...state, portions: [...state.portions, ...added] });
}

export const forgetSurah = (surah: number) => save({ ...state, portions: state.portions.filter(p => p.surah !== surah) });

/* ---------------------------------------------------------- recitation */

export const HIFZ_RECITER = 'alafasy';
/** Normal is the reciter's own pace. Slow is the same recitation at two thirds of that pace. */
export const RATE: Record<Speed, number> = { normal: 1, slow: 0.67 };

/** As it is now, also for a recitation that began before it was changed */
export const rateNow = () => RATE[state.speed];

let times: Promise<number[][][]> | undefined;
/** For each ayah: where each word starts, and where the last one ends, in milliseconds. Empty for a few ayahs whose times are not known. */
export async function wordTimes(surah: number): Promise<number[][]> {
  times ??= fetch('./quran/times.json').then(res => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json() as Promise<number[][][]>;
  });
  times.catch(() => (times = undefined));
  return (await times)[surah - 1].map(steps => {
    let at = 0;
    return steps.map(step => (at += step * 10));
  });
}

export const wordAudioUrl = (surah: number, ayah: number, word: number) =>
  `https://audio.qurancdn.com/wbw/${[surah, ayah, word].map(n => String(n).padStart(3, '0')).join('_')}.mp3`;

const meanings = new Map<string, Promise<string[]>>();
/** The meaning of each word, from quran.com. Only a help: without internet the sheet does without. */
export function wordMeanings(surah: number, ayah: number, lang: 'en' | 'bn'): Promise<string[]> {
  const key = `${surah}:${ayah}:${lang}`;
  const hit = meanings.get(key);
  if (hit) return hit;
  const load = fetch(`https://api.quran.com/api/v4/verses/by_key/${surah}:${ayah}?words=true&language=${lang}`).then(async res => {
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { verse } = (await res.json()) as { verse: { words: Array<{ char_type_name: string; translation?: { text?: string } }> } };
    return verse.words.filter(w => w.char_type_name === 'word').map(w => (w.translation?.text ?? '').replace(/["“”]/g, '').trim());
  });
  meanings.set(key, load);
  load.catch(() => meanings.delete(key));
  return load;
}
