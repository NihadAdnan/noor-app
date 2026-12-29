/**
 * Builds the hadith library: library/v1/hadith/<book>/<chapter>/ and src/data/hadithIndex.json.
 * A chapter has 0.json, 1.json … (six hadiths each), all.json (for offline reading) and keys.json (the numbers).
 * Run: node scripts/build-hadith.mjs [cacheDir]     (needs internet unless cacheDir already has the files)
 *
 * Source: https://github.com/fawazahmed0/hadith-api (public domain).
 *
 * What is kept ("authentic only"):
 *  - Bukhari and Muslim: every hadith that has text (both collections are accepted as sahih).
 *    Muslim's introduction is left out: its narrations are not part of the Sahih proper.
 *  - Abu Dawud, Tirmidhi, Nasa'i, Ibn Majah: Al-Albani graded it sahih or hasan, AND more than
 *    half of the scholars listed for it did too.
 *  - Muwatta Malik: Salim al-Hilali graded it sahih or hasan.
 *  - Anything ungraded, or whose own text ends with a "weak" verdict, is left out.
 *
 * hadith-arabic-repairs.json restores single characters that are corrupted (U+FFFD) in the source,
 * recovered by matching the surrounding words in a second copy of the same texts.
 */
import fs from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const cache = path.resolve(process.argv[2] ?? path.join(root, 'node_modules/.cache/hadith'));
const API = 'https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1';
const OUT = path.join(root, '../library/v1/hadith');
/** Hadiths in one file, the same as PART in src/lib/hadithApi.ts */
const PART = 6;

const BOOKS = [
  { id: 'bukhari', name: 'Sahih al-Bukhari', arabic: 'صحيح البخاري', author: 'Imam al-Bukhari (d. 256 AH)', rule: 'sahih' },
  { id: 'muslim', name: 'Sahih Muslim', arabic: 'صحيح مسلم', author: 'Imam Muslim (d. 261 AH)', rule: 'sahih' },
  { id: 'abudawud', name: 'Sunan Abi Dawud', arabic: 'سنن أبي داود', author: 'Imam Abu Dawud (d. 275 AH)', rule: 'Al-Albani' },
  { id: 'tirmidhi', name: "Jami' at-Tirmidhi", arabic: 'جامع الترمذي', author: 'Imam at-Tirmidhi (d. 279 AH)', rule: 'Al-Albani' },
  { id: 'nasai', name: "Sunan an-Nasa'i", arabic: 'سنن النسائي', author: "Imam an-Nasa'i (d. 303 AH)", rule: 'Al-Albani' },
  { id: 'ibnmajah', name: 'Sunan Ibn Majah', arabic: 'سنن ابن ماجه', author: 'Imam Ibn Majah (d. 273 AH)', rule: 'Al-Albani' },
  { id: 'malik', name: 'Muwatta Malik', arabic: 'موطأ مالك', author: 'Imam Malik (d. 179 AH)', rule: 'Salim al-Hilali' }
];

/** Entries the source leaves without a chapter, on a chapter boundary (elsewhere both neighbours agree). */
const CHAPTER_FIXES = {
  bukhari: { 521: 9, 2384: 42, 2516: 48, 2711: 54, 3156: 58, 4978: 66 },
  muslim: { 4968: 33, 4969: 33, 4970: 33, 4971: 33, 5112: 35, 5113: 35, 5885: 41, 5886: 41 }
};

const REPAIRS = JSON.parse(fs.readFileSync(path.join(root, 'scripts/hadith-arabic-repairs.json'), 'utf8'));

/** The same corrections the app applies to library v1 (see "Hadith corrections" in HANDOVER.md) */
const FIXES = JSON.parse(fs.readFileSync(path.join(root, 'src/data/hadithFixes.json'), 'utf8'));
const corrected = (book, item) => ({ ...item, ...FIXES[book]?.[item.n[0] ?? `x${item.x}`] });

const accepted = g => /sahih|hasan/i.test(g) && !/daif|munkar|shadh|mawdu|batil|mursal|malool/i.test(g);
/** The Bangla editions often close with a verdict, e.g. "… [1] সহীহ।" */
const BN_WEAK_END = /[।\]]\s*(খুবই\s+)?(মুনকার|য[ঈই]ফ|জ[ঈই]ফ|দুর্বল|শায|জাল)[^।]{0,40}[।.]?\s*$/;

