import type { ReactNode } from 'react';

interface ProgressRingProps {
  /** 0–1 */
  progress: number;
  size: number;
  width: number;
  className?: string;
  children?: ReactNode;
}

/** A ring that fills smoothly and turns gold when it is full. */
export function ProgressRing({ progress, size, width, className = '', children }: ProgressRingProps) {
  const r = (size - width) / 2;
  const length = 2 * Math.PI * r;
  return (
    <span className={`ring ${progress >= 1 ? 'is-full' : ''} ${className}`} style={{ width: size, height: size }}>
      <svg viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
        <circle className="ring-track" cx={size / 2} cy={size / 2} r={r} strokeWidth={width} />
        <circle
          className="ring-value"
          cx={size / 2}
          cy={size / 2}
          r={r}
          strokeWidth={width}
          strokeDasharray={length}
          strokeDashoffset={length * (1 - Math.min(1, progress))}
          style={{ opacity: progress > 0 ? 1 : 0 }}
        />
      </svg>
      {children !== undefined && <span className="ring-inside">{children}</span>}
    </span>
  );
}
