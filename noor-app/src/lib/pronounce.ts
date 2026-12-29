import type { TKey } from './i18n';

/*
 * How a word of the Quran is said: the letters that are heard, and the rules that change them.
 * The Uthmani text already carries this. A letter without any mark is not said by itself: it stretches the
 * vowel before it, or it joins the next letter. This file only reads those marks; it adds no rules of its own.
 */

export type Letter =
  | 'ء' | 'ه' | 'ع' | 'ح' | 'غ' | 'خ' | 'ق' | 'ك' | 'ج' | 'ش' | 'ي' | 'ض' | 'ل' | 'ن' | 'ر' | 'ط' | 'د' | 'ت'
  | 'ص' | 'س' | 'ز' | 'ظ' | 'ذ' | 'ث' | 'ف' | 'ب' | 'م' | 'و' | 'ا' | 'ـُو' | 'ـِي';

export type Rule =
  | 'heavyLam' | 'lightLam' | 'echo' | 'sun' | 'merge' | 'next' | 'nose' | 'becomesMeem' | 'clear' | 'long' | 'hold' | 'round' | 'start' | 'special';

export const RULES: Record<Rule, TKey> = {
  special: 'This word is read in a special way. Learn it from a teacher.',
  heavyLam: 'The ل in “Allah” is heavy and full here, because an “a” or “u” sound comes before it.',
  lightLam: 'The ل in “Allah” is light here, because an “i” sound comes before it.',
  sun: 'A ل is written but not heard. It joins the next letter, which is said double.',
  merge: 'One letter is written but not heard. It joins the next letter, which is said double.',
  long: 'The sign ٓ means: stretch this sound longer, four counts or more.',
  hold: 'A doubled ن or م is held in the nose for two counts.',
  nose: 'The ن is hidden here: the sound stays in the nose, and the tongue does not close.',
  becomesMeem: 'Before a ب, the “n” sound turns into a soft م.',
  next: 'When you read on, the last sound joins or softens into the next word.',
  clear: 'The word ends with a clear “n” sound (tanween).',
  echo: 'A letter without a vowel gets a small bounce here (qalqalah).',
  round: 'If you stop on this word, the ة is said as a soft ه.',
  start: 'If you read this word joined to the one before it, its first sound is dropped.'
};

const ORDER = Object.keys(RULES) as Rule[];

interface Unit {
  base: string;
  marks: string;
}

const MARK = /[\u064B-\u065F\u0670\u06D6-\u06E4\u06E7-\u06ED]/;
const VOWELS = 'َُِ';
const [FATHA, DAMMA, KASRA] = VOWELS;
const [AN, UN, IN] = 'ًٌٍ';
const SUKUN = 'ْ', SHADDA = 'ّ', MADD = 'ٓ', HAMZA = 'ٔ', SMALL_ALIF = 'ٰ';
const HIGH_MEEM = 'ۢ', LOW_MEEM = 'ۭ', SMALL_YA = 'ۧ';
/** Before these an "n" stays clear */
const THROAT = /^[ءأإؤئٱهعحغخ]/;
/** Marks of the few words that every teacher shows by mouth */
const SPECIAL = /[\u06DC\u06E3\u06E8\u06EA-\u06EC]/;

/** Letters at the start of some surahs, read by their names */
const NAMES: Record<string, Letter[]> = {
  ا: ['ء', 'ل', 'ف'], ل: ['ل', 'ا', 'م'], م: ['م', 'ـِي', 'م'], ص: ['ص', 'ا', 'د'], ر: ['ر', 'ا'], ك: ['ك', 'ا', 'ف'], ه: ['ه', 'ا'],
  ي: ['ي', 'ا'], ى: ['ي', 'ا'], ع: ['ع', 'ي', 'ن'], ط: ['ط', 'ا'], س: ['س', 'ـِي', 'ن'], ح: ['ح', 'ا'], ق: ['ق', 'ا', 'ف'], ن: ['ن', 'ـُو', 'ن']
};
const OPENINGS = new Set(['الم', 'المص', 'الر', 'المر', 'كهيعص', 'طه', 'طسم', 'طس', 'يس', 'ص', 'حم', 'عسق', 'ق', 'ن']);

function unitsOf(word: string): Unit[] {
  const units: Unit[] = [];
  for (const char of word) {
    if (/\s/.test(char)) continue;
    const last = units.at(-1);
    if (last && MARK.test(char)) last.marks += char;
    else units.push({ base: char, marks: '' });
  }
  return units;
}

const has = (unit: Unit | undefined, ...marks: string[]) => !!unit && marks.some(mark => unit.marks.includes(mark));

/** Does the word before end with an "i" sound? Then the ل of Allah is light. */
function endsWithI(word: string | undefined): boolean {
  const units = word ? unitsOf(word) : [];
  while (units.length && has(units.at(-1), '۟')) units.pop();
  const last = units.at(-1);
  if (!last) return false;
  if (has(last, KASRA, AN, UN, IN)) return true;
  if (last.base === 'ۦ') return true;
  // An unmarked alif after a tanween, or a long i
  return !last.marks && ((last.base === 'ا' && has(units.at(-2), AN)) || ('ىي'.includes(last.base) && has(units.at(-2), KASRA)));
}

export interface Pronunciation {
  letters: Letter[];
  rules: Rule[];
}

