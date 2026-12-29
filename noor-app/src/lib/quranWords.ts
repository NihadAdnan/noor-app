const PAUSE = /^[\u06D6-\u06DC\u06DE\u06E9]+$/;

/**
 * The words of an ayah, without the pause marks between them. Word 1, 2, 3… are also the numbers of the
 * recordings on audio.qurancdn.com and of the word times; both take "Il Yasin" (37:130) as one word, and
 * "ba'da ma" (2:181, 8:6, 13:37).
 */
const oneWord = (ayah: string) => ayah.trim().replace('إِلْ يَاسِينَ', 'إِلْ\u2009يَاسِينَ').replace('بَعْدَ مَا', 'بَعْدَ\u2009مَا');

export const splitWords = (ayah: string): string[] =>
  oneWord(ayah).split(/[ \u00A0]+/).filter(word => !PAUSE.test(word));

/** The ayah in parts of a few words to say after the reciter, as [first word, last word]. It parts at the pause marks where it can. */
export function phrases(ayah: string): Array<[number, number]> {
  const count = splitWords(ayah).length;
  if (count <= 3) return [[0, count - 1]];
  const pauses = new Set<number>();
  let word = -1;
  for (const token of oneWord(ayah).split(/[ \u00A0]+/)) {
    if (!PAUSE.test(token)) word++;
    // U+06D9 says: do not pause here
    else if (!token.includes('\u06D9')) pauses.add(word);
  }
  const size = count <= 12 ? 3 : count <= 40 ? 4 : 6;
  const parts: Array<[number, number]> = [];
  let from = 0;
  for (let i = 0; i < count; i++) {
    const length = i - from + 1;
    const left = count - i - 1;
    if (left === 0 || (left > 1 && (length >= size || (length > 1 && pauses.has(i))))) {
      parts.push([from, i]);
      from = i + 1;
    }
  }
  return parts;
}
