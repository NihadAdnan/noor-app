/*
 * Finds every word of the Quran text in what the listening model heard, and judges each letter and vowel.
 *
 * The model says for every moment how likely each letter is. Turning that into one text and comparing the texts
 * loses most of it: one unclear moment would count as a wrong word. So the known words are laid over the moments
 * along the likeliest path (Viterbi), which may also
 *  - leave a word out (it was not said), and
 *  - wait between two words while something else is said (a word repeated, a cough, a wrong word).
 * Then each word is judged only where it was said.
 */

/** What a model heard: for every moment the logarithm of how likely each sign is, with its own list of signs */
export interface Heard {
  scores: Float32Array;
  moments: number;
  signs: Signs;
}

export interface Signs {
  /** In the order of the model; the empty one means "nothing new" */
  list: string[];
  /** Signs that reciters and models write either way, or that sound the same */
  same: string[];
}

/** The model for words and letters, which writes as the Quran is written */
export const FULL: Signs = {
  list: [' ', ...'ءأؤإئابةتثجحخدذرزسشصضطظعغـفقكلمنهوىي\u064B\u064C\u064D\u064E\u064F\u0650\u0651\u0652\u0653\u0654\u0670\u0671\u06DC\u06DF\u06E0\u06E2\u06E3\u06E5\u06E6\u06E7\u06E8\u06EA\u06EB\u06EC\u06ED', ''],
  same: ['ءأؤإئ\u0654', 'ا\u0670ٱى', 'و\u06E5', 'يى\u06E6\u06E7', 'ةهت', 'سص\u06DC\u06E3', 'ن\u06E8']
};
/** The model for vowels, which writes only the letters that are heard */
export const VOCAL: Signs = {
  list: ['', ' ', ...'ءابةتثجحخدذرزسشصضطظعغفقكلمنهوي\u064E\u0650\u064F\u0652\u0651\u064B\u064D\u064C'],
  same: ['ءأاإ\u0670ٱىآ', 'ؤو', 'ئىي', 'ةهت', 'سص']
};

const VOWELS = { a: '\u064E\u064B', u: '\u064F\u064C', i: '\u0650\u064D' } as const;
export type Vowel = keyof typeof VOWELS;
const vowelOf = (c: string) => (Object.keys(VOWELS) as Vowel[]).find(v => VOWELS[v].includes(c));
/** Written, but no sound of its own, or one the model leaves out at times */
const SILENT = new Set('\u0651\u0652\u0653ـ\u06DF\u06E0\u06E3\u06E2\u06DC\u06E8\u06EA\u06EB\u06EC\u06ED\u06E5\u06E6\u06E7');

interface Token {
  word: number;
  /** Any of these signs is right here */
  signs: number[];
  /** May be missing without harm */
  isFree: boolean;
  letter: string | null;
  vowel: Vowel | null;
}

const LETTER = /[\u0621-\u064A\u0670\u0671]/;

function tokensOf(words: string[], signs: Signs): Token[] {
  const idsOf = (chars: Iterable<string>) => [...new Set(chars)].map(c => signs.list.indexOf(c)).filter(i => i >= 0);
  const anyVowel = idsOf(VOWELS.a + VOWELS.u + VOWELS.i);
  return words.flatMap((text, word) => {
    const chars = [...text];
    const tokens: Token[] = [];
    chars.forEach((c, i) => {
      const next = chars[i + 1] ?? '';
      const vowel = vowelOf(c) ?? null;
      if (vowel) return tokens.push({ word, signs: anyVowel, isFree: false, letter: null, vowel });
      const isLetter = LETTER.test(c) && !SILENT.has(c);
      // Without a mark of its own a letter runs into the next one ("ar-Rahman"), and some alifs are only written
      const isBare = c !== 'ا' && !!next && LETTER.test(next) && chars[i + 2] === '\u0651';
      const isWritten = c === 'ٱ' || next === '\u06DF' || next === '\u06E0' || (c === 'ا' && VOWELS.a.includes(chars[i - 1]) && chars[i - 1] === '\u064B') || (c === '\u0670' && /[ىو]/.test(chars[i - 1] ?? ''));
      const right = idsOf([c, ...signs.same.filter(group => group.includes(c)).flatMap(group => [...group])]);
      if (right.length === 0) return;
      tokens.push({ word, signs: right, isFree: !isLetter || isBare || isWritten || c === '\u0670', letter: isLetter ? c : null, vowel: null });
    });
    return tokens;
  });
}

/** One letter or vowel where it was said. All numbers are logarithms: 0 is certain, −3 is one in twenty. */
export interface Sound {
  letter: string | null;
  vowel: Vowel | null;
  isFree: boolean;
  /** How surely it was heard */
  own: number;
  /** How surely another letter (or another vowel) was heard in its place */
  other: number;
  /** For a vowel: which other one */
  instead: Vowel | null;
}

export interface WordFound {
  /** The moments of the word; null = the best path left it out */
  from: number | null;
  to: number | null;
  sounds: Sound[];
  /** Moments of silence, or of something else, after the word */
  pause: number;
}

