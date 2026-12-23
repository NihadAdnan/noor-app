import { useState } from 'react';

interface MosqueArtworkProps {
  index: number;
  name: string;
  imageUrl?: string;
  compact?: boolean;
}

const PALETTES = [
  { bgA: '#0C4D40', bgB: '#1D7C68', dome: '#F2EFE6', accent: '#E8C97F', hill: '#08362D' },
  { bgA: '#133C4A', bgB: '#216375', dome: '#EEF4F2', accent: '#E0BE74', hill: '#0B2831' },
  { bgA: '#2D4838', bgB: '#4A7358', dome: '#F4F1E8', accent: '#E5C57B', hill: '#1B2E23' },
  { bgA: '#1E3A34', bgB: '#336156', dome: '#F5EFE2', accent: '#D8B467', hill: '#122521' },
  { bgA: '#293D4D', bgB: '#3D5F78', dome: '#EFF3F6', accent: '#E7C87E', hill: '#1A2833' }
];

export function MosqueArtwork({ index, name, imageUrl, compact = false }: MosqueArtworkProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const p = PALETTES[index % PALETTES.length];
  const showRealImg = Boolean(imageUrl && !imgFailed);

  return (
    <div
      className={`mosque-art-frame ${compact ? 'compact' : ''}`}
      style={{ background: `linear-gradient(135deg, ${p.bgA}, ${p.bgB})` }}
    >
      {showRealImg ? (
        <img
          src={imageUrl}
          alt={name}
          className="mosque-real-img"
          onError={() => setImgFailed(true)}
        />
      ) : (
        <svg viewBox="0 0 220 110" className="mosque-svg" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
          {/* Soft Moon Glow */}
          <circle cx="176" cy="28" r="18" fill={p.accent} opacity="0.14" className="mosque-glow" />
          {/* Crescent Moon */}
          <g className="mosque-moon">
            <path
              d="M179 18a11 11 0 1 0 8 18 9 9 0 0 1-8-18Z"
              fill={p.accent}
              opacity="0.92"
            />
          </g>
          {/* Twinkling Stars */}
          <circle cx="42" cy="22" r="1.8" fill={p.accent} className="mosque-star s1" />
          <circle cx="72" cy="34" r="1.3" fill="#FFFFFF" className="mosque-star s2" />
          <circle cx="136" cy="20" r="1.5" fill={p.accent} className="mosque-star s3" />
          <circle cx="196" cy="48" r="1.2" fill="#FFFFFF" className="mosque-star s1" />

          {/* Distant Horizon */}
          <path d="M0 92 Q60 76 120 88 T220 82 L220 110 L0 110 Z" fill={p.hill} opacity="0.45" />

          {/* Left Minaret */}
          <g fill={p.dome} opacity="0.92">
            <rect x="42" y="42" width="8" height="58" rx="1" />
            <path d="M40 42 Q46 28 52 42 Z" fill={p.accent} />
            <rect x="39" y="54" width="14" height="3" rx="1" fill={p.accent} opacity="0.85" />
          </g>

          {/* Right Minaret */}
          <g fill={p.dome} opacity="0.92">
            <rect x="130" y="42" width="8" height="58" rx="1" />
            <path d="M128 42 Q134 28 140 42 Z" fill={p.accent} />
            <rect x="127" y="54" width="14" height="3" rx="1" fill={p.accent} opacity="0.85" />
          </g>

          {/* Central Dome & Base */}
          <path d="M62 72 Q90 22 118 72 Z" fill={p.dome} />
          <line x1="90" y1="24" x2="90" y2="33" stroke={p.accent} strokeWidth="2.2" strokeLinecap="round" />
          <circle cx="90" cy="22" r="2.6" fill={p.accent} />

          {/* Side Small Domes */}
          <path d="M52 78 Q62 56 72 78 Z" fill={p.dome} opacity="0.88" />
          <path d="M108 78 Q118 56 128 78 Z" fill={p.dome} opacity="0.88" />

          {/* Main Prayer Hall */}
          <rect x="50" y="72" width="80" height="38" fill={p.dome} />

          {/* Illuminated Arches */}
          <path d="M82 110 L82 90 Q90 79 98 90 L98 110 Z" fill={p.accent} opacity="0.88" className="mosque-lantern" />
          <path d="M62 110 L62 94 Q67 86 72 94 L72 110 Z" fill={p.bgA} opacity="0.55" />
          <path d="M108 110 L108 94 Q113 86 118 94 L118 110 Z" fill={p.bgA} opacity="0.55" />

          {/* Ground Strip */}
          <rect x="0" y="102" width="220" height="8" fill={p.hill} />
        </svg>
      )}
      <div className="mosque-shimmer" />
    </div>
  );
}
