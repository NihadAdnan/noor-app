// When each word of the Quran is recited, for the Memorize pages: node scripts/build-word-times.mjs <Alafasy_128kbps.json>
// The times come from https://github.com/cpfair/quran-align (CC BY 4.0, credited on the About page).
// public/quran/times.json holds, for every surah and ayah, the start of the first word and then how long each word lasts, in 1/100 s.
import fs from 'node:fs';
import { splitWords } from '../src/lib/quranWords.ts';

const QURAN = new URL('../public/quran/', import.meta.url);
const source = new Map(JSON.parse(fs.readFileSync(process.argv[2], 'utf8')).map(a => [`${a.surah}:${a.ayah}`, a.segments]));
/** Everyayah.com now has another recording of these than the one that was measured. They stay empty: no times are better than wrong ones. */
const CHANGED = new Set(['7:87', '37:152', '58:22', '59:14', '78:40', '95:8']);
const letters = word => word.replace(/[^\u0621-\u064A\u0671]/g, '').length || 1;

const out = [];
let repaired = 0;
for (let surah = 1; surah <= 114; surah++) {
  const { a: ayahs } = JSON.parse(fs.readFileSync(new URL(`${surah}.json`, QURAN), 'utf8'));
  out.push(ayahs.map((text, i) => {
    const words = splitWords(text);
    const key = `${surah}:${i + 1}`;
    if (CHANGED.has(key)) return [];
    let segments = source.get(key);
    // Two surahs open with letters that the source counts as two words
    if (key === '10:1' || key === '13:1') segments = segments.map(([from, to, ...time]) => (from ? [from - 1, to - 1, ...time] : [from, to, ...time]));
    // "Il Yasin" is one recited word
    if (key === '37:130') segments = [segments[0], segments[1], [2, 3, segments[2][2], segments[3][3]]];

    // Where each word starts. Words that the source could not tell apart share their time by their length.
    const starts = Array(words.length).fill(-1);
    for (const [from, , start] of segments) if (from < words.length) starts[from] = start;
    const end = segments.at(-1)[3];
    if (starts[0] < 0) throw new Error(`${key}: no first word`);
    for (let w = 1; w < words.length; w++) {
      if (starts[w] >= 0) continue;
      repaired++;
      let last = w;
      while (last + 1 < words.length && starts[last + 1] < 0) last++;
      const until = last + 1 < words.length ? starts[last + 1] : end;
      const group = words.slice(w - 1, last + 1).map(letters);
      const total = group.reduce((sum, n) => sum + n, 0);
      let sofar = 0;
      for (let k = w; k <= last; k++) {
        sofar += group[k - w];
        starts[k] = starts[w - 1] + ((until - starts[w - 1]) * sofar) / total;
      }
    }
    const marks = [...starts, end].map(ms => Math.round(ms / 10));
    return marks.map((mark, k) => (k ? Math.max(1, mark - marks[k - 1]) : mark));
  }));
}
const json = JSON.stringify(out);
fs.writeFileSync(new URL('times.json', QURAN), json);
console.log(`${Math.round(json.length / 1024)} KB, ${repaired} words shared a time`);