/** To leave a word out costs this much for every letter */
const SKIP = 3.2;
/** Anything else that is said costs this much for every moment */
const ELSE = 0.35;

export function findWords(words: string[], { scores, moments, signs }: Heard): WordFound[] {
  const SIZE = signs.list.length;
  const BLANK = signs.list.indexOf('');
  const SPACE = signs.list.indexOf(' ');
  const LETTERS = signs.list.map((_, c) => c).filter(c => LETTER.test(signs.list[c]));
  const idsOf = (chars: string) => [...chars].map(c => signs.list.indexOf(c));
  const tokens = tokensOf(words, signs);
  const n = tokens.length;
  const firstOf: number[] = [];
  const lastOf: number[] = [];
  tokens.forEach((t, i) => {
    firstOf[t.word] ??= i;
    lastOf[t.word] = i;
  });
  const skip = words.map((_, w) => SKIP * Math.max(2, tokens.slice(firstOf[w], lastOf[w] + 1).filter(t => t.letter && !t.isFree).length));

  // Places on the path: token i at 2i, the rest after it at 2i + 1, and before every word (and at the end) a gap
  const gaps = 2 * n;
  const size = gaps + words.length + 1;
  const NEVER = -1e9;
  let best = new Float32Array(size).fill(NEVER);
  let next = new Float32Array(size);
  const cameFrom = new Int32Array(size * moments);
  // Doors stand before each word: they are passed without taking time
  const door = new Float32Array(words.length + 1);
  const doorFrom = new Int32Array(words.length + 1);
  const START = -1;

  const openDoors = (isStart: boolean) => {
    for (let w = 0; w <= words.length; w++) {
      door[w] = isStart && w === 0 ? 0 : NEVER;
      doorFrom[w] = START;
      const take = (score: number, from: number) => {
        if (score > door[w]) {
          door[w] = score;
          doorFrom[w] = from;
        }
      };
      if (!isStart) take(best[gaps + w], gaps + w);
      if (w > 0) {
        if (!isStart) {
          take(best[2 * lastOf[w - 1]], 2 * lastOf[w - 1]);
          take(best[2 * lastOf[w - 1] + 1], 2 * lastOf[w - 1] + 1);
        }
        take(door[w - 1] - skip[w - 1], doorFrom[w - 1]);
      }
    }
  };

  for (let m = 0; m < moments; m++) {
    const row = m * SIZE;
    const back = m * size;
    openDoors(m === 0);
    const quiet = Math.max(scores[row + BLANK], scores[row + SPACE]);
    let top = quiet;
    for (let c = 0; c < SIZE; c++) if (scores[row + c] > top) top = scores[row + c];
    for (let i = 0; i < n; i++) {
      const { signs: right, isFree, word } = tokens[i];
      let p = isFree ? quiet : NEVER;
      for (const c of right) if (scores[row + c] > p) p = scores[row + c];
      // Stay on it, or come from the one before (with or without a rest between)
      let score = best[2 * i];
      let from = 2 * i;
      if (i === firstOf[word]) {
        if (door[word] > score) [score, from] = [door[word], doorFrom[word]];
      } else {
        if (best[2 * i - 2] > score) [score, from] = [best[2 * i - 2], 2 * i - 2];
        if (best[2 * i - 1] > score) [score, from] = [best[2 * i - 1], 2 * i - 1];
      }
      next[2 * i] = score + p;
      cameFrom[back + 2 * i] = from;
      const stays = best[2 * i + 1] >= best[2 * i];
      next[2 * i + 1] = (stays ? best[2 * i + 1] : best[2 * i]) + quiet;
      cameFrom[back + 2 * i + 1] = stays ? 2 * i + 1 : 2 * i;
    }
    const wait = Math.max(quiet, top - ELSE);
    for (let w = 0; w <= words.length; w++) {
      next[gaps + w] = door[w] + wait;
      cameFrom[back + gaps + w] = doorFrom[w];
    }
    [best, next] = [next, best];
  }
  openDoors(false);

  const path = new Int32Array(moments);
  for (let m = moments - 1, at = doorFrom[words.length]; m >= 0 && at !== START; m--) {
    path[m] = at;
    at = cameFrom[m * size + at];
  }

  const found = words.map((): WordFound => ({ from: null, to: null, sounds: [], pause: 0 }));
  const spans = tokens.map(() => ({ from: -1, to: -1, own: -1 }));
  let before = -1;
  path.forEach((at, m) => {
    if (at >= gaps) {
      if (before >= 0) found[before].pause++;
      return;
    }
    const i = at >> 1;
    if (spans[i].from < 0) spans[i].from = m;
    spans[i].to = m;
    if (at % 2 === 0) spans[i].own = m;
    const word = found[tokens[i].word];
    word.from ??= m;
    word.to = m;
    before = tokens[i].word;
    // A rest after the last letter is a pause too
    word.pause = i === lastOf[before] && at % 2 === 1 ? word.pause + 1 : 0;
  });

  const most = (from: number, to: number, any: number[]) => {
    let p = -20;
    for (let m = from; m <= to; m++) for (const c of any) p = Math.max(p, scores[m * SIZE + c]);
    return p;
  };
  tokens.forEach((token, i) => {
    const { from, to, own } = spans[i];
    if (from < 0 || (!token.letter && !token.vowel)) return;
    const sound: Sound = { letter: token.letter, vowel: token.vowel, isFree: token.isFree, own: 0, other: -20, instead: null };
    if (token.vowel) {
      sound.own = most(from, to, idsOf(VOWELS[token.vowel]));
      for (const v of Object.keys(VOWELS) as Vowel[]) {
        if (v === token.vowel) continue;
        const p = most(from, to, idsOf(VOWELS[v]));
        if (p > sound.other) [sound.other, sound.instead] = [p, v];
      }
    } else {
      sound.own = most(from, own, token.signs);
      sound.other = most(from, own, LETTERS.filter(c => !token.signs.includes(c)));
    }
    found[token.word].sounds.push(sound);
  });
  return found;
}

