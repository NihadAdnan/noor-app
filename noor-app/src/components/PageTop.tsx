import type { ReactNode } from 'react';
import { SALAH, type SalahId } from '../lib/tracker';
import { BackButton } from './ui';

export type Art =
  | 'today' | 'quran' | 'hadith' | 'qibla' | 'duas' | 'tasbih' | 'names'
  | 'calendar' | 'zakat' | 'mosques' | 'tracker' | 'shop' | 'more';

/* Drawn by scripts/page-art */
const FILES = import.meta.glob<string>('../assets/art/*.svg', { eager: true, query: '?url', import: 'default' });
const file = (name: string) => FILES[`../assets/art/${name}.svg`];

/** The artwork behind the top of a page. It stands on the bottom edge of the .scene around it and fills the screen's width. */
export function SceneArt({ art }: { art: Art }) {
  return (
    <div className="scene-art" aria-hidden="true">
      {art === 'today' ? (
        <picture>
          <source media="(min-width: 440px)" srcSet={file('today-wide')} />
          <img src={file('today')} alt="" decoding="async" />
        </picture>
      ) : (
        <img src={file(`${art}-wide`)} alt="" decoding="async" />
      )}
    </div>
  );
}

interface PageTopProps {
  art: Art;
  title: string;
  sub?: ReactNode;
  onBack?: () => void;
  action?: ReactNode;
  /** Live parts of the artwork, such as the month of the calendar */
  children?: ReactNode;
}

/** The top of a main page: artwork with calligraphy, and the page's name in the user's language */
export function PageTop({ art, title, sub, onBack, action, children }: PageTopProps) {
  return (
    <header className={`scene scene-${art}`}>
      <SceneArt art={art} />
      {(onBack || action) && (
        <div className="scene-bar">
          {onBack ? <BackButton onClick={onBack} /> : <span />}
          {action}
        </div>
      )}
      {children}
      <h1 className="page-title">{title}</h1>
      {sub && <div className="page-subtitle">{sub}</div>}
    </header>
  );
}

const STAR = (outer: number, inner: number) =>
  Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? inner : outer;
    const a = (i * Math.PI) / 8;
    return `${(r * Math.sin(a)).toFixed(1)},${(-r * Math.cos(a)).toFixed(1)}`;
  }).join(' ');
const OUTER = STAR(27, 19.5);
const INNER = STAR(15, 8);

/** Five stars above the tracker, one for each prayer. The beads below say the same in words. */
export function PrayerStars({ isLit }: { isLit: (id: SalahId) => boolean }) {
  return (
    <svg className="prayer-stars" viewBox="0 0 390 318" aria-hidden="true">
      <path d="M43 166L119 144L195 134L271 144L347 166" />
      {SALAH.map((id, i) => (
        <g key={id} className={isLit(id) ? 'is-lit' : ''} transform={`translate(${43 + i * 76} ${[166, 144, 134, 144, 166][i]})`}>
          <circle r="40" />
          <polygon points={OUTER} />
          <polygon points={INNER} />
        </g>
      ))}
    </svg>
  );
}
