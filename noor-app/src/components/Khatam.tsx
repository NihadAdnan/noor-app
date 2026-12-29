/** Outline of the khatam, the eight-pointed star of Islamic geometry (two squares, one turned 45°). */
function star(center: number, radius: number): string {
  const inner = (radius * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8);
  return Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? inner : radius;
    const a = (i * Math.PI) / 8;
    return `${(center + r * Math.cos(a)).toFixed(2)},${(center + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}

/** A small khatam between two passages, like the marks that part verses in a mushaf. */
export function KhatamRule() {
  return (
    <div className="khatam-rule" aria-hidden="true">
      <svg width="22" height="22" viewBox="0 0 22 22">
        <polygon points={star(11, 10)} />
        <circle cx="11" cy="11" r="3" />
      </svg>
    </div>
  );
}