export type Slip =
  /** Another letter was heard in its place */
  | { kind: 'letter'; letter: string }
  /** The letter before it was heard with another vowel */
  | { kind: 'vowel'; letter: string; vowel: Vowel; heard: Vowel };

export interface WordJudged {
  mark: 'heard' | 'unsure' | 'missed';
  /** What exactly was different, when that is clear */
  slips: Slip[];
  from: number | null;
  to: number | null;
}

/*
 * Two models listen. FULL knows ordinary voices well, but it also knows the Quran by heart: it tends to "hear" the
 * right vowel when another one was said. VOCAL hears exactly which vowel was said, but only in voices it can follow.
 * So FULL decides about the words and letters, and VOCAL about the vowels, in the words that it heard well.
 *
 * The limits were set on recitations by a well-known reciter (complete, with a word left out, replaced or said twice,
 * and with one wrong vowel) and on 134 recordings of ordinary people. The results are in HANDOVER.md.
 * A slip is only named when something else was clearly heard: a wrong alarm is worse than one slip less.
 */
/** The other sign must be this sure… */
const SURE = -1.2;
const SURE_VOWEL = -0.7;
/** …and so much surer than the right one: e^2 = 7 times */
const CLEARLY = 2;
const CLEARLY_VOWEL = 4;
/** Below this a letter was not really heard */
const FAINT = -3;

/** So many moments without a sound after a word are a stop */
const STOP = 3;

const lettersOf = (word: WordFound) => word.sounds.filter(s => s.letter && !s.isFree);
const isWellHeard = (word: WordFound) => word.from !== null && lettersOf(word).every(s => s.own > FAINT && s.own > s.other);

function vowelSlips(words: WordFound[]): Slip[][] {
  return words.map((word, w) => {
    if (!isWellHeard(word)) return [];
    return word.sounds.flatMap((s, i): Slip[] => {
      if (!s.vowel || !s.instead || s.own - s.other > -CLEARLY_VOWEL || s.other < SURE_VOWEL) return [];
      // Whoever stops, at the end or to breathe, leaves out the last vowel
      const isLast = (w === words.length - 1 || word.pause >= STOP) && !word.sounds.slice(i + 1).some(x => (x.letter && !x.isFree) || x.vowel);
      const letter = word.sounds.slice(0, i).findLast(x => x.letter)?.letter;
      return isLast || !letter ? [] : [{ kind: 'vowel', letter, vowel: s.vowel, heard: s.instead }];
    });
  });
}

export interface Judged {
  words: WordJudged[];
  /** Whether the vowels could be judged too: VOCAL cannot follow every voice */
  hasVowels: boolean;
}

/** full = null: this phone could only run the small model */
export function judgeWords(full: WordFound[] | null, vocal: WordFound[]): Judged {
  const hasVowels = vocal.filter(isWellHeard).length >= vocal.length / 2;
  const slipsOf = hasVowels ? vowelSlips(vocal) : vocal.map(() => []);
  const words = (full ?? vocal).map((word, w): WordJudged => {
    const { from, to } = word;
    const letters = lettersOf(word);
    const wrong = letters.filter(s => s.own - s.other < -CLEARLY && s.other > SURE);
    const faint = letters.filter(s => s.own < FAINT);
    const bad = new Set([...wrong, ...faint]).size;
    const mean = letters.reduce((sum, s) => sum + Math.max(-8, s.own), 0) / Math.max(1, letters.length);
    const isMissed = from === null || (letters.length > 0 && (mean < -4 || (bad >= 2 && bad / letters.length > 0.5)));
    // The other model may have heard it well
    const isBacked = full !== null && isWellHeard(vocal[w]) && lettersOf(vocal[w]).every(s => s.own > -1);
    if (isMissed) return { mark: isBacked ? 'unsure' : 'missed', slips: [], from, to };
    const slips = [...(isBacked ? [] : wrong.map((s): Slip => ({ kind: 'letter', letter: s.letter! }))), ...slipsOf[w]];
    return { mark: slips.length > 0 || (faint.length > 0 && !isBacked) ? 'unsure' : 'heard', slips, from, to };
  });
  return { words, hasVowels };
}
