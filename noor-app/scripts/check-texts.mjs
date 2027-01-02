/**
 * Checks the sacred texts of the app. Run it after every change to them: node scripts/check-texts.mjs
 *  - the Quran: every ayah is there and its Arabic is still, letter for letter, what Tanzil 1.1 has
 *  - the Quran in Bangla and English letters: the same as when every ayah was compared (scripts/check-sounds.mjs)
 *  - duas, names, reminders and daily verses that cite the Quran: the Arabic they quote is in the ayah they cite
 *  - the topics of the Hadith page: every chapter is in exactly one
 *  - hadiths: the same for what cites a hadith; the hadith it opens is there; every correction belongs to a hadith (needs ../library/v1)
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DUAS } from '../src/data/duas.ts';
import { DAILY_HADITHS, DAILY_VERSES, TASBIH_PRESETS } from '../src/data/islamicData.ts';
import { HADITH_TOPICS } from '../src/data/hadithTopics.ts';
import { NAMES_OF_ALLAH } from '../src/data/namesOfAllah.ts';
import { SALAH_REMINDERS } from '../src/data/salahReminders.ts';
import { spell, spellAyah } from './sounds.mjs';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = file => JSON.parse(fs.readFileSync(path.join(root, file), 'utf8'));
const problems = [];

/** sha256 of all 6236 ayahs of Tanzil Uthmani 1.1, without the bismillah before the first ayah of a surah */
const TANZIL = '3a802babd61fd0835121feea6c054e16df4809417968e1f7b58aa18cdbae6e66';

const surahs = read('src/data/surahIndex.json');
const quran = surahs.map(({ number, numberOfAyahs }) => {
  const s = read(`public/quran/${number}.json`);
  for (const k of ['a', 'e', 'b']) {
    if (s[k].length !== numberOfAyahs) problems.push(`Surah ${number}: ${s[k].length} of ${numberOfAyahs} ayahs in "${k}"`);
    s[k].forEach((text, i) => /^\s*$|\uFFFD|<|&\w+;/.test(text) && problems.push(`${number}:${i + 1} has a damaged text in "${k}"`));
  }
  return s;
});
const hash = createHash('sha256').update(quran.flatMap(s => s.a).join('\n')).digest('hex');
if (surahs.length !== 114 || quran.flatMap(s => s.a).length !== 6236) problems.push('The Quran does not have 114 surahs and 6236 ayahs');
if (hash !== TANZIL) problems.push(`The Arabic of the Quran was changed (${hash})`);

/** sha256 of the whole Quran as the app spells it. Only write a new one here after `npm run check-sounds` */
const SPELLED = {
  bn: '2a8439f4b63763bca0db68a036f7728dd515eee7bf375e4b65ebf1618726a9bb',
  en: 'eafce67b5c3f14c122a01725171e3885a5b6b4f1860969214e4da228cbd7d437',
};
for (const script of ['bn', 'en']) {
  const text = quran.flatMap(s => s.a.map(a => spellAyah(spell(a), script))).join('\n');
  const now = createHash('sha256').update(text).digest('hex');
  if (now !== SPELLED[script]) problems.push(`The Quran in ${script === 'bn' ? 'Bangla' : 'English'} letters was changed (${now}). Run: npm run check-sounds`);
}

/* ------------------------------------------------------ what the app quotes */

/** The Arabic by its letters: the Quran's spelling and the usual one differ in alifs and hamzas */
const letters = s => s
  .replace(/و\u0670(?=[ةت])/g, 'ا')
  .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u200C-\u200F]/g, '')
  .replace(/[أإآٱاؤئء]/g, '')
  .replace(/ى/g, 'ي')
  .replace(/ة/g, 'ه')
  .replace(/[^\u0621-\u064A]+/g, ' ')
  .trim();
