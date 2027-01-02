/** Outline of the khatam, the eight-pointed star of Islamic geometry (two squares, one turned 45°). */
export function star(center: number, radius: number): string {
  const inner = (radius * Math.cos(Math.PI / 4)) / Math.cos(Math.PI / 8);
  return Array.from({ length: 16 }, (_, i) => {
    const r = i % 2 ? inner : radius;
    const a = (i * Math.PI) / 8;
    return `${(center + r * Math.cos(a)).toFixed(2)},${(center + r * Math.sin(a)).toFixed(2)}`;
  }).join(' ');
}
