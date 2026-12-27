// Draws the artwork at the top of the pages: node scripts/page-art/build.mjs
// Every page gets a wide file; Today, the tallest, also a smaller one for phones. words.json holds the calligraphy as outlines
// (Amiri, Aref Ruqaa, Gulzar, Noto Nastaliq Urdu, Rakkas, Reem Kufi and Ruwudu, all SIL Open Font License).
import fs from 'node:fs';
import { PAGES } from './pages.mjs';

const OUT = new URL('../../src/assets/art/', import.meta.url);

/* The drawings were made in many colours; the app has one: midnight blue with gold. */
const hsl = (h, s, l) => {
  const a = s * Math.min(l, 1 - l);
  const part = n => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0');
  };
  return `#${part(0)}${part(8)}${part(4)}`;
};
const BEADS = { '#FFB9A8': '#C3D0FF', '#D2414B': '#4D66CC', '#7A1023': '#22338A', '#3A0510': '#0B1340' };
/* Gold coins and lamp light keep their own colours */
const KEEP = {
  zakat: /#(4A3206|6A4A0E|3A2604|FFF0B8|E9BF55|B58326|6E4A10|5E430F|6E4E12)/i,
  duas: /#(B2561E|FFC45E|E4852F|3a2014|5a3418|fff6d8|FFA63F)/i
};
const oneColour = (svg, page) =>
  svg.replace(/#[0-9a-f]{6}\b/gi, c => {
    if (KEEP[page]?.test(c)) return c;
    if (page === 'tasbih' && BEADS[c.toUpperCase()]) return BEADS[c.toUpperCase()];
    const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255);
    const l = (Math.max(...v) + Math.min(...v)) / 2;
    return l < 0.42 ? hsl(227, 0.56, Math.min(l, 0.34)) : hsl(40, 0.72, l);
  });

fs.mkdirSync(OUT, { recursive: true });
for (const [page, { H, art }] of Object.entries(PAGES)) {
  for (const [name, W] of [...(page === 'today' ? [[page, 440]] : []), [`${page}-wide`, 1700]]) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${(390 - W) / 2} 0 ${W} ${H}">${oneColour(art(W), page)}</svg>`;
    if (/undefined|NaN/.test(svg)) throw new Error(`${name}: broken drawing`);
    fs.writeFileSync(new URL(`${name}.svg`, OUT), svg);
    console.log(name, H, `${Math.round(svg.length / 1024)} KB`);
  }
}
