// Draws the night sky with a mosque behind the top of Today: node scripts/page-art/build.mjs
// A small file for phones and a wide one for larger screens. Everything stands on the ground at y = 420.
import fs from 'node:fs';

const OUT = new URL('../../src/assets/art/', import.meta.url);
const H = 420;
const f = n => +n.toFixed(1);

const onion = (x, y, w, h) =>
  `M${f(x - w)} ${f(y)}C${f(x - w * 1.32)} ${f(y - h * 0.45)} ${f(x - w * 0.5)} ${f(y - h * 0.72)} ${f(x)} ${f(y - h)}` +
  `C${f(x + w * 0.5)} ${f(y - h * 0.72)} ${f(x + w * 1.32)} ${f(y - h * 0.45)} ${f(x + w)} ${f(y)}Z`;

const minaret = x => `M${x - 4} 0V-84H${x + 4}V0ZM${x - 6.5}-84V-88H${x + 6.5}V-84ZM${x - 3}-88V-101H${x + 3}V-88Z${onion(x, -101, 4, 13)}`;

const mosque = (x, scale, colour, window) =>
  `<g transform="translate(${x} ${H}) scale(${scale})"><path fill="${colour}" d="${onion(0, -52, 30, 56)}M-.8-104V-116H.8V-104Z` +
  `M-31-53H31V-40H-31ZM-62-40H62V0H-62Z${onion(-46, -40, 13, 25)}${onion(46, -40, 13, 25)}${minaret(-78)}${minaret(78)}M-112-20H112V0H-112Z"/>` +
  (window ? `<path fill="${window}" d="M-8 0V-16C-8-23-3-25 0-29C3-25 8-23 8-16V0Z${[-44, -26, 26, 44].map(q => `M${q - 3}-8V-18C${q - 3}-21 ${q - 1}-22 ${q}-24C${q + 1}-22 ${q + 3}-21 ${q + 3}-18V-8Z`).join('')}"/>` : '') +
  '</g>';

const stars = (count, width) => {
  let seed = 7;
  const next = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: Math.round((count * width) / 390) }, () =>
    `<circle cx="${f(195 + (next() - 0.5) * width)}" cy="${f(next() * 230)}" r="${f(0.4 + next() * 0.6)}" opacity="${f(0.2 + next() * 0.4)}"/>`).join('');
};

fs.mkdirSync(OUT, { recursive: true });
for (const [name, W] of [['today', 440], ['today-wide', 1700]]) {
  const x = (390 - W) / 2;
  const far = [30, 352, ...(W > 500 ? [-560, -400, -230, 560, 720, 900] : [])];
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="${x} 0 ${W} ${H}">` +
    '<defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#080C1F"/><stop offset=".55" stop-color="#121B45"/><stop offset="1" stop-color="#26357C"/></linearGradient>' +
    '<radialGradient id="h"><stop offset="0" stop-color="#E9BE72" stop-opacity=".34"/><stop offset="1" stop-color="#E9BE72" stop-opacity="0"/></radialGradient></defs>' +
    `<path fill="url(#s)" d="M${x} 0h${W}v${H}h-${W}z"/><g fill="#FFF3DC">${stars(30, W)}</g><ellipse cx="195" cy="${H}" rx="230" ry="90" fill="url(#h)"/>` +
    far.map(at => mosque(at, 0.42, '#1C2763')).join('') +
    `${mosque(195, 0.72, '#0B1130', '#D9AE62')}</svg>`;
  fs.writeFileSync(new URL(`${name}.svg`, OUT), svg);
  console.log(name, `${Math.round(svg.length / 1024)} KB`);
}
