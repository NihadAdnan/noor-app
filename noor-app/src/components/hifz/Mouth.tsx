import { useEffect, useRef } from 'react';
import { airPath, frontPaths, LETTERS, mix, REST, sidePaths, type Pose } from '../../lib/mouth';
import type { Letter } from '../../lib/pronounce';

/** The mouth from the side, and the lips from the front. It moves from letter to letter; the glow shows where the sound is made. */
export function Mouth({ letter, label }: { letter: Letter; label: string }) {
  const svg = useRef<SVGSVGElement>(null);
  const front = useRef<SVGSVGElement>(null);
  const now = useRef<Pose>(REST);

  useEffect(() => {
    const goal = LETTERS[letter].drawing;
    const from = now.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const start = performance.now();
    let frame = 0;
    const set = (root: SVGSVGElement | null, paths: Record<string, string>) => {
      for (const name in paths) root?.querySelector(`[data-part="${name}"]`)?.setAttribute('d', paths[name]);
    };
    svg.current?.classList.add('is-moving');
    const step = (time: number) => {
      const p = calm ? 1 : Math.min(1, Math.max(0, (time - start) / 340));
      now.current = mix(from, goal, 1 - (1 - p) ** 3);
      set(svg.current, sidePaths(now.current));
      set(front.current, frontPaths(now.current));
      if (p < 1) frame = requestAnimationFrame(step);
      else svg.current?.classList.remove('is-moving');
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [letter]);

  const { spots, air } = LETTERS[letter].drawing;
  const first = sidePaths(REST);
  const lips = frontPaths(REST);
  return (
    <div className="hz-mouth">
      <svg ref={svg} viewBox="22 34 270 258" role="img" aria-label={label}>
        <defs>
          <radialGradient id="hz-glow">
            <stop offset="0" stopColor="#FFE7AE" />
            <stop offset=".45" stopColor="#F2BE5C" stopOpacity=".75" />
            <stop offset="1" stopColor="#F2BE5C" stopOpacity="0" />
          </radialGradient>
        </defs>
        {/* The head goes on behind the drawing, so that a wide screen has no empty side */}
        <rect x="319" y="20" width="900" height="290" fill="#33407F" />
        <path data-part="face" d={first.face} fill="#33407F" />
        <path d="M74 124C80 100 108 74 152 71C194 69 224 82 233 112L250 126L250 300L222 300L222 150C214 128 200 122 180 120L118 121C100 123 88 128 74 124Z" fill="#0A1030" />
        <path d="M112 100C140 88 176 88 206 100M118 111C144 102 174 102 204 111" fill="none" stroke="#26336B" strokeWidth="5" strokeLinecap="round" />
        <path data-part="cavity" d={first.cavity} fill="#0A1030" />
        <path d="M84 132C92 128 104 122 124 121L186 121L186 129C160 124 134 124 122 130C112 134 108 142 101 146L88 146Z" fill="#6572B8" />
        <path data-part="velum" d={first.velum} fill="#6572B8" />
        <path d="M88 141L100 143L97 161Q92 165 88 161Z" fill="#FBF6E8" />
        <path data-part="tongue" d={first.tongue} fill="#D9707B" />
        <path data-part="shine" d={first.shine} fill="none" stroke="#F0A3A6" strokeWidth="3.5" strokeLinecap="round" opacity=".75" />
        <path d="M89 187Q93 182 98 186L101 206L88 207Z" fill="#FBF6E8" />
        <path data-part="lipUp" d={first.lipUp} fill="#C4616F" />
        <path data-part="lipLow" d={first.lipLow} fill="#C4616F" />
        <g className="hz-arrived">
          {air && <path className="hz-air" d={airPath(LETTERS[letter].drawing)} fill="none" stroke="#9FD0FF" strokeWidth="3" strokeLinecap="round" strokeDasharray="1 11" />}
          <g className="hz-spots">{spots.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r * 1.45} fill="url(#hz-glow)" />)}</g>
        </g>
      </svg>
      <svg ref={front} className="hz-lips" viewBox="0 0 90 64" aria-hidden="true">
        <path data-part="lips" d={lips.lips} fill="#C4616F" />
        <path data-part="inside" d={lips.inside} fill="#0A1030" />
        <path data-part="teeth" d={lips.teeth} fill="#FBF6E8" />
      </svg>
    </div>
  );
}
