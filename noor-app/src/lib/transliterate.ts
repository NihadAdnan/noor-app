import { splitWords } from './quranWords';

/*
 * The Quran in Bangla and English letters, the way it sounds in the reading of Hafs.
 *
 * Nothing here is typed by hand: the sounds are read from the marks of the Tanzil Uthmani text, and written with one fixed
 * letter for each sound. Every ayah was compared with two independent works, see scripts/check-sounds.mjs. After a change
 * here, run `npm run check-texts`: it stops when a single letter of the whole Quran has changed.
 *
 * An ayah is written as it is read in one breath: it stops at its end, and where the text says that one must stop.
 */

/*
 * A sound: a consonant by its Arabic letter (twice when it is doubled), or a vowel: a i u, long A I U, and E for the one
 * "majreha" (11:41). A space parts the names of the letters that open some surahs. ñ is a hidden n; ŵ and ŷ are an n that went into the و or ي after it and is only heard in the nose.
 */
export type Sound = string;

interface Unit {
  base: string;
  marks: string;
}

const MARK = /[\u064B-\u065F\u0670\u06D6-\u06DC\u06DF-\u06E4\u06E7-\u06ED]/;
const VOWEL: Record<string, string> = { '\u064E': 'a', '\u064F': 'u', '\u0650': 'i' };
const TANWEEN: Record<string, string> = { '\u064B': 'a', '\u064C': 'u', '\u064D': 'i' };
const LONG: Record<string, string> = { a: 'A', i: 'I', u: 'U' };
const SHORT: Record<string, string> = { A: 'a', I: 'i', U: 'u' };
const SUKUN = '\u0652', SHADDA = '\u0651', HAMZA = '\u0654', SMALL_ALIF = '\u0670';
/** Never said */
const SILENT = '\u06DF';
/** Only said when one stops on it, as in "ana" */
const SILENT_ON = '\u06E0';
const SMALL_SEEN = '\u06DC', SMALL_YA = '\u06E7', SMALL_NOON = '\u06E8', IMALA = '\u06EA', EASED = '\u06EC';
const THROAT = 'ءهعحغخ';
const MUST_STOP = '\u06D8';

