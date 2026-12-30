/*
 * Compares Noor's times with the official Sahri and Iftar timetable of the Islamic Foundation Bangladesh for Ramadan
 * 1448 (9 February to 10 March 2027, corrected on 17 December 2026), for all 64 districts: npm run check-times
 *
 * ramadan-1448.json has, for each district, 30 days of "end of Sahri, Fajr, Iftar" as printed there.
 */
import fs from 'node:fs';
import { createServer } from 'vite';

// The language file sets the language of the page
globalThis.document = { documentElement: {}, title: '' };
const official = JSON.parse(fs.readFileSync(new URL('./ramadan-1448.json', import.meta.url), 'utf8'));
// Only for the compass; Vite cannot load it this way
const noCompass = { name: 'no-compass', enforce: 'pre', resolveId: id => (id === 'geomagnetism' ? '\0compass' : null), load: id => (id === '\0compass' ? 'export const model = null' : null) };
const vite = await createServer({ plugins: [noCompass], ssr: { noExternal: ['geomagnetism'] }, server: { middlewareMode: true, hmr: false, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true, include: [] } });
const { BD_DISTRICTS } = await vite.ssrLoadModule('/src/data/districts.ts');
const { prayerTimesForDay, sahriEnds } = await vite.ssrLoadModule('/src/lib/prayerUtils.ts');

const minutes = date => (Math.round(date.getTime() / 60_000) + 360) % 720;
const names = ['end of Sahri', 'Fajr', 'Iftar'];
const same = [0, 0, 0];
const beside = {};
let days = 0;
for (const [name, table] of Object.entries(official)) {
  const place = BD_DISTRICTS.find(c => c.name === name);
  if (!place) throw new Error(`${name} is not in districts.ts`);
  table.split(', ').forEach((row, i) => {
    const from = new Date(Date.UTC(2027, 1, 9 + i, 6));
    const times = prayerTimesForDay(place, 'Auto', 'Hanafi', from);
    const ours = [sahriEnds(place, 'Auto', 'Hanafi', from), times.find(p => p.id === 'fajr').time, times.find(p => p.id === 'maghrib').time].map(minutes);
    row.split(' ').forEach((printed, k) => {
      const [h, m] = printed.split(':').map(Number);
      const off = ours[k] - (h * 60 + m);
      if (off === 0) same[k]++;
      else beside[`${names[k]} ${off > 0 ? '+' : ''}${off}`] = (beside[`${names[k]} ${off > 0 ? '+' : ''}${off}`] ?? 0) + 1;
    });
    days++;
  });
}
await vite.close();
names.forEach((n, k) => console.log(`${n}: the same minute on ${same[k]} of ${days} days`));
console.log('together', same.reduce((a, b) => a + b), 'of', days * 3, '• minutes beside it:', beside);
// One minute to the safe side is allowed: never an earlier Fajr or Iftar, never a later end of Sahri
if (Object.keys(beside).some(k => k !== 'end of Sahri -1' && k !== 'Fajr +1' && k !== 'Iftar +1')) process.exit(1);
