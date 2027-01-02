import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Moon } from 'lucide-react';
import { feedback } from '../lib/feedback';
import { digits, formatTimeRange, t } from '../lib/i18n';
import { AROUND, lineBetween, nearest, OUTLINE, placeOf, pointAt, STOPS, timeOf, wayBetween } from '../lib/niche';
import type { Period, PeriodId, PrayerDay } from '../lib/prayerDay';

/*
 * The day as a mihrab (lib/niche.ts). The sun, or at night the moon, stands on its outline where the day is now, and inside is the one
 * thing that matters: which prayer it is, and how long is left. The sun can be taken along the line to see any hour; let go,
 * it returns to now by itself.
 */

const DAY = 86_400_000;
/** How long another hour stays before it goes back to now */
const STAY_MS = { dragged: 2200, tapped: 9000 };
/** The places of the five prayers on the line */
const PRAYERS = [0, 2, 3, 4, 5].map(i => STOPS[i]);

let hasOpened = false;

export interface Looked {
  id: PeriodId;
  /** The hour under the finger */
  time: number;
  isTapped: boolean;
}

interface DayNicheProps {
  day: PrayerDay;
  timeZone?: string;
  /** The prayer that was tapped under the arch; n grows with every tap */
  picked: { id: PeriodId; n: number } | null;
  /** What is shown; null = now */
  onLook: (looked: Looked | null) => void;
}

