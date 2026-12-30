/* Shared by the app and scripts/build-search.mjs: both must read words in exactly the same way. */

/** Ignores case, Arabic vowel marks and common spelling variants, so typed text matches the book's text. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640\u200C-\u200F]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[‘’`´]/g, "'")
    .replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x09e6))
    .normalize('NFC')
    // Bangla spellings differ between translators: নিয়ত, নিয়াত and নিয়্যাত are the same word
    .replace(/\u09CD\u09AF/g, '')
    .replace(/\u09AF\u09BC\u09BE/g, '\u09AF\u09BC');
}

/** The words of a text: Qur'an is one word, Arabic ones are without the article ال. A single letter is not a word to search for. */
export function wordsOf(text: string): string[] {
  return (normalize(text).replace(/'/g, '').match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
    .filter(w => w.length > 1)
    .map(w => (w.startsWith('ال') && w.length > 4 ? w.slice(2) : w));
}

/** Names of the same thing, as different translators write them. Each list is written as normalize() leaves it. */
const SAME: string[][] = [
  ['নামায', 'নামাজ', 'নামায\u09BC', 'সালাত', 'সালাহ', 'সলাত', 'সলাহ', 'ছালাত', 'ছালাহ'],
  // Fasting: রোজা, রোযা, সিয়াম, সাওম
  ['রোজা', 'রোযা', 'সিয\u09BCম', 'ছিয\u09BCম', 'সাওম', 'সওম', 'ছাওম', 'ছওম'],
  ['রমজান', 'রমযান', 'রমাযান', 'রামাযান', 'রামাজান', 'রমাদান', 'রামাদান', 'রমাদ্বান']
];

/** A searched word and its other names, endings kept: নামাজের → নামাযের, সালাতের … */
export function sameWords(word: string): string[] {
  for (const names of SAME) {
    const name = names.filter(n => word.startsWith(n)).sort((a, b) => b.length - a.length)[0];
    if (name) return names.map(n => n + word.slice(name.length));
  }
  return [word];
}

/** Whether a short text (a name, a title) has every searched word, in any spelling */
export function hasWords(text: string, query: string): boolean {
  const where = normalize(text);
  return normalize(query).trim().split(/\s+/).every(w => sameWords(w).some(n => where.includes(n)));
}

/** Words are kept in files by their first two letters */
export function shardOf(word: string): string {
  return [0, 1].map(i => word.charCodeAt(i).toString(16)).join('-');
}
