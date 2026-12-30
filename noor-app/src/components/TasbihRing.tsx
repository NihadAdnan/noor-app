import { useEffect, useRef, useState, type ReactNode } from 'react';

const RADIUS = 84;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

interface TasbihRingProps {
  progress: number;
  /** What is counted, for screen readers */
  label: string;
  onTap: () => void;
  compact?: boolean;
  children: ReactNode;
}

/** The round counting button with its progress ring. */
export function TasbihRing({ progress, label, onTap, compact, children }: TasbihRingProps) {
  const [pop, setPop] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);

  return (
    <button
      type="button"
      className={`tasbih-ring ${compact ? 'is-compact' : ''} ${pop ? 'tap-pop' : ''}`}
      onClick={() => {
        onTap();
        setPop(true);
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setPop(false), 160);
      }}
    >
      <svg viewBox="0 0 210 210" aria-hidden="true">
        <circle cx="105" cy="105" r={RADIUS} fill="none" stroke="var(--bg-subtle)" strokeWidth={compact ? 16 : 12} />
        <circle
          cx="105"
          cy="105"
          r={RADIUS}
          fill="none"
          stroke="var(--primary)"
          strokeWidth={compact ? 16 : 12}
          strokeLinecap="round"
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={CIRCUMFERENCE * (1 - progress)}
          style={{ transition: 'stroke-dashoffset 0.2s ease', opacity: progress === 0 ? 0 : 1 }}
        />
      </svg>
      <span className="sr-only">{label}: </span>
      <span>{children}</span>
    </button>
  );
}
