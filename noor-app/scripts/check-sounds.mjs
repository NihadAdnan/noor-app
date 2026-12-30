/**
 * Compares how the app says all 6236 ayahs (src/lib/transliterate.ts) with two independent works on the reading of Hafs,
 * sound by sound, and reads both spellings back into sounds to see that nothing was lost. Needs internet.
 *
 *  1. quranic-phonemizer (QUD, MIT licence): every consonant, vowel, length, doubling and joining
 *  2. quran-transcript (obadx, MIT licence): every consonant and long vowel
 *
 * Nothing of them is in the app. Every known difference is listed here with its reason; any other one is an error.
 */
import fs from 'node:fs';
import zlib from 'node:zlib';
import { soundsOf, spell, spellAyah } from './sounds.mjs';

const PHONEMIZER = 'https://raw.githubusercontent.com/QUD-Technologies/quranic-phonemizer/b1bbd775b653c1ff7e3708b1e7c05c85793f9526/tests/snapshots';
const TRANSCRIPT = 'https://raw.githubusercontent.com/obadx/quran-transcript/38f6b77769e8a5a10bd47680e7463fba38136860/quran-script/ref_norm_ph.txt';

const load = async url => {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} ${url}`);
  return Buffer.from(await answer.arrayBuffer());
};
const lines = data => zlib.gunzipSync(data).toString().trim().split('\n').map(line => JSON.parse(line));
const [phones, places, skeleton] = await Promise.all([
  load(`${PHONEMIZER}/phonemes/verse.jsonl.gz`).then(lines),
  load(`${PHONEMIZER}/head/word.jsonl.gz`).then(data => lines(data).map(x => x.ref)),
  load(TRANSCRIPT).then(data => [...data.toString()])
]);

const ayahs = [];
for (let s = 1; s <= 114; s++) {
  const { a } = JSON.parse(fs.readFileSync(new URL(`../public/quran/${s}.json`, import.meta.url), 'utf8'));
  a.forEach((text, i) => ayahs.push({ ref: `${s}:${i + 1}`, text }));
}
const problems = [];
const flat = (text, stops) => soundsOf(text, stops).flat().filter(x => x !== ' ');

/* ------------------------------------------------------------ 1. every sound */

/** The reference reads these with its other setting: with ص, and the "e" of 11:41 as an "i" */
const OTHER_READING = {
  '2:245': [' س u ط ', ' ص u ط '],
  '7:69': [' ب a س ط ', ' ب a ص ط '],
  '11:41': [' ر E ه ', ' ر I ه ']
};
const IPA = {
  'ʔ': 'ء', 'ħ': 'ح', 'ʕ': 'ع', j: 'ي', 'ð': 'ذ', 'ɣ': 'غ', 'ʒ': 'ج', 'θ': 'ث', x: 'خ', 'ʃ': 'ش', b: 'ب', s: 'س', m: 'م', l: 'ل', h: 'ه', r: 'ر',
  n: 'ن', d: 'د', k: 'ك', w: 'و', t: 'ت', q: 'ق', f: 'ف', z: 'ز', 'sˤ': 'ص', 'tˤ': 'ط', 'dˤ': 'ض', 'ðˤ': 'ظ', 'rˤ': 'ر', 'lˤ': 'ل', a: 'a', 'aˤ': 'a',
  i: 'i', u: 'u', 'a:': 'A', 'aˤ:': 'A', 'i:': 'I', 'u:': 'U', 'ŋ': '~', 'ñ': 'n~', 'm̃': 'm~', 'w̃': 'w~', 'j̃': 'j~', Q: ''
};
const fromIpa = token => {
  if (token in IPA) return IPA[token];
  const half = token.slice(0, token.length / 2);
  if (IPA[half] && half + half === token) return `${IPA[half]} ${IPA[half]}`;
  throw new Error(`Unknown sound ${token}`);
};
/** Sounds that are held in the nose have one sign in the reference */
const nasal = text => text
  .replace(/ م م /g, ' m~ ').replace(/ م (?=ب )/g, ' m~ ').replace(/ ن ن /g, ' n~ ')
  .replace(/ ŵ و /g, ' w~ ').replace(/ ŷ ي /g, ' j~ ').replace(/ ñ /g, ' ~ ');
let place = 0;
let compared = 0;
for (const { ref, text } of ayahs) {
  const theirs = [];
  for (; places[place]?.startsWith(`${ref}:`); place++) theirs.push(...phones[place].map(fromIpa).filter(Boolean));
  let mine = ` ${flat(text, false).join(' ')} `;
  if (OTHER_READING[ref]) {
    if (!mine.includes(OTHER_READING[ref][0])) problems.push(`${ref}: the special reading is missing`);
    mine = mine.replace(...OTHER_READING[ref]);
  }
  const other = ` ${theirs.join(' ')} `.replace(/ ~ (?=ب )/g, ' m~ ');
  compared += theirs.length;
  if (nasal(mine) !== other) problems.push(`${ref}\n  app  ${nasal(mine)}\n  ref  ${other}`);
}
console.log(`1. ${ayahs.length} ayahs, ${compared} sounds compared with quranic-phonemizer`);

/* ------------------------------------------------- 2. consonants and long vowels */

/*
 * Where the second work differs, the first one and the rules of reading agree with the app:
 * it leaves out the long "a" of "lillah" 14 times, says a "t" when stopping on ة with an "an" (9), does not shorten a long vowel
 * before a joining alif and a hidden n (15), writes one و of "awaw wanasaru" (2) and has its own signs for 11:41 and 41:44.
 */
const KNOWN = { 'ا<>': 14, '<>ا': 9, 'ه<>تا': 9, '<>ۥ': 5, 'و<>': 2, '<>ۦ': 1, 'ا<>ـ': 1, 'ء<>ٲ': 1 };
const LONG = { A: 'ا', E: 'ا', I: 'ۦ', U: 'ۥ', ñ: 'ں' };
const mine = [];
for (const { ref, text } of ayahs) {
  const sounds = flat(text, false);
  sounds.forEach((x, i) => {
    if ('aiuŵŷ'.includes(x) || x === sounds[i - 1]) return;
    mine.push([x === 'م' && sounds[i + 1] === 'ب' ? '۾' : (LONG[x] ?? x), ref]);
  });
}
const found = {};
let i = 0;
let j = 0;
while (i < mine.length && j < skeleton.length) {
  if (mine[i][0] === skeleton[j]) {
    i++;
    j++;
    continue;
  }
  let step = null;
  for (let d = 1; d < 14 && !step; d++) {
    for (let x = 0; x <= d && !step; x++) {
      if ([...Array(9).keys()].every(k => mine[i + x + k]?.[0] === skeleton[j + d - x + k])) step = [x, d - x];
    }
  }
  if (!step) {
    problems.push(`quran-transcript goes another way from ${mine[i][1]} on`);
    break;
  }
  const kind = `${mine.slice(i, i + step[0]).map(x => x[0]).join('')}<>${skeleton.slice(j, j + step[1]).join('')}`;
  (found[kind] ??= []).push(mine[i][1]);
  i += step[0];
  j += step[1];
}
for (const [kind, refs] of Object.entries(found)) {
  if (KNOWN[kind] !== refs.length) problems.push(`quran-transcript: "${kind}" ${refs.length} times, ${KNOWN[kind] ?? 0} known: ${refs.join(' ')}`);
}
console.log(`2. ${mine.length} consonants and long vowels compared with quran-transcript, ${Object.values(found).flat().length} known differences`);

/* ------------------------------------------------------- 3. read back from the letters */

const VOWEL_EN = { a: 'a', i: 'i', u: 'u', ā: 'A', ī: 'I', ū: 'U', ē: 'E' };
const EN = {
  '’': 'ء', b: 'ب', t: 'ت', th: 'ث', j: 'ج', ḥ: 'ح', kh: 'خ', d: 'د', dh: 'ذ', r: 'ر', z: 'ز', s: 'س', sh: 'ش', ṣ: 'ص', ḍ: 'ض', ṭ: 'ط', ẓ: 'ظ',
  '‘': 'ع', gh: 'غ', f: 'ف', q: 'ق', k: 'ك', l: 'ل', m: 'م', n: 'ن', h: 'ه', w: 'و', y: 'ي'
};
function readEnglish(text) {
  const out = [];
  for (const word of text.toLowerCase().replace(/,/g, '').split(' ')) {
    if (VOWEL_EN[word[0]]) out.push('ء');
    for (let k = 0; k < word.length; k++) {
      const two = word.slice(k, k + 2);
      if (word[k] === '-') continue;
      if (word[k] === 'ⁿ') out.push(word[k + 1] === 'w' ? 'ŵ' : 'ŷ'), k++;
      else if (EN[two]) out.push(EN[two]), k++;
      else out.push(VOWEL_EN[word[k]] ?? EN[word[k]] ?? `?${word[k]}`);
    }
  }
  return out;
}
const BN = {
  '’': 'ء', ব: 'ب', ত: 'ت', ছ: 'ث', জ: 'ج', 'হ়': 'ح', খ: 'خ', দ: 'د', য: 'ذ', র: 'ر', 'জ়': 'ز', স: 'س', শ: 'ش', 'স়': 'ص', 'দ়': 'ض', 'ত়': 'ط', 'য্ব': 'ظ',
  '‘': 'ع', গ: 'غ', ফ: 'ف', 'ক়': 'ق', ক: 'ك', ল: 'ل', ম: 'م', ন: 'ن', হ: 'ه', 'া-': 'A', 'া': 'a', 'ি': 'i', 'ী': 'I', 'ু': 'u', 'ূ': 'U', 'ে-': 'E',
  'আ-': 'A', আ: 'a', ই: 'i', ঈ: 'I', উ: 'u', ঊ: 'U'
};
/** Glides, longest first. An independent ই or উ is a vowel only after a hamza or an ain, or at the start of a word */
const GLIDES = [['ইয়্য', ['ي', 'ي']], ['য়্য', ['ي', 'ي']], ['ওয়', ['و']], ['ইয়', ['ي']], ['য়', ['ي']], ['ওঁ', ['ŵ']], ['ইঁ', ['ŷ']], ['ও', ['و']]];
const isSign = c => /[\u09BE-\u09CC]/.test(c ?? '');
function readBangla(text) {
  const out = [];
  for (const word of text.normalize('NFC').replace(/[,\u200C]/g, '').split(' ')) {
    let k = 0;
    const at = (n, s) => word.startsWith(s, n);
    if (/^[আইঈউঊ]/.test(word) && !(/^ইয়/.test(word.normalize('NFC')))) out.push('ء');
    if (at(0, 'ইয়্য')) out.push('ء');
    while (k < word.length) {
      if (word[k] === '\u09CD') {
        k++;
        continue;
      }
      const isFull = k === 0 || '’‘'.includes(word[k - 1]);
      // "iyyaka": the i and the glide are one letter
      if (isFull && at(k, 'ইয়্য')) out.push('i');
      const glide = GLIDES.find(([s]) => at(k, s));
      if (glide && !(isFull && word[k] === 'ই' && !at(k, 'ইয়'))) {
        const [s, sounds] = glide;
        // A glide that closes the syllable has no vowel sign after it
        if (s === 'ওয়' || s === 'ইয়' || s === 'য়') {
          if (isSign(word[k + s.length])) {
            out.push(...sounds);
            k += s.length;
            continue;
          }
        } else {
          out.push(...sounds);
          k += s.length;
          continue;
        }
      }
      if (word[k] === 'ই' && !isFull) {
        out.push('ي');
        k++;
        continue;
      }
      const size = [3, 2, 1].find(n => BN[word.slice(k, k + n)]);
      if (!size) {
        out.push(`?${word[k]}`);
        k++;
        continue;
      }
      out.push(BN[word.slice(k, k + size)]);
      k += size;
    }
  }
  return out;
}
const read = { en: readEnglish, bn: readBangla };
const lost = { en: 0, bn: 0 };
for (const { ref, text } of ayahs) {
  const words = spell(text);
  if (words.length !== soundsOf(text).length) problems.push(`${ref}: a word is missing`);
  // The hidden n is written as an n
  const sounds = flat(text, true).join('').replaceAll('ñ', 'ن');
  for (const script of ['en', 'bn']) {
    const again = read[script](spellAyah(words, script)).join('');
    if (again !== sounds && lost[script]++ < 6) problems.push(`${ref} ${script}: ${spellAyah(words, script)}\n  said ${sounds}\n  read ${again}`);
  }
}
console.log(`3. Read back: ${lost.en} ayahs differ in English letters, ${lost.bn} in Bangla letters`);

if (problems.length) {
  console.error(problems.slice(0, 40).join('\n'));
  console.error(`${problems.length} problems`);
  process.exit(1);
}
console.log('Every sound is right');
