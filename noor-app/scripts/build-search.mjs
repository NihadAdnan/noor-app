/**
 * Builds the word index of the hadith library: library/v1/search/<first two letters>.json
 * Run after build-hadith.mjs: node scripts/build-search.mjs
 *
 * A file holds { word: [places] }. A place is the number of a hadith counted through all books in the
 * order of hadithIndex.json, written as the distance from the one before. 0 instead of a list = the word
 * is in so many hadiths ("the", "said") that searching for it is pointless.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { shardOf, wordsOf } from '../src/lib/searchText.ts';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = path.join(root, '../library/v1');
const books = JSON.parse(fs.readFileSync(path.join(root, 'src/data/hadithIndex.json'), 'utf8'));
const total = books.reduce((s, b) => s + b.count, 0);

/** "والصلاه" and "بصلاه" are also found as "صلاه" */
function forms(word) {
  if (!/^[وفبلك][\u0600-\u06FF]{4}/.test(word)) return [word];
  const rest = word.slice(1);
  return [word, rest.startsWith('ال') && rest.length > 4 ? rest.slice(2) : rest.replace(/^ل(?=[\u0600-\u06FF]{4})/, '')];
}

const places = new Map();
let at = 0;
for (const book of books) {
  for (const chapter of book.chapters) {
    const list = JSON.parse(fs.readFileSync(path.join(LIB, 'hadith', book.id, String(chapter.id), 'all.json'), 'utf8'));
    if (list.length !== chapter.count) throw new Error(`${book.id}/${chapter.id}: ${list.length} hadiths, the index says ${chapter.count}`);
    for (const h of list) {
      for (const w of new Set(wordsOf(`${h.e}\n${h.b}\n${h.a}`).flatMap(forms))) {
        const seen = places.get(w);
        if (seen) seen.push(at);
        else places.set(w, [at]);
      }
      at++;
    }
  }
}

const shards = new Map();
for (const [word, list] of places) {
  const key = shardOf(word);
  if (!shards.has(key)) shards.set(key, {});
  shards.get(key)[word] = list.length > total * 0.15 ? 0 : list.map((p, i) => (i ? p - list[i - 1] : p));
}
const OUT = path.join(LIB, 'search');
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
for (const [key, words] of shards) fs.writeFileSync(path.join(OUT, `${key}.json`), JSON.stringify(words));
// So that the app can tell "no such word" from "no internet"
fs.writeFileSync(path.join(OUT, 'files.json'), JSON.stringify([...shards.keys()]));
console.log('hadiths', at, 'words', places.size, 'files', shards.size);
