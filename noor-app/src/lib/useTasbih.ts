import { useEffect, useState } from 'react';
import { TASBIH_PRESETS } from '../data/islamicData';
import type { TasbihPreset } from '../types';

/*
 * One counter for the whole app: App owns it, and both the Today card and the Tasbih page use it,
 * so a count started in one place continues in the other.
 */

const COUNT_KEY = 'noor_tasbih_v1';
const STATE_KEY = 'noor_tasbih_state_v1';

/** After every obligatory prayer: 33, 33 and 34 (Muslim 596a). */
export const PRAYER_SET: Array<{ preset: TasbihPreset; goal: number }> = [
  { preset: TASBIH_PRESETS[0], goal: 33 },
  { preset: TASBIH_PRESETS[1], goal: 33 },
  { preset: TASBIH_PRESETS[2], goal: 34 }
];

interface TasbihState {
  count: number;
  total: number;
  presetId: string;
  /** 0 = no goal */
  goal: number;
  /** Step of the after-prayer set, or null when counting a single dhikr */
  step: number | null;
  /** When the after-prayer set was last completed (ms) */
  setDoneAt: number;
  /** Counts per day, for the last week */
  days: Record<string, number>;
}

function dayKey(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const lastWeek = () => [0, 1, 2, 3, 4, 5, 6].map(dayKey);

function load(): TasbihState {
  const fresh: TasbihState = {
    count: 0,
    total: 0,
    presetId: TASBIH_PRESETS[0].id,
    goal: TASBIH_PRESETS[0].defaultGoal,
    step: null,
    setDoneAt: 0,
    days: {}
  };
  try {
    // The count and lifetime total keep their original key, so nobody loses them in the update
    const saved: TasbihState = {
      ...fresh,
      ...JSON.parse(localStorage.getItem(STATE_KEY) ?? '{}'),
      ...JSON.parse(localStorage.getItem(COUNT_KEY) ?? '{}')
    };
    return TASBIH_PRESETS.some(p => p.id === saved.presetId) ? saved : { ...fresh, total: saved.total };
  } catch {
    return fresh;
  }
}

export function useTasbih(onToast: (msg: string) => void) {
  const [state, setState] = useState<TasbihState>(load);
  const { count, goal, step } = state;
  const preset = TASBIH_PRESETS.find(p => p.id === state.presetId) ?? TASBIH_PRESETS[0];

  useEffect(() => {
    const { count: savedCount, total, ...rest } = state;
    try {
      localStorage.setItem(COUNT_KEY, JSON.stringify({ count: savedCount, total }));
      localStorage.setItem(STATE_KEY, JSON.stringify(rest));
    } catch { /* ignore */ }
  }, [state]);

  const week = lastWeek();
  const isDone = goal > 0 && count >= goal;

  const confirmReset = (what: string) =>
    count === 0 || isDone || window.confirm(`${what} Your current count of ${count} will be reset (your totals are kept).`);

  const tap = () => {
    const next = isDone ? 1 : count + 1;
    const reached = goal > 0 && next === goal;
    const days = Object.fromEntries(week.filter(d => state.days[d]).map(d => [d, state.days[d]]));
    days[week[0]] = (days[week[0]] ?? 0) + 1;
    const counted = { ...state, count: next, total: state.total + 1, days };

    if (step !== null && reached) {
      const following = PRAYER_SET[step + 1];
      if (following) {
        setState({ ...counted, count: 0, presetId: following.preset.id, goal: following.goal, step: step + 1 });
        onToast(`Now ${following.preset.label} × ${following.goal}`);
      } else {
        setState({ ...counted, step: null, setDoneAt: Date.now() });
        onToast('After-prayer tasbih complete, alhamdulillah');
      }
    } else {
      setState(counted);
      if (reached) onToast(`MashaAllah! Completed ${goal} × ${preset.label}`);
    }
    if ('vibrate' in navigator) navigator.vibrate(reached ? [40, 60, 40] : 18);
  };

  const choose = (id: string) => {
    if (id === preset.id && step === null) return;
    const chosen = TASBIH_PRESETS.find(p => p.id === id);
    if (!chosen || !confirmReset(`Start ${chosen.label}?`)) return;
    setState(prev => ({ ...prev, count: 0, presetId: id, goal: chosen.defaultGoal, step: null }));
  };

  /** Returns false when the user chose to keep the current count. */
  const startSet = (): boolean => {
    if (!confirmReset('Start the after-prayer tasbih?')) return false;
    const [first] = PRAYER_SET;
    setState(prev => ({ ...prev, count: 0, presetId: first.preset.id, goal: first.goal, step: 0 }));
    return true;
  };

  const reset = () => {
    if (count > 0 && confirmReset('Reset?')) setState(prev => ({ ...prev, count: 0 }));
  };

  return {
    count,
    total: state.total,
    goal,
    step,
    preset,
    isDone,
    setDoneAt: state.setDoneAt,
    /** 0–1; without a goal the ring fills once every 33 */
    progress: goal === 0 ? (count % 33) / 33 : Math.min(1, count / goal),
    today: state.days[week[0]] ?? 0,
    weekTotal: week.reduce((sum, d) => sum + (state.days[d] ?? 0), 0),
    tap,
    choose,
    startSet,
    reset,
    setGoal: (next: number) => setState(prev => ({ ...prev, goal: next }))
  };
}

export type Tasbih = ReturnType<typeof useTasbih>;
