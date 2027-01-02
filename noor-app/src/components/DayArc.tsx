import { useId, useMemo } from 'react';
import { Moon } from 'lucide-react';
import type { PrayerDay } from '../lib/prayerDay';
import { getSunPosition } from '../lib/sun';

/*
 * The way of the sun through today. Each prayer stands on it above its own column, and the time between two prayers is
 * spread evenly between their columns. The height is the real height of the sun at this place, so the line crosses the
 * horizon at sunrise and at Maghrib.
 */

/** Where the five prayers stand, in percent of the width: the middle of five equal columns */
const COLUMNS = [10, 30, 50, 70, 90];
const DAY = 86_400_000;
const HORIZON = 64;

interface Knot {
  x: number;
  time: number;
}

function between(knots: Knot[], value: number, from: 'x' | 'time', to: 'x' | 'time'): number {
  const i = Math.max(0, Math.min(knots.length - 2, knots.findIndex(k => k[from] > value) - 1));
  const [a, b] = [knots[i], knots[i + 1]];
  return a[to] + ((value - a[from]) / (b[from] - a[from])) * (b[to] - a[to]);
}

export function DayArc({ day, lat, lng }: { day: PrayerDay; lat: number; lng: number }) {
  const { now, beforeFajr, current } = day;
  const clip = useId();
  const starts = day.periods
    .filter(p => p.kind === 'prayer')
    // Before Fajr the list holds last night's Isha; the line always shows the coming one
    .map(p => (beforeFajr && p.id === 'isha' ? p.start + DAY : p.start))
    .join();

  const { knots, heightAt, line } = useMemo(() => {
    const times = starts.split(',').map(Number);
    const knots: Knot[] = [
      { x: -10, time: times[4] - DAY },
      ...times.map((time, i) => ({ x: COLUMNS[i], time })),
      { x: 110, time: times[0] + DAY }
    ];
    const altitude = (time: number) => getSunPosition(new Date(time), lat, lng).altitude;
    const highest = Math.max(1, altitude(times[1]));
    const raw = (x: number) => {
      const a = altitude(between(knots, x, 'x', 'time'));
      return a >= 0 ? HORIZON - Math.min(1, a / highest) * (HORIZON - 12) : HORIZON + Math.min(1, -a / 20) * 26;
    };
    // The columns stretch some hours and press others together; this takes the corners out of the line
    const heightAt = (x: number) => [-4, -2, 0, 2, 4].reduce((sum, d) => sum + raw(x + d), 0) / 5;
    const line = Array.from({ length: 51 }, (_, i) => `${i ? 'L' : 'M'}${i * 2} ${heightAt(i * 2).toFixed(2)}`).join('');
    return { knots, heightAt, line };
  }, [starts, lat, lng]);

  // The line goes round: what leaves on the right in the middle of the night comes back on the left
  const x = (between(knots, now, 'time', 'x') + 100) % 100;
  const y = heightAt(x);
  const isNight = y > HORIZON + 2;

  return (
    <div className={`day-arc${current?.kind === 'forbidden' ? ' is-forbidden' : ''}`} aria-hidden="true">
      <span className={`day-glow${isNight ? ' is-night' : ''}`} style={{ left: `${x}%`, top: `${y}%` }} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <clipPath id={`${clip}a`}><rect x="0" y="0" width="100" height={HORIZON} /></clipPath>
        <clipPath id={`${clip}b`}><rect x="0" y="0" width={x} height="100" /></clipPath>
        <path className="day-arc-fill" d={`${line}L100 100L0 100Z`} clipPath={`url(#${clip}a)`} />
        <line className="day-horizon" x1="0" x2="100" y1={HORIZON} y2={HORIZON} />
        <path className="day-line" d={line} />
        <path className="day-line is-gone" d={line} clipPath={`url(#${clip}b)`} />
      </svg>
      {COLUMNS.map(at => (
        <span key={at} className={`day-dot${at <= x ? ' is-gone' : ''}`} style={{ left: `${at}%`, top: `${heightAt(at)}%` }} />
      ))}
      <span className={`day-mark${isNight ? ' is-night' : ''}`} style={{ left: `${x}%`, top: `${y}%` }}>
        {isNight && <Moon size={16} fill="currentColor" />}
      </span>
    </div>
  );
}