const two = (n: number) => String(n).padStart(2, '0');
function countdown(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const [h, m] = [Math.floor(s / 3600), Math.floor(s / 60) % 60];
  return digits(h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`);
}

export function DayNiche({ day, timeZone, picked, onLook }: DayNicheProps) {
  const { now, beforeFajr, current, fmt } = day;
  // The day on the line goes from Fajr to Fajr, so the hours before Fajr stand at its end
  const own = useMemo(() => day.periods.map(p => (beforeFajr && (p.id === 'isha' || p.id === 'tahajjud') ? { ...p, start: p.start + DAY, end: p.end + DAY } : p)), [day.periods, beforeFajr]);
  const startOf = (id: PeriodId) => own.find(p => p.id === id)!.start;
  const key = [...(['fajr', 'sunrise', 'dhuhr', 'asr', 'maghrib', 'isha'] as const).map(startOf), own.find(p => p.id === 'isha')!.end].join();
  const times = useMemo(() => key.split(',').map(Number), [key]);
  const nowOnLine = beforeFajr ? now + DAY : now;
  const live = placeOf(nowOnLine, times);

  /** Where the sun is while it is not at now */
  const [away, setAway] = useState<number | null>(() => (hasOpened ? null : STOPS[0]));
  const [looked, setLooked] = useState<Looked | null>(null);
  const [isHeld, setHeld] = useState(false);
  const place = useRef(away ?? live);
  const latest = useRef({ live, own, times, onLook });
  useEffect(() => {
    latest.current = { live, own, times, onLook };
    if (away === null) place.current = live;
  });
  const frame = useRef(0);
  const timer = useRef(0);
  const box = useRef<HTMLDivElement>(null);

  const look = useCallback((next: Looked | null) => {
    setLooked(next);
    latest.current.onLook(next);
  }, []);
  const moveTo = useCallback((s: number) => {
    place.current = s;
    setAway(s);
  }, []);

  /** Along the line, the shorter way round */
  const glide = useCallback((to: () => number, then: () => void) => {
    cancelAnimationFrame(frame.current);
    const from = place.current;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      moveTo(to());
      return then();
    }
    const way = wayBetween(from, to());
    const ms = 380 + (Math.abs(way) / AROUND) * 1500;
    const begun = performance.now();
    const step = (at: number) => {
      const part = Math.min(1, Math.max(0, (at - begun) / ms));
      // Gentle at both ends
      moveTo(from + way * (part < 0.5 ? 4 * part ** 3 : 1 - (-2 * part + 2) ** 3 / 2));
      if (part < 1) frame.current = requestAnimationFrame(step);
      else then();
    };
    frame.current = requestAnimationFrame(step);
  }, [moveTo]);

  const goHome = useCallback(() => {
    window.clearTimeout(timer.current);
    look(null);
    glide(() => latest.current.live, () => setAway(null));
  }, [glide, look]);

  // The first time Noor is opened the sun climbs to its place
  useEffect(() => {
    if (!hasOpened) glide(() => latest.current.live, () => {
      hasOpened = true;
      setAway(null);
    });
    return () => {
      cancelAnimationFrame(frame.current);
      window.clearTimeout(timer.current);
    };
  }, [glide]);

  const periodAt = (time: number): Period => own.findLast(p => p.start <= time && time < p.end) ?? own[0];

  const currentId = current?.id;
  const isShowing = useRef(currentId);
  useEffect(() => {
    isShowing.current = currentId;
  }, [currentId]);
  useEffect(() => {
    if (!picked) return;
    const period = latest.current.own.find(p => p.id === picked.id)!;
    window.clearTimeout(timer.current);
    if (picked.id === isShowing.current) return goHome();
    look({ id: picked.id, time: period.start, isTapped: true });
    glide(() => placeOf(period.start, latest.current.times), () => {
      timer.current = window.setTimeout(goHome, STAY_MS.tapped);
    });
  }, [picked, glide, goHome, look]);

  /** The sun under the finger, with a tick in the hand at every prayer */
  const take = (e: PointerEvent, isFirst: boolean) => {
    const rect = box.current!.getBoundingClientRect();
    const before = place.current;
    const { s, far } = nearest(((e.clientX - rect.left) / rect.width) * 100, ((e.clientY - rect.top) / rect.height) * 100, before, rect.width, rect.height, isFirst ? AROUND / 2 : undefined);
    if (isFirst && far > 30) return false;
    const way = wayBetween(before, s);
    if (!isFirst && PRAYERS.some(p => {
      const to = wayBetween(before, p);
      return way > 0 ? to > 0 && to <= way : to < 0 && to >= way;
    })) feedback('tap');
    moveTo(s);
    const time = timeOf(s, times);
    look({ id: periodAt(time).id, time, isTapped: false });
    return true;
  };
  const letGo = () => {
    if (!isHeld) return;
    setHeld(false);
    timer.current = window.setTimeout(goHome, STAY_MS.dragged);
  };
  const onKey = (e: KeyboardEvent) => {
    const by = e.key === 'ArrowRight' || e.key === 'ArrowUp' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowDown' ? -1 : 0;
    if (!by) return;
    e.preventDefault();
    cancelAnimationFrame(frame.current);
    window.clearTimeout(timer.current);
    const time = Math.min(times[6] - 1, Math.max(times[0], timeOf(place.current, times) + by * 15 * 60_000));
    moveTo(placeOf(time, times));
    look({ id: periodAt(time).id, time, isTapped: false });
    timer.current = window.setTimeout(goHome, STAY_MS.tapped);
  };

  const s = away ?? live;
  const point = pointAt(s);
  const shown = looked ? own.find(p => p.id === looked.id)! : current;
  if (!shown) return null;
  const time = looked ? looked.time : nowOnLine;
  const isNight = s > STOPS[4] + 1 || s < STOPS[1] - 1;
  const isForbidden = shown.kind === 'forbidden';
  // Of the time that is shown, what has passed is gold and what is left is pale
  const begins = placeOf(looked ? shown.start : beforeFajr ? shown.start + DAY : shown.start, times);
  const ends = placeOf((looked ? shown.end : beforeFajr ? shown.end + DAY : shown.end) - 1, times);

  return (
    <div className={`niche${isForbidden ? ' is-forbidden' : ''}${isHeld ? ' is-held' : ''}`} ref={box}
      onClick={e => {
        // Beside the sun, on the line itself: the sun comes there
        if (isHeld || (e.target as Element).closest('.niche-mark')) return;
        const rect = box.current!.getBoundingClientRect();
        const hit = nearest(((e.clientX - rect.left) / rect.width) * 100, ((e.clientY - rect.top) / rect.height) * 100, 0, rect.width, rect.height, AROUND / 2);
        if (hit.far > 26) return looked ? goHome() : undefined;
        window.clearTimeout(timer.current);
        const at = timeOf(hit.s, times);
        feedback('tap');
        look({ id: periodAt(at).id, time: at, isTapped: false });
        glide(() => hit.s, () => { timer.current = window.setTimeout(goHome, STAY_MS.dragged * 2); });
      }}
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
        <path className="niche-inside" d={OUTLINE} />
        <path className="niche-line" d={OUTLINE} />
        <path className="niche-line is-left" d={lineBetween(begins, ends)} />
        <path className="niche-line is-gone" d={lineBetween(begins, Math.max(begins, s < begins - 1 ? s + AROUND : s))} />
      </svg>
      <span className={`niche-glow${isNight ? ' is-night' : ''}`} style={{ left: `${point.x}%`, top: `${point.y}%` }} aria-hidden="true" />
      {PRAYERS.map(at => {
        const p = pointAt(at);
        return <i key={at} className={`niche-stop${Math.abs(wayBetween(at, s)) < 9 ? ' is-near' : ''}`} style={{ left: `${p.x}%`, top: `${p.y}%` }} aria-hidden="true" />;
      })}

      <div className="niche-text">
        <div key={shown.id}>
          <h2>{isForbidden ? t('No salah now') : t(shown.name)}</h2>
          {shown.note && <small>{t(shown.note)}</small>}
        </div>
        <p className="niche-big tabular-nums">{looked ? fmt(looked.isTapped ? shown.start : time) : countdown(shown.end - now)}</p>
        <p className="niche-sub tabular-nums">{looked ? formatTimeRange(shown.start, shown.end, timeZone) : t('left, until {time}', { time: fmt(shown.end) })}</p>
      </div>

      <div
        className={`niche-mark${isNight ? ' is-night' : ''}`}
        style={{ left: `${point.x}%`, top: `${point.y}%` }}
        role="slider"
        tabIndex={0}
        aria-label={t('Look at another hour of the day')}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={Math.round((s / AROUND) * 100)}
        aria-valuetext={`${t(shown.name)}, ${fmt(time)}`}
        onKeyDown={onKey}
        onPointerDown={e => {
          cancelAnimationFrame(frame.current);
          window.clearTimeout(timer.current);
          e.currentTarget.setPointerCapture(e.pointerId);
          setHeld(true);
          feedback('tap');
        }}
        onPointerMove={e => isHeld && take(e, false)}
        onPointerUp={letGo}
        onPointerCancel={letGo}
      >
        <span>{isNight && <Moon size={15} fill="currentColor" strokeWidth={0} />}</span>
      </div>
    </div>
  );
}
