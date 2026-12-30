import { normalize, sameWords, wordsOf } from './searchText';

/*
 * What somebody types in a search: words, "exact words" between quotation marks, and -words to leave out.
 */

export interface Query {
  /** Every word, also those between quotation marks */
  words: string[];
  phrases: string[][];
  without: string[];
}

export function parseQuery(typed: string): Query {
  const phrases: string[][] = [];
  const without: string[] = [];
  const rest = typed
    // Letters of Urdu and Persian keyboards
    .replace(/[ہھە]/g, 'ه').replace(/ک/g, 'ك').replace(/ی/g, 'ي')
    .replace(/["“”„«]([^"“”„«»]+)["“”»]/g, (_, phrase: string) => {
      const words = wordsOf(phrase);
      if (words.length > 1) phrases.push(words);
      return ` ${phrase} `;
    })
    .replace(/(^|\s)[-–−](\p{L}[^\s]*)/gu, (_, space: string, word: string) => {
      without.push(...wordsOf(word));
      return space;
    });
  return { words: [...new Set(wordsOf(rest))], phrases, without };
}

/**
 * A translation without what stands in brackets: those words are the translator's explanation, they are not in the
 * Quran or the hadith itself. Spaces take their place, so every other word keeps its position. Arabic originals are
 * left as they are: there the brackets hold the text itself.
 */
export function withoutBrackets(text: string): string {
  if (!/[([{]/.test(text)) return text;
  const open: Array<{ sign: string; at: number }> = [];
  let out = text;
  for (const { 0: sign, index } of text.matchAll(/[()[\]{}]/g)) {
    const pair = ')]}'.indexOf(sign);
    if (pair < 0) {
      open.push({ sign, at: index });
      continue;
    }
    // A bracket without its partner hides nothing
    const from = open.findLastIndex(o => o.sign === '([{'[pair]);
    if (from < 0) continue;
    const { at } = open[from];
    open.length = from;
    const inside = text.slice(at, index + 1);
    if (/[\u0621-\u064A]/.test(inside) && !/[a-z\u0980-\u09FF]/i.test(inside)) continue;
    out = out.slice(0, at) + ' '.repeat(inside.length) + out.slice(index + 1);
  }
  return out;
}

const WORD = /[\p{L}\p{M}\p{N}'’‘`´]+/gu;

/** The same word as wordsOf() leaves it; '' for a single letter */
const plain = (word: string) => wordsOf(word)[0] ?? '';

/** Whether a word of a text is one that was searched. Arabic words may have و, ف, ب, ل or ك before them. */
export function isSearched(word: string, searched: string[]): boolean {
  const own = plain(word);
  if (!own) return false;
  const forms = /^[وفبلك][\u0600-\u06FF]{3}/.test(own) ? [own, own.slice(1).replace(/^(?:ال|ل(?=[\u0600-\u06FF]{4}))/, '')] : [own];
  return searched.some(s => sameWords(s).some(name => forms.some(f => f.startsWith(name))));
}

/** Whether the words stand in this order, next to each other. The last one may go on: "pray" finds "prayer". */
export function hasPhrase(text: string, phrase: string[]): boolean {
  return ` ${wordsOf(withoutBrackets(text)).join(' ')}`.includes(` ${phrase.join(' ')}`);
}

export interface Piece {
  text: string;
  isHit: boolean;
}

/**
 * The text in pieces, with the searched words apart. Words in brackets are shown, but never marked.
 * from: what is before it is left out. The whole text is needed, to know what is in brackets.
 */
export function markWords(text: string, searched: string[], from = 0): Piece[] {
  const out: Piece[] = [];
  let at = from;
  for (const match of withoutBrackets(text).matchAll(WORD)) {
    if (match.index < from || !isSearched(match[0], searched)) continue;
    if (match.index > at) out.push({ text: text.slice(at, match.index), isHit: false });
    out.push({ text: match[0], isHit: true });
    at = match.index + match[0].length;
  }
  if (at < text.length) out.push({ text: text.slice(at), isHit: false });
  return out;
}

/** How many different searched words are in a text, and where the first one is */
export function findWords(text: string, searched: string[]): { count: number; at: number } {
  const left = new Set(searched);
  let at = -1;
  for (const match of withoutBrackets(text).matchAll(WORD)) {
    for (const s of left) {
      if (!isSearched(match[0], [s])) continue;
      left.delete(s);
      if (at < 0) at = match.index;
    }
    if (!left.size) break;
  }
  return { count: searched.length - left.size, at };
}

/** How many letters differ between two words; stops counting above `most` */
export function distance(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before = Array.from({ length: b.length + 1 }, (_, i) => i);
  let beforeThat: number[] = [];
  for (let i = 1; i <= a.length; i++) {
    const row = [i];
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(before[j] + 1, row[j - 1] + 1, before[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      // Two letters that changed places count once
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) row[j] = Math.min(row[j], beforeThat[j - 2] + 1);
    }
    beforeThat = before;
    before = row;
  }
  return before[b.length];
}

/** Names from another alphabet are spelled in many ways: Baqara, Bakarah and Al-Baqarah; বাকারা and বাক্বারাহ */
export function foldName(name: string): string {
  return normalize(name)
    .replace(/^(?:al|an|ar|as|ash|at|ad|az|adh|আল|আন|আর|আস|আশ|আত|আদ|আয|আয\u09BC|আছ|আজ|আয়)[-\s]+/, '')
    .replace(/[^\p{L}\p{M}\p{N}]/gu, '')
    .replace(/^(?:surah?|সূরা|সুরা)/, '')
    .replace(/q/g, 'k').replace(/ph/g, 'f').replace(/ee|ii|y(?=[^aeiou]|$)/g, 'i').replace(/oo|ou/g, 'u').replace(/([a-z])\1+/g, '$1').replace(/h$/, '')
    .replace(/ী/g, 'ি').replace(/ূ/g, 'ু').replace(/[শষ]/g, 'স').replace(/ণ/g, 'ন').replace(/য(?!\u09BC)/g, 'জ').replace(/্ব/g, '').replace(/(.)্\1/g, '$1').replace(/হ$/, '');
}
