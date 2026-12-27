/**
 * Builds the tafsir library: library/v1/tafsir/<id>/<surah>/<first ayah of the part>.json, all.json for a
 * whole surah, and src/data/tafsirParts.json (where the passages of Ibn Kathir begin).
 * Run: node scripts/build-tafsir.mjs [cacheDir]     (needs internet unless cacheDir already has the files)
 *
 * Source: https://github.com/spa5k/tafsir_api, which copies the texts from quran.com and qul.tarteel.ai.
 * A part is a list of [from ayah, to ayah, text]. Nothing is reworded. Two things are changed:
 *  - Ibn Kathir explains passages; the source repeats the text under each ayah, here it is kept once.
 *  - Bangla Al-Mukhtasar has letters left over from the old Bijoy font (ত্রæটি); they are converted to
 *    the Unicode letters that they stand for (ত্রুটি).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = path.resolve(process.argv[2] ?? path.join(root, 'node_modules/.cache/tafsir'));
const API = 'https://cdn.jsdelivr.net/gh/spa5k/tafsir_api@311a038bf532fa84566ca1bb2cdbeb210da3d5ed/tafsir';
const OUT = path.join(root, '../library/v1/tafsir');
const PART = 6;

const TAFSIRS = [
  { id: 'mukhtasar-bn', source: 'bengali-mokhtasar', fix: bijoy },
  { id: 'mukhtasar-en', source: 'en-tafsir-al-mukhtasar' },
  { id: 'zakaria-bn', source: 'bn-tafsir-abu-bakr-zakaria' },
  { id: 'ibn-kathir-bn', source: 'bn-tafseer-ibn-e-kaseer', passages: true },
  { id: 'ibn-kathir-en', source: 'en-tafisr-ibn-kathir', passages: true }
];

const surahs = JSON.parse(fs.readFileSync(path.join(root, 'src/data/surahIndex.json'), 'utf8'));

/* ---------------------------------------------------- Bijoy letters */

const LETTERS = [
  ['¤œ', 'ম্ন'], ['æ', 'ু'], ['Ð', 'ণ্ড'], ['‚', 'ূ'], ['Ÿ', '্ব'], ['¡', '্ব'], ['¦', '্ব'], ['ƒ', 'ূ'], ['ø', '্ল'],
  ['²', 'ক্ষ্ম'], ['›', 'ন্'], ['œ', '্ন'], ['¤', 'ম্'], ['¯', 'স্'], ['Í', '্ত'], ['ñ', 'শ্ছ']
];
/** Words where a letter was also typed twice or in the wrong order */
const WORDS = [
  ['তী²', 'তীক্ষ্ণ'], ['শাস্তিÍ', 'শাস্তি'], ['ল্লিø', 'ল্লি'], ['সমুজ্জ্ব¡ল', 'সমুজ্জ্বল'], ['আবিভর্‚ত', 'আবির্ভূত'],
  ['নি¤েœাক্ত', 'নিম্নোক্ত'], ['¯েœহ', 'স্নেহ'], ['¯িœগ্ধ', 'স্নিগ্ধ']
];
const BROKEN = /[\u0980-\u09FFæÐ‚Ÿ¡¯›ƒ¤œ²¦øÍñ]*[æÐ‚Ÿ¡¯›ƒ¤œ²¦øÍñ][\u0980-\u09FFæÐ‚Ÿ¡¯›ƒ¤œ²¦øÍñ]*/g;

function bijoy(text) {
  return text.replace(BROKEN, word => {
    let w = word;
    for (const [a, b] of WORDS) w = w.replaceAll(a, b);
    for (const [a, b] of LETTERS) w = w.replaceAll(a, b);
    w = w
      .replace(/্+/g, '্')
      // Bijoy types ে and ি before the letter they belong to
      .replace(/([িেৈ])((?:্[ক-হৎড়ঢ়য়])+)/g, '$2$1')
      .replace(/্([িেৈ])([ক-হ](?:্[ক-হ])*)/g, '্$2$1')
      .replace(/\u09BE\u09C7|\u09C7\u09BE/g, '\u09CB');
    if (/্[া-ৌ]|[া-ৌ]্|্$|[া-ৌ]{2}/.test(w)) throw new Error(`Letters not repaired: ${word} → ${w}`);
    return w;
  });
}

/* ------------------------------------------------------------- build */

async function load(source, surah) {
  const file = path.join(cache, source, `${surah}.json`);
  if (!fs.existsSync(file)) {
    const res = await fetch(`${API}/${source}/${surah}.json`);
    if (!res.ok) throw new Error(`${source}/${surah}: HTTP ${res.status}`);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, await res.text());
  }
  return new Map(JSON.parse(fs.readFileSync(file, 'utf8')).map(x => [x.ayah, x.text]));
}

const clean = s => s.replace(/\r/g, '').replace(/[ \t\u00A0]+/g, ' ').replace(/ ?\n ?/g, '\n').replace(/\n{2,}/g, '\n').trim();

fs.rmSync(OUT, { recursive: true, force: true });
const starts = {};
for (const { id, source, passages, fix = s => s } of TAFSIRS) {
  const missing = [];
  let files = 0;
  if (passages) starts[id] = [];
  for (const { number, numberOfAyahs } of surahs) {
    const texts = await load(source, number);
    const list = [];
    for (let n = 1; n <= numberOfAyahs; n++) {
      const text = clean(fix(texts.get(n) ?? ''));
      const last = list.at(-1);
      if (!text) missing.push(`${number}:${n}`);
      else if (last && last[1] === n - 1 && last[2] === text) last[1] = n;
      else list.push([n, n, text]);
    }
    const parts = new Map();
    for (const entry of list) {
      // A passage is a part of its own; short texts travel six ayahs at a time
      for (let n = entry[0]; n <= entry[1]; n++) {
        const key = passages ? entry[0] : n - ((n - 1) % PART);
        if (!parts.has(key)) parts.set(key, []);
        if (!parts.get(key).includes(entry)) parts.get(key).push(entry);
      }
    }
    const dir = path.join(OUT, id, String(number));
    fs.mkdirSync(dir, { recursive: true });
    for (const [first, part] of parts) fs.writeFileSync(path.join(dir, `${first}.json`), JSON.stringify(part));
    fs.writeFileSync(path.join(dir, 'all.json'), JSON.stringify(list));
    files += parts.size + 1;
    if (passages) starts[id].push(list.map(e => e[0]));
  }
  console.log(id.padEnd(14), 'files', files, 'ayahs without text', missing.length, missing.join(' '));
}
fs.writeFileSync(path.join(root, 'src/data/tafsirParts.json'), JSON.stringify(starts));
