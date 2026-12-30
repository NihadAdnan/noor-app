import { useEffect, useRef, useState } from 'react';
import { TASBIH_PRESETS } from '../data/islamicData';
import type { TasbihPreset } from '../types';
import { ask } from './ask';
import { feedback } from './feedback';
import { getLang, t, tr } from './i18n';
import { showOnTasbihWidget, takeWidgetTaps, type WidgetTap } from './widgets';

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

function dayKey(daysAgo: number, from = Date.now()): string {
  const d = new Date(from);
  d.setDate(d.getDate() - daysAgo);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
const lastWeek = () => [0, 1, 2, 3, 4, 5, 6].map(ago => dayKey(ago));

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
    const isCount = (n: unknown) => typeof n === 'number' && Number.isFinite(n) && n >= 0;
    if (!isCount(saved.total)) saved.total = 0;
    if (!saved.days || typeof saved.days !== 'object') saved.days = {};
    const isWhole = TASBIH_PRESETS.some(p => p.id === saved.presetId) && isCount(saved.count) && isCount(saved.goal);
    return isWhole ? saved : { ...fresh, total: saved.total, days: saved.days };
  } catch {
    return fresh;
  }
}

/** The state after one more tap. The tasbih widget counts by the same rules (TasbihStore.java). */
function countOne(state: TasbihState, at: number): TasbihState {
  const { count, goal, step } = state;
  const next = goal > 0 && count >= goal ? 1 : count + 1;
  const day = dayKey(0, at);
  const counted = { ...state, count: next, total: state.total + 1, days: { ...state.days, [day]: (state.days[day] ?? 0) + 1 } };
  if (step === null || next !== goal) return counted;
  const following = PRAYER_SET[step + 1];
  return following
    ? { ...counted, count: 0, presetId: following.preset.id, goal: following.goal, step: step + 1 }
    : { ...counted, step: null, setDoneAt: at };
}

function addWidgetTaps(state: TasbihState, taps: WidgetTap[]): TasbihState {
  let next = state;
  for (const { at, count } of taps) for (let i = 0; i < count; i++) next = countOne(next, at);
  return next;
}

/** onCounted hears about every count, also those made earlier on the home screen widget */
export function useTasbih(onToast: (msg: string) => void, onCounted: (at: number, count: number) => void) {
  const counted = useRef(onCounted);
  useEffect(() => {
    counted.current = onCounted;
  });
  const [state, setState] = useState<TasbihState>(load);
  const { count, goal, step } = state;
  const preset = TASBIH_PRESETS.find(p => p.id === state.presetId) ?? TASBIH_PRESETS[0];
  const lang = getLang();
  const label = tr(preset.label);

  useEffect(() => {
    const { count: savedCount, total, ...rest } = state;
    try {
      localStorage.setItem(COUNT_KEY, JSON.stringify({ count: savedCount, total }));
      localStorage.setItem(STATE_KEY, JSON.stringify(rest));
    } catch { /* ignore */ }
  }, [state]);

  // Android widget: first add what was counted there, then keep it showing the same count as the app
  const [widgetRead, setWidgetRead] = useState(false);
  useEffect(() => {
    const read = () => {
      if (document.visibilityState !== 'visible') return;
      void takeWidgetTaps().then(taps => {
        if (taps.length > 0) setState(prev => addWidgetTaps(prev, taps));
        taps.forEach(t => counted.current(t.at, t.count));
        setWidgetRead(true);
      });
    };
    read();
    document.addEventListener('visibilitychange', read);
    return () => document.removeEventListener('visibilitychange', read);
  }, []);
  useEffect(() => {
    if (!widgetRead) return;
    const set = PRAYER_SET.map(s => ({ label: tr(s.preset.label), goal: s.goal }));
    showOnTasbihWidget({ count, goal, label, step, set, lang }).catch(() => undefined);
  }, [widgetRead, count, goal, step, label, lang]);

  const week = lastWeek();
  const isDone = goal > 0 && count >= goal;

  const confirmReset = async (what: string) =>
    count === 0 ||
    isDone ||
    (await ask({ icon: 'question', title: what, text: t('Your current count of {count} will be reset. Your totals are kept.', { count }), yes: t('Start again'), no: t('Keep counting') })) === 'yes';

  const tap = () => {
    const reached = goal > 0 && (isDone ? 1 : count + 1) === goal;
    const at = Date.now();
    // From the newest state, so that no tap is lost however fast they come. Only the last week is kept.
    setState(prev => countOne({ ...prev, days: Object.fromEntries(week.filter(d => prev.days[d]).map(d => [d, prev.days[d]])) }, at));
    onCounted(at, 1);
    if (step !== null && reached) {
      const following = PRAYER_SET[step + 1];
      onToast(following ? t('Now {label} × {goal}', { label: tr(following.preset.label), goal: following.goal }) : t('After-prayer tasbih complete, alhamdulillah'));
    } else if (reached) {
      onToast(t('MashaAllah! Completed {goal} × {label}', { goal, label: tr(preset.label) }));
    }
    feedback(!reached ? 'bead' : step === PRAYER_SET.length - 1 ? 'complete' : 'goal');
  };

  const choose = async (id: string) => {
    if (id === preset.id && step === null) return;
    const chosen = TASBIH_PRESETS.find(p => p.id === id);
    if (!chosen || !(await confirmReset(t('Start {label}?', { label: tr(chosen.label) })))) return;
    setState(prev => ({ ...prev, count: 0, presetId: id, goal: chosen.defaultGoal, step: null }));
  };

  /** Returns false when the user chose to keep the current count. */
  const startSet = async (): Promise<boolean> => {
    if (!(await confirmReset(t('Start the after-prayer tasbih?')))) return false;
    const [first] = PRAYER_SET;
    setState(prev => ({ ...prev, count: 0, presetId: first.preset.id, goal: first.goal, step: 0 }));
    return true;
  };

  const reset = async () => {
    if (count > 0 && (await confirmReset(t('Reset the count?')))) setState(prev => ({ ...prev, count: 0 }));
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
