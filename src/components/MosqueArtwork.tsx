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
        <svg viewBox="0 0 320 132" className="mosque-svg" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
          {/* Soft Moon Glow */}
          <circle cx="256" cy="36" r="22" fill={p.accent} opacity="0.14" className="mosque-glow" />
          {/* Crescent Moon */}
          <g className="mosque-moon">
            <path
              d="M259 24a13 13 0 1 0 9 21 10.5 10.5 0 0 1-9-21Z"
              fill={p.accent}
              opacity="0.95"
            />
          </g>
          {/* Twinkling Stars */}
          <circle cx="54" cy="28" r="2" fill={p.accent} className="mosque-star s1" />
          <circle cx="94" cy="40" r="1.4" fill="#FFFFFF" className="mosque-star s2" />
          <circle cx="206" cy="24" r="1.8" fill={p.accent} className="mosque-star s3" />
          <circle cx="288" cy="58" r="1.4" fill="#FFFFFF" className="mosque-star s1" />

          {/* Distant Horizon */}
          <path d="M0 108 Q80 90 160 104 T320 96 L320 132 L0 132 Z" fill={p.hill} opacity="0.45" />

          {/* Left Minaret */}
          <g fill={p.dome} opacity="0.94">
            <rect x="100" y="54" width="9" height="68" rx="1" />
            <path d="M98 54 Q104.5 38 111 54 Z" fill={p.accent} />
            <rect x="97" y="68" width="15" height="3.5" rx="1" fill={p.accent} opacity="0.88" />
          </g>

          {/* Right Minaret */}
          <g fill={p.dome} opacity="0.94">
            <rect x="211" y="54" width="9" height="68" rx="1" />
            <path d="M209 54 Q215.5 38 222 54 Z" fill={p.accent} />
            <rect x="208" y="68" width="15" height="3.5" rx="1" fill={p.accent} opacity="0.88" />
          </g>

          {/* Central Dome */}
          <path d="M126 84 Q160 32 194 84 Z" fill={p.dome} />
          <line x1="160" y1="30" x2="160" y2="41" stroke={p.accent} strokeWidth="2.4" strokeLinecap="round" />
          <circle cx="160" cy="27" r="3" fill={p.accent} />

          {/* Side Small Domes */}
          <path d="M114 90 Q126 68 138 90 Z" fill={p.dome} opacity="0.9" />
          <path d="M182 90 Q194 68 206 90 Z" fill={p.dome} opacity="0.9" />

          {/* Main Prayer Hall */}
          <rect x="112" y="84" width="96" height="40" fill={p.dome} />

          {/* Illuminated Center Arch */}
          <path d="M150 124 L150 102 Q160 90 170 102 L170 124 Z" fill={p.accent} opacity="0.9" className="mosque-lantern" />
          <path d="M126 124 L126 106 Q132 97 138 106 L138 124 Z" fill={p.bgA} opacity="0.55" />
          <path d="M182 124 L182 106 Q188 97 194 106 L194 124 Z" fill={p.bgA} opacity="0.55" />

          {/* Ground Strip */}
          <rect x="0" y="122" width="320" height="10" fill={p.hill} />
        </svg>
      )}
      <div className="mosque-shimmer" />
    </div>
  );
}