/** The word on its own, as in its recording. Its neighbours decide some of the rules. */
export function pronounce(words: string[], at: number): Pronunciation {
  const word = words[at];
  const isLast = at === words.length - 1;
  const units = unitsOf(word);
  const plain = units.map(u => u.base).join('');
  const rules = new Set<Rule>();
  const letters: Letter[] = [];

  if (OPENINGS.has(plain) && units.every(u => !has(u, FATHA, DAMMA, KASRA, SUKUN, AN, UN, IN))) {
    for (const unit of units) letters.push(...NAMES[unit.base]);
    if (units.some(u => has(u, MADD))) rules.add('long');
    return { letters, rules: [...rules] };
  }

  if (SPECIAL.test(word)) rules.add('special');
const allahLam = /^[أء]?[وفبت]{0,2}[ٱا]?لل(?=هم?$)/.exec(plain);
  const isAllah = !!allahLam && has(units[allahLam[0].length - 1], SHADDA);
  if (isAllah) rules.add(/ب|^[وفأ]*لل/.test(plain) || (plain.startsWith('ٱ') && at > 0 && endsWithI(words[at - 1])) ? 'lightLam' : 'heavyLam');

  let vowel = '';
  let tanweenA = false;
  units.forEach((unit, i) => {
    const { base, marks } = unit;
    const next = units[i + 1];
    const isEnd = i === units.length - 1 || units.slice(i + 1).every(u => has(u, '۟', '۠') || (!u.marks && 'اى'.includes(u.base) && has(unit, AN)));
    const ownVowel = [...marks].find(m => VOWELS.includes(m)) ?? '';
    if (has(unit, '۟', '۠')) return;
    if (has(unit, MADD)) rules.add('long');

    const add = (letter: Letter) => letters.push(letter);
    const finish = () => {
      if (has(unit, SMALL_ALIF)) add('ا');
      // Allah is written without its long a
      if (isAllah && base === 'ل' && has(unit, SHADDA) && !has(unit, SMALL_ALIF)) add('ا');
      if (ownVowel) vowel = ownVowel;
      else if (!has(unit, SMALL_ALIF)) vowel = '';
      const tanween = [AN, UN, IN].find(m => marks.includes(m));
      tanweenA = tanween === AN;
      if (tanween && isLast) {
        if (tanweenA && base !== 'ة') add('ا');
      } else if (tanween) {
        const isMeem = has(unit, HIGH_MEEM, LOW_MEEM);
        add(isMeem ? 'م' : 'ن');
        rules.add(isMeem ? 'becomesMeem' : THROAT.test(words[at + 1]) ? 'clear' : 'next');
      }
    };

    if (base === 'ٱ') {
      if (i > 0) return;
      add('ء');
      if (at > 0) rules.add('start');
      vowel = FATHA;
      return;
    }
    if (base === 'ۥ' || base === 'ۦ') {
      // The small letters are only said when reading on
      if (!(isLast && isEnd)) add(base === 'ۥ' ? 'ـُو' : 'ـِي');
      return;
    }
    if (base === 'ـ' && !has(unit, HAMZA)) {
      if (has(unit, SMALL_ALIF)) add('ا');
      if (has(unit, SMALL_YA)) add('ـِي');
      return;
    }
    if ('ءأإؤئ'.includes(base) || has(unit, HAMZA) || (base === 'ا' && SPECIAL.test(marks))) {
      add('ء');
      return finish();
    }
    if (base === 'ا') {
      if (!tanweenA && vowel === FATHA) add('ا');
      return;
    }
    const isBare = !marks.replace(/[\u0653\u06D6-\u06DB\u06E2\u06ED]/g, '');
    if ('ويى'.includes(base)) {
      if (has(unit, SMALL_ALIF) && !ownVowel) add('ا');
      else if (!isBare) {
        add(base === 'و' ? 'و' : 'ي');
        finish();
      } else if (tanweenA) return;
      else if (base === 'و') add(vowel === DAMMA ? 'ـُو' : 'و');
      else add(vowel === KASRA ? 'ـِي' : vowel === FATHA && base === 'ى' ? 'ا' : 'ي');
      return;
    }
    if (base === 'ن' && has(unit, HIGH_MEEM) && !has(unit, AN, UN)) {
      add('م');
      rules.add('becomesMeem');
      vowel = '';
      return;
    }
    if (base === 'ة') {
      add(isLast && isEnd ? 'ه' : 'ت');
      if (!isLast) rules.add('round');
      return finish();
    }

    if (isBare) {
      if (isEnd) {
        add(base as Letter);
        if (!isLast) rules.add('next');
      } else if (base === 'ن') {
        add('ن');
        rules.add('nose');
      } else if (has(next, SHADDA) && !'طق'.includes(base)) {
        if (next.base !== base) rules.add(base === 'ل' ? 'sun' : 'merge');
      } else add(base as Letter);
      vowel = '';
      return;
    }
    add(base as Letter);
    if (has(unit, SHADDA) && 'نم'.includes(base)) rules.add('hold');
    if ('قطبجد'.includes(base) && (has(unit, SUKUN) || (isLast && isEnd))) rules.add('echo');
    finish();
  });
  return { letters, rules: ORDER.filter(rule => rules.has(rule)) };
}
