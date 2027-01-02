/*
 * The first two hadiths of every chapter, put inside the app, so that a chapter opens at once: a file that few people have
 * read takes up to a second from the library. They are copied from the library as they are, letter by letter. The corrections are
 * applied when they are read, as for every other file (src/lib/hadithFixes.ts).
 * Also the numbers of all hadiths, so that "Bukhari 52" is found without asking for a file first.
 *
 * node scripts/build-hadith-first.mjs     (run it again when the library gets a new version)
 */
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const LIBRARY = process.env.VITE_LIBRARY_URL ?? 'https://noor-app-library.pages.dev';
const FIRST = 2;
const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, 'public/hadith');
const books = JSON.parse(readFileSync(path.join(root, 'src/data/hadithIndex.json'), 'utf8'));

async function read(file) {
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(`${LIBRARY}/v1/hadith/${file}.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status} ${file}`);
      return await res.json();
    } catch (e) {
      if (attempt > 3) throw e;
    }
  }
}

const jobs = books.flatMap(b => b.chapters.map(c => ({ book: b.id, chapter: c.id, count: c.count })));
const keys = Object.fromEntries(books.map(b => [b.id, {}]));
const files = [];
await Promise.all(Array.from({ length: 8 }, async () => {
  for (let job = jobs.shift(); job; job = jobs.shift()) {
    const { book, chapter, count } = job;
    const [part, numbers] = await Promise.all([read(`${book}/${chapter}/0`), read(`${book}/${chapter}/keys`)]);
    if (numbers.length !== count) throw new Error(`${book}/${chapter}: ${numbers.length} numbers for ${count} hadiths`);
    files.push([`${book}/${chapter}.json`, JSON.stringify(part.slice(0, FIRST))]);
    keys[book][chapter] = numbers;
  }
}));
// Only when everything has arrived
rmSync(out, { recursive: true, force: true });
for (const [name, text] of [...files, ...Object.entries(keys).map(([book, all]) => [`${book}/keys.json`, JSON.stringify(all)])]) {
  mkdirSync(path.join(out, path.dirname(name)), { recursive: true });
  writeFileSync(path.join(out, name), text);
}
console.log(`${files.length} chapters, ${(files.reduce((n, [, t]) => n + Buffer.byteLength(t), 0) / 1e6).toFixed(2)} MB`);
