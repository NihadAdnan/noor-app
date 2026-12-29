/**
 * Puts the Arabic text of the Quran in public/quran/<surah>.json: node scripts/build-quran.mjs [file from tanzil.net]
 *
 * Source: Tanzil Quran Text, Uthmani, version 1.1 (tanzil.net, CC BY 3.0). It may be copied but NOT changed: this script copies it
 * letter for letter. Only the bismillah that Tanzil writes before the first ayah of a surah is left out; the app shows it above.
 * The translations in the files (e: Sahih International, b: Muhiuddin Khan) are not touched.
 *
 * Until version 2.3 the app had Tanzil 1.0. That text writes a small meem after most tanweens, which only some fonts hide: Amiri
 * showed about 6,600 of them where no "m" is said. Do not go back to it, and check a new text with scripts/check-texts.mjs.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const URL_ = 'https://tanzil.net/pub/download/index.php?quranType=uthmani&marks=true&sajdah=true&rub=true&alef=true&tatweel=true&outType=txt-2&agree=true';
const raw = process.argv[2] ? fs.readFileSync(process.argv[2], 'utf8') : await (await fetch(URL_)).text();
if (!raw.includes('Tanzil Quran Text (Uthmani, Version 1.1)')) throw new Error('This is not Tanzil Uthmani 1.1');

const surahs = JSON.parse(fs.readFileSync(path.join(root, 'src/data/surahIndex.json'), 'utf8'));
const lines = raw.split(/\r?\n/).map(l => /^(\d+)\|(\d+)\|(.+)$/.exec(l)).filter(Boolean);
if (lines.length !== 6236) throw new Error(`${lines.length} ayahs instead of 6236`);
// Compared by its letters: in 95:1 and 97:1 the first one is doubled, because it joins the surah before
const letters = s => s.replace(/[^\u0621-\u063A\u0641-\u064A\u0671 ]/g, '');
const BISMILLAH = 'بسم ٱلله ٱلرحمن ٱلرحيم';

let at = 0;
for (const { number, numberOfAyahs } of surahs) {
  const file = path.join(root, `public/quran/${number}.json`);
  const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  data.a = lines.slice(at, at + numberOfAyahs).map(([, s, a, text], i) => {
    if (Number(s) !== number || Number(a) !== i + 1) throw new Error(`Expected ${number}:${i + 1}, found ${s}:${a}`);
    if (i > 0 || number === 1 || number === 9) return text;
    const words = text.split(' ');
    if (letters(words.slice(0, 4).join(' ')) !== BISMILLAH || words.length < 5) throw new Error(`${number}:1 has no bismillah`);
    return words.slice(4).join(' ');
  });
  at += numberOfAyahs;
  fs.writeFileSync(file, JSON.stringify(data));
}
console.log(`${at} ayahs written`);