const plain = s => s.normalize('NFC').toLowerCase().replace(/ﷺ/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
/** Every piece between dots of omission is in the source */
const quoted = (text, source, by) => text.split(/…|\.\.\./).map(by).filter(Boolean).every(piece => ` ${by(source)} `.includes(` ${piece} `));

function ayahsOf(reference) {
  const [, s, from, to] = /(\d+):(\d+)(?:[–-](\d+))?/.exec(reference);
  const cut = k => quran[s - 1][k].slice(from - 1, to ?? from).join(' ');
  return { a: cut('a'), e: cut('e'), b: cut('b') };
}

const library = path.join(root, '../library/v1/hadith');
if (fs.existsSync(library)) {
  const fixes = read('src/data/hadithFixes.json');
  const index = read('src/data/hadithIndex.json');
  const books = new Map(index.map(book => [book.id, new Map()]));
  for (const { id, chapters } of index) {
    for (const c of chapters) {
      for (const h of JSON.parse(fs.readFileSync(path.join(library, id, String(c.id), 'all.json'), 'utf8'))) {
        const key = h.n[0] ?? `x${h.x}`;
        for (const n of h.n.length ? h.n : [key]) books.get(id).set(n, { ...h, ...fixes[id]?.[key], key, chapter: c.id });
      }
    }
  }
  for (const [book, list] of Object.entries(fixes)) {
    for (const [n, fix] of Object.entries(list)) {
      if (books.get(book)?.get(n)?.key !== n) problems.push(`Correction for ${book} ${n}, which is not in the library`);
      if (Object.keys(fix).some(k => !['a', 'e', 'b', 'part'].includes(k)) || fix.a === '') problems.push(`Correction for ${book} ${n} is not valid`);
    }
  }

  const opened = (view, name) => {
    const h = books.get(view.book)?.get(view.target);
    if (!h || h.chapter !== view.chapter) problems.push(`${name}: opens a hadith that is not there`);
    return h;
  };
  /** "Sunan Abi Dawud 1319" */
  const cited = reference => {
    const book = index.find(b => reference.startsWith(b.name));
    const n = /\d+[a-z]?/.exec(reference)?.[0];
    return book && (books.get(book.id).get(n) ?? books.get(book.id).get(`${n}a`));
  };
  const check = (name, ok) => ok || problems.push(`${name}: not word for word in its source`);

  for (const d of DUAS) {
    const source = d.hadith ? opened(d.hadith, d.id) : ayahsOf(d.reference);
    if (source) check(d.id, quoted(d.arabic, source.a, letters));
    if (source?.q && source.q !== d.grade) problems.push(`${d.id}: its grade is ${source.q}`);
  }
  for (const r of SALAH_REMINDERS) {
    const source = r.ref.startsWith('Quran') ? ayahsOf(r.ref) : cited(r.ref);
    check(`Reminder ${r.ref}`, source && quoted(r.en, source.e, plain) && quoted(r.bn, source.b, plain));
  }
  for (const v of DAILY_VERSES) {
    const source = ayahsOf(v.reference);
    check(v.reference, quoted(v.arabic.replace('۝', ' '), source.a, letters) && quoted(v.english, source.e, plain) && quoted(v.bangla, source.b, plain));
  }
  for (const h of DAILY_HADITHS) {
    const source = opened(h.view, h.source);
    if (source) check(h.source, quoted(h.arabic, source.a, letters) && quoted(h.bangla, source.b, plain));
  }
  for (const p of TASBIH_PRESETS) opened(p.hadith, p.id);
} else console.log('No ../library/v1 here: the hadiths and what cites them were not checked');

/** Names whose verse has another grammatical form of the word (لمحي، وال، المتعال، مالك، ذي، لهاد): read by a person */
const OTHER_FORM = [60, 77, 78, 84, 85, 94];
for (const n of NAMES_OF_ALLAH) {
  if (!n.quran || OTHER_FORM.includes(n.number)) continue;
  const name = letters(n.arabic).replace(/^ل/, '');
  if (!letters(ayahsOf(n.quran).a).split(' ').some(w => w.includes(name))) problems.push(`Name ${n.number} is not in ${n.quran}`);
}

/** Every chapter of the seven books is in one topic of the Hadith page */
const inTopics = HADITH_TOPICS.flatMap(t => Object.entries(t.in).flatMap(([book, ids]) => ids.map(id => `${book}/${id}`)));
const chapters = read('src/data/hadithIndex.json').flatMap(b => b.chapters.map(c => `${b.id}/${c.id}`));
for (const c of chapters) {
  const times = inTopics.filter(x => x === c).length;
  if (times !== 1) problems.push(`Hadith chapter ${c} is in ${times} topics`);
}
for (const c of inTopics) if (!chapters.includes(c)) problems.push(`There is no hadith chapter ${c}`);

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('The texts are right');
