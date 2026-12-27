/*
 * How a hadith is laid out. Only spaces and punctuation marks are tidied; no word is changed, added or left out.
 */

const MARKS = '[\\u0610-\\u061A\\u064B-\\u065F\\u0670]*';

/** Finds words whether or not they carry vowel marks */
const words = (text: string) =>
  new RegExp(`\\s(?=${[...text].map(c => (c === ' ' ? '\\s+' : `${c === 'ا' ? '[اأإ]' : c === 'ى' ? '[ىي]' : c}${MARKS}`)).join('')}\\s)`);

/** Two compilers often add their own note after a hadith, and begin it with their name */
const NOTE_START: Record<string, RegExp> = {
  tirmidhi: words('قال ابو عيسى'),
  abudawud: words('قال ابو داود')
};

const quotes = (text: string) => text.split('"').length - 1;

/** The hadith, and the note of its compiler if there is one that clearly stands apart */
export function splitNote(book: string, arabic: string): { hadith: string; note: string } {
  const at = NOTE_START[book]?.exec(arabic)?.index ?? -1;
  // Not inside a quotation, not at the very start, and without a further quoted narration in it
  if (at < 40 || quotes(arabic.slice(0, at)) % 2 || quotes(arabic.slice(at))) return { hadith: arabic, note: '' };
  return { hadith: arabic.slice(0, at).trim(), note: arabic.slice(at).trim() };
}

export interface ArabicPiece {
  text: string;
  quoted: boolean;
}

/** The Arabic with its quoted words apart, in Arabic quotation marks */
export function arabicPieces(arabic: string): ArabicPiece[] {
  const text = arabic.replace(/[\u200E\u200F]/g, '').replace(/\s+/g, ' ').replace(/ ([.،؛])/g, '$1').trim();
  const parts = text.split('"');
  // A missing quotation mark: nobody can say what is quoted
  if (parts.length % 2 === 0) return [{ text, quoted: false }];
  return parts.flatMap((part, i): ArabicPiece[] => {
    if (i % 2) return part.trim() ? [{ text: `«${part.trim()}»`, quoted: true }] : [];
    if (!part.trim()) return part ? [{ text: ' ', quoted: false }] : [];
    // The full stop belongs to the closing mark, not to a new line
    return [{ text: i ? part.replace(/^ (?=[.،؛])/, '') : part, quoted: false }];
  });
}

/** The narrator as a line of its own, when the translation begins with one */
export function splitNarrator(text: string): { narrator: string; rest: string } {
  const start = /^(Narrated [^:\n]{2,90}:|[^।\n]{3,90}বর্ণিত(?: আছে)?\s*।)\s*(?=\S)/.exec(text);
  return start ? { narrator: start[1], rest: text.slice(start[0].length) } : { narrator: '', rest: text };
}

/** Some translations have their colon in the wrong place: "narrated that :the Prophet said" */
export const tidyEnglish = (text: string) => text.replace(/\bthat :(?=\S)/g, 'that ').replace(/ :(?=[^\s)])/g, ': ');
