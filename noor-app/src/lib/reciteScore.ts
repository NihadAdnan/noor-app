/*
 * Compares what was heard in a recitation with the words of the Quran.
 * It only judges whether each word was said. Vowels and tajweed are for a teacher.
 */

/** The letters the listening model writes, in its own order. 0 = nothing, 1 = a space */
const LETTERS = ['', ' ', ...'ءابةتثجحخدذرزسشصضطظعغفقكلمنهوي'];
const KNOWN = new Set(LETTERS.slice(2));
const PLAIN: Record<string, string> = { ٱ: 'ا', أ: 'ا', إ: 'ا', آ: 'ا', ؤ: 'و', ئ: 'ي', ى: 'ي' };

/** A word of the Quran, spelled as the model writes it: without marks, and with the long vowels that are heard */
export function plainWord(word: string): string {
  const text = word
    .replace(/[\u0610-\u061A\u064B-\u065F\u06D6-\u06ED\u0640]/g, '')
    .replace(/ى\u0670/g, 'ا')
    .replace(/(?<=[صزح][لكي])و\u0670/g, 'ا')
    .replace(/\u0670/g, 'ا');
  return [...text].map(c => PLAIN[c] ?? c).filter(c => KNOWN.has(c)).join('').replace(/ا{2,}/g, 'ا');
}

/** The text the model heard: the likeliest letter of each moment, without repeats */
export function readLetters(scores: Float32Array, moments: number): string {
  const size = LETTERS.length;
  let text = '';
  let last = 0;
  for (let m = 0; m < moments; m++) {
    let best = 0;
    for (let i = 1; i < size; i++) if (scores[m * size + i] > scores[m * size + best]) best = i;
    if (best !== last) text += LETTERS[best];
    last = best;
  }
  return text.replace(/\s+/g, ' ').trim();
}

/** Letters that sound the same at the end of a word, or are written in two ways */
const SOUND: Record<string, string> = { ء: 'ا', ة: 'ه' };
const sound = (c: string) => SOUND[c] ?? c;

export type WordMark = 'heard' | 'unsure' | 'missed';

/** How much of each expected word is found in what was heard, in the same order: 0 to 1 */
export function wordShares(words: string[], heard: string): number[] {
  const want: Array<{ c: string; word: number }> = words.flatMap((w, word) => [...plainWord(w)].map(c => ({ c: sound(c), word })));
  const got = [...heard.replace(/ /g, '')].map(sound);
  const n = want.length;
  const m = got.length;
  const EXTRA = 0.6;
  // cost[i][j]: the first i letters wanted, the first j heard. What comes before and after the ayah is free.
  const cost = Array.from({ length: n + 1 }, () => new Float32Array(m + 1));
  for (let i = 1; i <= n; i++) {
    cost[i][0] = i;
    for (let j = 1; j <= m; j++) {
      const same = want[i - 1].c === got[j - 1];
      cost[i][j] = Math.min(cost[i - 1][j - 1] + (same ? 0 : 1.2), cost[i - 1][j] + 1, cost[i][j - 1] + EXTRA);
    }
  }
  let j = 0;
  for (let k = 1; k <= m; k++) if (cost[n][k] < cost[n][j]) j = k;
  const found = words.map(() => 0);
  const length = words.map(() => 0);
  want.forEach(w => length[w.word]++);
  for (let i = n; i > 0; ) {
    const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;
    const same = j > 0 && want[i - 1].c === got[j - 1];
    if (j > 0 && near(cost[i][j], cost[i - 1][j - 1] + (same ? 0 : 1.2))) {
      if (same) found[want[i - 1].word]++;
      i--;
      j--;
    } else if (near(cost[i][j], cost[i - 1][j] + 1)) i--;
    else j--;
  }
  return found.map((f, i) => (length[i] ? f / length[i] : 1));
}
