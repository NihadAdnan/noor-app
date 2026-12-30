/**
 * Builds public/search/<n>.json: where the word lists of the hadith library are not true.
 * The lists (library/v1/search, see build-search.mjs) also have the words that only stand in brackets, which are the
 * translator's own, and they were made before the corrections in src/data/hadithFixes.json. Library files never change
 * once published, so the difference is kept in the app: { word: [places to leave out, places to add] }, a place being
 * written as the distance from the one before.
 *
 * Run it after a change of hadithFixes.json, of withoutBrackets() or of wordsOf():
 *   node scripts/build-brackets.mjs [folder of the library]     // without a folder: library/v1
 */
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// The app's own files import each other without an ending
registerHooks({
  resolve: (name, context, next) => {
    try {
      return next(name, context);
    } catch (e) {
      if (name.startsWith('.')) return next(`${name}.ts`, context);
      throw e;
    }
  },
  load: (url, context, next) => (url.endsWith('.json') ? { format: 'json', source: fs.readFileSync(new URL(url)), shortCircuit: true } : next(url, context))
});
const { BRACKET_FILES, bracketFile, shardOf, wordsOf } = await import('../src/lib/searchText.ts');
const { withoutBrackets } = await import('../src/lib/searchQuery.ts');
const { correctHadith } = await import('../src/lib/hadithFixes.ts');

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const LIB = process.argv[2] ?? path.join(root, '../library/v1');
const OUT = path.join(root, 'public/search');
const read = file => JSON.parse(fs.readFileSync(path.join(LIB, `${file}.json`), 'utf8'));
const books = JSON.parse(fs.readFileSync(path.join(root, 'src/data/hadithIndex.json'), 'utf8'));

/** The same as in build-search.mjs */
function forms(word) {
  if (!/^[وفبلك][\u0600-\u06FF]{4}/.test(word)) return [word];
  const rest = word.slice(1);
  return [word, rest.startsWith('ال') && rest.length > 4 ? rest.slice(2) : rest.replace(/^ل(?=[\u0600-\u06FF]{4})/, '')];
}
const wordSet = (e, b, a) => new Set(wordsOf(`${e}\n${b}\n${a}`).flatMap(forms).filter(w => w.length > 1));

const shards = new Map(read('search/files').map(file => [file, read(`search/${file}`)]));
/** Words that are in nearly every hadith have no list */
const isCommon = word => shards.get(shardOf(word))?.[word] === 0;

const changes = new Map();
const note = (word, side, place) => {
  if (isCommon(word)) return;
  if (!changes.has(word)) changes.set(word, [[], []]);
  changes.get(word)[side].push(place);
};
let at = 0;
for (const book of books) {
  for (const chapter of book.chapters) {
    for (const old of read(`hadith/${book.id}/${chapter.id}/all`)) {
      const h = correctHadith(book.id, old);
      const listed = wordSet(old.e, old.b, old.a);
      const real = wordSet(withoutBrackets(h.e), withoutBrackets(h.b), withoutBrackets(h.a));
      for (const word of listed) if (!real.has(word)) note(word, 0, at);
      for (const word of real) if (!listed.has(word)) note(word, 1, at);
      at++;
    }
  }
}

const steps = list => list.map((place, i) => (i ? place - list[i - 1] : place));
const files = Array.from({ length: BRACKET_FILES }, () => ({}));
for (const [word, [out, add]] of changes) files[bracketFile(word)][word] = add.length ? [steps(out), steps(add)] : [steps(out)];
fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
let bytes = 0;
files.forEach((words, n) => {
  const text = JSON.stringify(words);
  bytes += Buffer.byteLength(text);
  fs.writeFileSync(path.join(OUT, `${n}.json`), text);
});
console.log('hadiths', at, 'words', changes.size, 'KB', Math.round(bytes / 1024));