async function load(name) {
  const file = path.join(cache, `${name}.json`);
  if (!fs.existsSync(file)) {
    const res = await fetch(name === 'info' ? `${API}/info.json` : `${API}/editions/${name}.min.json`);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    fs.mkdirSync(cache, { recursive: true });
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

const clean = s => (s ?? '').replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n').trim();
const cleanEn = s =>
  clean(s)
    .replace(/<[^>]+>/g, '')
    .replace(/:(?=[A-Z"'“‘])/g, ': ')
    // The printed edition's own grade; every scholar's grade is listed separately
    .replace(/\s*\((?:[$s]ahih|hasan|da.?if)[^)]{0,20}\)\s*$/i, '');
const cleanBn = s => clean(s).replace(/^[।\s]+/, '').replace(/\[\d+\]/g, '');

/** "8.01" → "8a" (the usual way of citing Muslim), "402.2" → "402b", 41 → "41" */
function label(book, h) {
  if (book === 'muslim' && !h.arabicnumber) return null;
  const [n, sub] = String(book === 'muslim' ? h.arabicnumber : h.hadithnumber).split('.');
  return sub ? n + String.fromCharCode(96 + Number(sub)) : n;
}

function kindOf(grades) {
  if (grades.some(g => /ma?uq[uo]o?f|muquf|mauquf/i.test(g))) return 'c'; // statement of a Companion
  if (grades.some(g => /maqtu/i.test(g))) return 's'; // statement of a Successor
  return undefined;
}

const info = await load('info');
fs.rmSync(OUT, { recursive: true, force: true });
const index = [];

for (const book of BOOKS) {
  const [ara, eng, ben] = await Promise.all(['ara', 'eng', 'ben'].map(l => load(`${l}-${book.id}`)));
  const grades = new Map(info[book.id].hadiths.map(h => [h.hadithnumber, h.grades ?? []]));
  const E = new Map(eng.hadiths.map(h => [h.hadithnumber, h.text]));
  const B = new Map(ben.hadiths.map(h => [h.hadithnumber, h.text]));
  const list = ara.hadiths;
  const scholars = [];
  const chapters = new Map();
  const left = { noText: 0, notAuthentic: 0, ungraded: 0, weakVerdict: 0, merged: 0 };

  const chapterOf = i => {
    const own = list[i].reference?.book;
    if (own || book.id === 'ibnmajah') return own ?? 0; // Ibn Majah's 0 is his introduction
    const fixed = CHAPTER_FIXES[book.id]?.[list[i].hadithnumber];
    if (fixed) return fixed;
    let p = i, q = i;
    while (p >= 0 && !list[p].reference?.book) p--;
    while (q < list.length && !list[q].reference?.book) q++;
    if (p < 0) return null; // before the first chapter: Muslim's introduction
    if (list[p]?.reference.book !== list[q]?.reference.book) throw new Error(`${book.id} ${list[i].hadithnumber}: unclear chapter`);
    return list[p].reference.book;
  };

  let previous = null;
  list.forEach((h, i) => {
    const id = h.hadithnumber;
    let a = clean(h.text);
    for (const ch of REPAIRS[book.id]?.[id] ?? []) a = a.replace(/\uFFFD+/, ch);
    if (a.includes('\uFFFD')) throw new Error(`${book.id} ${id}: corrupted Arabic without a repair`);
    const e = cleanEn(E.get(id));
    const b = cleanBn(B.get(id));
    if (!a || (!e && !b)) return void left.noText++;

    const g = (grades.get(id) ?? []).filter(x => x.grade && x.grade !== '-');
    let main = 'Sahih';
    if (book.rule !== 'sahih') {
      const primary = g.find(x => x.name === book.rule);
      if (!primary) return void left.ungraded++;
      if (!accepted(primary.grade) || g.filter(x => accepted(x.grade)).length * 2 <= g.length) return void left.notAuthentic++;
      if (BN_WEAK_END.test(b)) return void left.weakVerdict++;
      main = /hasan/i.test(primary.grade) ? (/sahih/i.test(primary.grade) ? 'Hasan Sahih' : 'Hasan') : 'Sahih';
    }

    const chapter = chapterOf(i);
    if (chapter === null) return void left.noText++;
    const n = label(book.id, h);
    // Joint narrations are repeated under each of their numbers: show them once
    if (previous && previous.chapter === chapter && previous.item.a === a && previous.item.e === e && previous.item.b === b) {
      if (n) previous.item.n.push(n);
      left.merged++;
      return;
    }
    const ref = h.reference?.book && h.reference?.hadith ? [h.reference.book, h.reference.hadith] : undefined;
    const item = { n: n ? [n] : [], a, e, b };
    if (!n) item.x = id; // no standard number known: cite the continuous numbering instead
    if (ref || book.id === 'ibnmajah') item.r = ref ?? [0, h.reference.hadith];
    if (g.length) {
      item.q = main;
      item.g = g.map(x => {
        if (!scholars.includes(x.name)) scholars.push(x.name);
        return [scholars.indexOf(x.name), x.grade.replace(/\s+/g, ' ').trim()];
      });
      const k = kindOf([g.find(x => x.name === book.rule).grade]);
      if (k) item.k = k;
    }
    if (!chapters.has(chapter)) chapters.set(chapter, []);
    chapters.get(chapter).push(item);
    previous = { chapter, item };
  });

  const dir = path.join(OUT, book.id);
  fs.mkdirSync(dir, { recursive: true });
  const names = eng.metadata.sections;
  let bytes = 0;
  const meta = [...chapters].sort((x, y) => x[0] - y[0]).map(([id, raw]) => {
    const items = raw.map(it => corrected(book.id, it));
    const write = (name, data) => {
      const json = JSON.stringify(data);
      fs.writeFileSync(path.join(dir, String(id), `${name}.json`), json);
      return json;
    };
    fs.mkdirSync(path.join(dir, String(id)), { recursive: true });
    for (let p = 0; p * PART < items.length; p++) write(p, items.slice(p * PART, (p + 1) * PART));
    write('keys', items.map(it => (it.n.length ? it.n : [`x${it.x}`])));
    bytes += gzipSync(write('all', items)).length;
    const nums = items.flatMap(it => it.n).map(n => parseInt(n, 10));
    const name = id === 0 ? 'Introduction (Al-Muqaddimah)' : names[id];
    if (!name) throw new Error(`${book.id}: chapter ${id} has no name`);
    return { id, name: name.replace(/`/g, '‘').trim(), count: items.length, from: Math.min(...nums), to: Math.max(...nums) };
  });
  const count = meta.reduce((s, c) => s + c.count, 0);
  index.push({ id: book.id, name: book.name, arabic: book.arabic, author: book.author, count, mb: Math.max(0.1, Math.round(bytes / 1e5) / 10), scholars, chapters: meta });
  console.log(book.id.padEnd(9), 'source', list.length, '→ kept', count, JSON.stringify(left), 'chapters', meta.length);
}

fs.writeFileSync(path.join(root, 'src/data/hadithIndex.json'), JSON.stringify(index));
console.log('total', index.reduce((s, b) => s + b.count, 0));