/** Letters at the start of some surahs, read by their names */
const NAMES: Record<string, Sound[]> = {
  ا: [...'ءaلiف'], ل: [...'لAم'], م: [...'مIم'], ص: [...'صAد'], ر: [...'رA'], ك: [...'كAف'], ه: [...'هA'],
  ي: [...'يA'], ى: [...'يA'], ع: [...'عaين'], ط: [...'طA'], س: [...'سIن'], ح: [...'حA'], ق: [...'قAف'], ن: [...'نUن']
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
const isOpening = (units: Unit[]) =>
  OPENINGS.has(units.map(u => u.base).join('')) && !units.some(u => has(u, SUKUN, ...Object.keys(VOWEL), ...Object.keys(TANWEEN)));
const isVowel = (sound: Sound | undefined) => !!sound && 'aiuAIUE'.includes(sound);

/** The consonant that a letter stands for */
function consonant({ base, marks }: Unit): string {
  if ('أإؤئء'.includes(base) || marks.includes(HAMZA)) return 'ء';
  if (base === 'ى' || base === 'ۦ') return 'ي';
  if (base === 'ة') return 'ت';
  // "yabsutu" (2:245) and "bastatan" (7:69) are written with ص and read with س
  if (base === 'ص' && marks.includes(SMALL_SEEN)) return 'س';
  return base;
}

/** The nouns that begin with a joining alif */
const NOUN = /^(سم|بن|مرأ|مرؤ|مرئ|ثن)/;
/** Commands like "imshu": the "u" belongs to the ending, so they begin with an "i" */
const BORROWED_U = /^(مشو|قضو|بنو|ئتو|مضو)/;

/** The vowel that a joining alif takes when the reading begins on it */
function firstVowel(units: Unit[]): string {
  const rest = units.slice(1).map(u => u.base).join('');
  const [, second, third] = units;
  const isArticle = second?.base === 'ل' && (!has(second, SUKUN) || !/^لت[قف]/.test(rest)) && !has(second, '\u0650');
  if (isArticle) return 'a';
  if (NOUN.test(rest) || BORROWED_U.test(rest)) return 'i';
  const decides = has(second, SHADDA) ? second : third;
  return has(decides, '\u064F') ? 'u' : 'i';
}

interface Word {
  units: Unit[];
  /** The reading stops after it */
  stops: boolean;
}

/** After which words the reading stops, by their number */
function stopsOf(ayah: string, stopsInside: boolean): Set<number> {
  const texts = splitWords(ayah);
  const stops = new Set<number>([texts.length - 1]);
  if (stopsInside) {
    // The mark stands after a word, with a space between them or not
    texts.forEach((text, i) => text.includes(MUST_STOP) && stops.add(i));
    const parts = ayah.split(MUST_STOP);
    parts.slice(0, -1).reduce((before, part) => {
      stops.add(splitWords(before + part).length - 1);
      return before + part;
    }, '');
  }
  return stops;
}

/** The sounds of every word of an ayah */
export function soundsOf(ayah: string, stopsInside = true): Sound[][] {
  const stops = stopsOf(ayah, stopsInside);
  const words: Word[] = splitWords(ayah).map((text, i) => ({ units: unitsOf(text), stops: stops.has(i) }));
  const result: Sound[][] = [];
  words.forEach((word, i) => {
    const begins = i === 0 || words[i - 1].stops;
    result.push(wordSounds(word, begins, word.stops ? undefined : words[i + 1]));
  });
  return result;
}

function wordSounds({ units, stops }: Word, begins: boolean, after: Word | undefined): Sound[] {
  const out: Sound[] = [];
  if (isOpening(units)) {
    units.forEach((unit, i) => {
      if (i > 0) out.push(' ');
      const name = [...NAMES[unit.base]];
      const next = units[i + 1] && NAMES[units[i + 1].base][0];
      // "Ta-sim-mim", and the hidden n of "ayn" and "sin" before ص, س and ق
      if (name.at(-1) === 'ن' && next) name[name.length - 1] = next === 'م' ? 'م' : 'ñ';
      out.push(...name);
    });
    return out;
  }

  const plain = units.map(u => u.base).join('');
  const allah = /^[أء]?[وفبت]{0,2}[ٱا]?لل(?=هم?$)/.exec(plain);
  /** The letter that is said next, also in the next word */
  const nextOf = (i: number): Unit | undefined => {
    for (let k = i + 1; k < units.length; k++) if (!has(units[k], SILENT) && units[k].base !== 'ـ') return units[k];
    return after?.units[0];
  };
  /** An n without a vowel, before this letter */
  const nBefore = (next: Unit | undefined): Sound[] => {
    if (!next) return ['ن'];
    if (next.base === 'ٱ') return ['ن', 'i'];
    const letter = consonant(next);
    if (letter === 'ب') return ['م'];
    if (THROAT.includes(letter)) return ['ن'];
    if ('لرمن'.includes(letter)) return [];
    return [letter === 'و' ? 'ŵ' : letter === 'ي' ? 'ŷ' : 'ñ'];
  };
  /** Goes into the same letter after it, which is doubled */
  const joins = (unit: Unit, next: Unit | undefined) => has(next, SHADDA) && consonant(next!) === consonant(unit);
  const makeLong = () => {
    const last = out.at(-1);
    if (last && LONG[last]) out[out.length - 1] = LONG[last];
  };

  let afterTanween = false;
  units.forEach((unit, i) => {
    const { base, marks } = unit;
    const isLast = units.slice(i + 1).every(u => has(u, SILENT));
    const last = out.at(-1);
    // What follows a tanween is only its seat
    if (has(unit, SILENT) || afterTanween) return;
    if (has(unit, SILENT_ON)) {
      if (stops) makeLong();
      return;
    }
    if (base === 'ٱ') {
      if (i > 0) return;
      if (begins) out.push('ء', firstVowel(units));
      return;
    }
    if ((base === 'ۥ' || base === 'ۦ') && !Object.keys(VOWEL).some(m => marks.includes(m))) {
      if (last !== 'U' && last !== 'I') makeLong();
      // After the ه of "his" (and in 12:101) the long vowel is only said when reading on
      if (isLast && stops && (units[i - 1].base === 'ه' || has(units[i - 1], SHADDA))) out.pop();
      return;
    }
    const mark = [...marks].find(m => VOWEL[m]);
    const tanween = [...marks].find(m => TANWEEN[m]);
    if (base === 'ـ' && !has(unit, HAMZA)) {
      if (has(unit, SMALL_ALIF)) makeLong();
      if (has(unit, SMALL_YA)) {
        // With a vowel of its own it is a real ي: "nuhyiya", "waliyyiya"
        if (has(unit, '\u0650')) out.push(...(has(unit, SHADDA) ? 'ييi' : 'يi'));
        else if (last === 'i') makeLong();
        else out.push('I');
      }
      if (has(unit, SMALL_NOON)) out.push('ñ');
      return;
    }
    const isBare = !mark && !tanween && !has(unit, SUKUN, SHADDA, HAMZA);
    if (isBare && base === 'ا' && !has(unit, EASED)) {
      makeLong();
      return;
    }
    if (isBare && 'ويى'.includes(base)) {
      if (has(unit, SMALL_ALIF) || (base === 'ى' && last === 'a')) makeLong();
      else if ((base === 'و' && last === 'u') || (base !== 'و' && last === 'i')) makeLong();
      else if (last !== 'A' && last !== 'E' && !joins(unit, nextOf(i))) out.push(consonant(unit));
      return;
    }

    if (has(unit, EASED)) {
      // The softened second hamza of 41:44
      out.push('ء', 'a');
      return;
    }
    if (has(unit, IMALA)) {
      // "majreha": the long "a" after this ر bends towards an "e"
      out.push('ر', 'E');
      return;
    }
    if (base === 'ر' && has(unit, HAMZA)) {
      // "faddara'tum" (2:72): the hamza stands over the ر, without a letter of its own
      out.push('ر', 'a', 'ء');
      return;
    }
    const letter = consonant(unit);
    const next = nextOf(i);
    if (isBare && !has(unit, SMALL_ALIF)) {
      if (letter === 'ن') {
        if (has(unit, '\u06E2') && !(isLast && stops)) out.push('م');
        else out.push(...nBefore(next));
        return;
      }
      // Written but not said: it goes into the doubled letter after it
      if (has(next, SHADDA)) return;
    }

    // A joining alif at the beginning takes the hamza after it into its own long vowel: "itu", "utumina"
    if (letter === 'ء' && has(unit, SUKUN) && i === 1 && begins && units[0].base === 'ٱ') {
      makeLong();
      return;
    }
    const isTa = base === 'ة';
    if (isLast && stops && isTa) {
      out.push('ه');
      return;
    }
    // Doubled, unless the reading begins on a letter that was only doubled by the word before it
    if (has(unit, SHADDA) && !(i === 0 && begins)) out.push(letter);
    out.push(letter);
    if (tanween) {
      afterTanween = true;
      if (stops) {
        if (tanween === '\u064B') out.push('A');
      } else out.push(TANWEEN[tanween], ...nBefore(after?.units[0]));
      return;
    }
    if (mark) {
      const vowel = VOWEL[mark];
      const isAllahsA = !!allah && base === 'ل' && has(unit, SHADDA) && i === allah[0].length - 1;
      const isLong = has(unit, SMALL_ALIF) || isAllahsA;
      if (isLong) out.push(LONG[vowel]);
      else if (!(isLast && stops)) out.push(vowel);
    } else if (has(unit, SMALL_ALIF)) out.push('A');
  });

  if (stops) {
    // Without its vowel a last ي or و only makes the vowel before it long: "at-taraqi"
    const [vowel, last] = out.slice(-2);
    if ((last === 'ي' && vowel === 'i') || (last === 'و' && vowel === 'u')) out.splice(-2, 2, LONG[vowel]);
  }
  // Before a joining alif a long vowel is said short: "fil-ard", "ihdinas-sirat"
  if (after?.units[0].base === 'ٱ') {
    const last = out.at(-1);
    if (last && SHORT[last]) out[out.length - 1] = SHORT[last];
  }
  return out;
}



// ---------------------------------------------------------------------------
// Written in Bangla and English letters
// ---------------------------------------------------------------------------

/*
 * English: the usual scholarly letters (ALA-LC, Library of Congress), with ‘ for ع and ’ for ء.
 * Bangla: the letters that Bangla Wikipedia lists for Arabic. A dot below is the heavy or deep sister of the plain letter, in
 * both scripts (ṣ স়). A long "a" is া-, as printed Qurans in Bangladesh have it; ী and ূ are long already.
 */
export const LETTERS: Array<{ ar: string; bn: string; en: string }> = [
  { ar: 'ء', bn: '’', en: '’' }, { ar: 'ب', bn: 'ব', en: 'b' }, { ar: 'ت', bn: 'ত', en: 't' }, { ar: 'ث', bn: 'ছ', en: 'th' },
  { ar: 'ج', bn: 'জ', en: 'j' }, { ar: 'ح', bn: 'হ\u09BC', en: 'ḥ' }, { ar: 'خ', bn: 'খ', en: 'kh' }, { ar: 'د', bn: 'দ', en: 'd' },
  { ar: 'ذ', bn: 'য', en: 'dh' }, { ar: 'ر', bn: 'র', en: 'r' }, { ar: 'ز', bn: 'জ\u09BC', en: 'z' }, { ar: 'س', bn: 'স', en: 's' },
  { ar: 'ش', bn: 'শ', en: 'sh' }, { ar: 'ص', bn: 'স\u09BC', en: 'ṣ' }, { ar: 'ض', bn: 'দ\u09BC', en: 'ḍ' }, { ar: 'ط', bn: 'ত\u09BC', en: 'ṭ' },
  { ar: 'ظ', bn: 'য\u09CDব', en: 'ẓ' }, { ar: 'ع', bn: '‘', en: '‘' }, { ar: 'غ', bn: 'গ', en: 'gh' }, { ar: 'ف', bn: 'ফ', en: 'f' },
  { ar: 'ق', bn: 'ক\u09BC', en: 'q' }, { ar: 'ك', bn: 'ক', en: 'k' }, { ar: 'ل', bn: 'ল', en: 'l' }, { ar: 'م', bn: 'ম', en: 'm' },
  { ar: 'ن', bn: 'ন', en: 'n' }, { ar: 'و', bn: 'ওয়', en: 'w' }, { ar: 'ه', bn: 'হ', en: 'h' }, { ar: 'ي', bn: 'ইয়', en: 'y' }
];
const BN = Object.fromEntries(LETTERS.map(l => [l.ar, l.bn]));
const EN: Record<string, string> = {
  ...Object.fromEntries(LETTERS.map(l => [l.ar, l.en])),
  a: 'a', i: 'i', u: 'u', A: 'ā', I: 'ī', U: 'ū', E: 'ē', ñ: 'n', ŵ: 'ⁿw', ŷ: 'ⁿy', ' ': ' '
};
const SIGN: Record<string, string> = { a: 'া', A: 'া-', i: 'ি', I: 'ী', u: 'ু', U: 'ূ', E: 'ে-' };
const FULL: Record<string, string> = { a: 'আ', A: 'আ-', i: 'ই', I: 'ঈ', u: 'উ', U: 'ঊ', E: 'এ-' };
const HASANTA = '\u09CD', APART = '\u200C';
/** These are written as one joined letter when they are doubled; the others show the hasanta */
const JOINED = 'বতজদনমলকসশ';

export interface SpelledWord {
  bn: string;
  en: string;
  /** Written together with the word before it: "bismillah" */
  joined: boolean;
  /** One must stop after it, although the ayah goes on */
  stops: boolean;
}

/** A hamza that begins a word is not written, as in "iyyaka", unless the word is written together with the one before it */
function spellEnglish(sounds: Sound[], joined: boolean): string {
  let text = '';
  sounds.forEach((sound, i) => {
    if (sound === 'ء' && !joined && (i === 0 || sounds[i - 1] === ' ')) return;
    const last = sounds[i - 1];
    const before = last ? EN[last] : '';
    // "sh" is one letter; "s-h" are two
    if ((sound === 'ه' && /[tkdgszh]$/.test(before) && last !== 'ه') || (sound === last && EN[sound].length > 1)) text += '-';
    text += EN[sound];
  });
  return text;
}

function spellBangla(sounds: Sound[], joined: boolean): string {
  let text = '';
  sounds.forEach((sound, i) => {
    const last = sounds[i - 1];
    const next = sounds[i + 1];
    if (sound === ' ') text += ' ';
    else if (isVowel(sound)) text += last === 'ء' || last === 'ع' ? FULL[sound] : SIGN[sound];
    else if (sound === 'ء') text += !joined && (i === 0 || last === ' ') ? '' : '’';
    else if (sound === 'ñ') text += 'ন';
    else if (sound === 'ŵ') text += 'ওঁ';
    else if (sound === 'ŷ') text += 'ইঁ';
    else if (sound === 'و') text += isVowel(next) ? 'ওয়' : 'ও';
    else if (sound === 'ي') {
      if (last === 'ي') return;
      const isDouble = next === 'ي';
      const afterI = last === 'i' || last === 'I';
      if (isDouble) text += afterI ? `য়${HASANTA}য` : `ইয়${HASANTA}য`;
      // "ma‘iya" needs both: মা‘ইয়া would be "ma‘ya"
      else if (isVowel(next)) text += afterI && !text.endsWith('ই') ? 'য়' : 'ইয়';
      else text += 'ই';
    } else {
      const letter = BN[sound];
      if (last === sound) text += HASANTA + (JOINED.includes(letter) ? '' : APART);
      text += letter;
    }
  });
  return text;
}

/**
 * Every word of an ayah as it is written in both scripts, one for each word that can be heard. The "l" of an article, and the first half
 * of a letter that is only doubled by the joining, stand at the end of the word before, as one says it: "rabbil ‘alamin",
 * "mir rabbihim". The name of Allah and other words that lose their first vowel are written together: "bismillah", "‘isabnu".
 */
export function spell(ayah: string): SpelledWord[] {
  const words = soundsOf(ayah).map(sounds => [...sounds]);
  const texts = splitWords(ayah).map(unitsOf);
  const joined = words.map((sounds, i) => {
    if (i === 0 || sounds.length < 2 || isVowel(sounds[0]) || isVowel(sounds[1])) return false;
    if (sounds.slice(0, 4).join('') === 'للAه' || (texts[i][0].base === 'ٱ' && firstVowel(texts[i]) !== 'a')) return true;
    words[i - 1].push(sounds.shift()!);
    return false;
  });
  const stops = stopsOf(ayah, true);
  return words.map((sounds, i) => {
    const en = spellEnglish(sounds, joined[i]);
    const isName = sounds.slice(0, 5).join('') === 'ءaللA' && sounds[5] === 'ه';
    return { bn: spellBangla(sounds, joined[i]), en: isName ? `A${en.slice(1)}` : en, joined: joined[i], stops: stops.has(i) && i < words.length - 1 };
  });
}

/** One word of an ayah said by itself, as in its recording: from its own beginning, and with its last vowel */
export function spellAlone(words: string[], at: number): { bn: string; en: string } {
  const sounds = wordSounds({ units: unitsOf(words[at]), stops: at === words.length - 1 }, true, undefined);
  return { bn: spellBangla(sounds, false), en: spellEnglish(sounds, false) };
}

/** The whole ayah as one text */
export const spellAyah = (words: SpelledWord[], script: 'bn' | 'en'): string =>
  words.reduce((text, word) => (text && !word.joined ? `${text} ` : text) + word[script] + (word.stops ? ',' : ''), '');
