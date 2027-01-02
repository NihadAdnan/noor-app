import type { TKey } from '../lib/i18n';
import type { SpelledWord } from '../lib/transliterate';

export type Script = 'bn' | 'en';

interface Sign {
  script?: Script;
  /** Shown beside the reason. Without it: as it is written in this ayah */
  sign?: string;
  /** An example for the guide, where `sign` is not set */
  sample?: string;
  /** The Arabic letter it stands for */
  ar?: string;
  /** The sign is in this text */
  is: RegExp;
  why: TKey;
}

/** The signs in the Bangla and English spelling, and why they are there. A dotted Bangla letter is the letter + ়. */
const SIGNS: Sign[] = [
  { script: 'en', sample: 'ā ī ū', is: /[āīū]/g, why: 'The line above: hold the vowel long, for two counts or more.' },
  { script: 'bn', sign: 'আ-', is: /[\u0986\u09BE]-/, why: 'The small line: hold the “a” long, for two counts or more. The signs of ঈ and ঊ are long too.' },
  { script: 'en', sign: 'ē', is: /ē/, why: 'A long “e”. Hafs reads it so only in this one word of the Quran.' },
  { script: 'bn', sign: 'রে-', is: /ে-/, why: 'A long “e”. Hafs reads it so only in this one word of the Quran.' },
  { script: 'en', sign: 'ḥ', ar: 'ح', is: /ḥ/, why: 'A strong h from the middle of the throat. Without the dot it is ه.' },
  { script: 'bn', sign: 'হ\u09BC', ar: 'ح', is: /হ\u09BC/, why: 'A strong h from the middle of the throat. Without the dot it is ه.' },
  { script: 'en', sign: 'ṣ', ar: 'ص', is: /ṣ/, why: 'A heavy s, with the back of the tongue raised. Without the dot it is س.' },
  { script: 'bn', sign: 'স\u09BC', ar: 'ص', is: /স\u09BC/, why: 'A heavy s, with the back of the tongue raised. Without the dot it is س.' },
  { script: 'en', sign: 'ḍ', ar: 'ض', is: /ḍ/, why: 'A heavy sound from the side of the tongue. Without the dot it is د.' },
  { script: 'bn', sign: 'দ\u09BC', ar: 'ض', is: /দ\u09BC/, why: 'A heavy sound from the side of the tongue. Without the dot it is د.' },
  { script: 'en', sign: 'ṭ', ar: 'ط', is: /ṭ/, why: 'A heavy t, with the back of the tongue raised. Without the dot it is ت.' },
  { script: 'bn', sign: 'ত\u09BC', ar: 'ط', is: /ত\u09BC/, why: 'A heavy t, with the back of the tongue raised. Without the dot it is ت.' },
  { script: 'en', sign: 'ẓ', ar: 'ظ', is: /ẓ/, why: 'The heavy form of ذ, with the back of the tongue raised.' },
  { script: 'bn', sign: 'য\u09CDব', ar: 'ظ', is: /য\u09CDব/, why: 'The heavy form of ذ, with the back of the tongue raised.' },
  { script: 'bn', sign: 'ক\u09BC', ar: 'ق', is: /ক\u09BC/, why: 'A deep k from the very back of the tongue. Without the dot it is ك.' },
  { script: 'bn', sign: 'জ\u09BC', ar: 'ز', is: /জ\u09BC/, why: 'Like the z in “zoo”. Without the dot it is ج.' },
  { sign: '‘', ar: 'ع', is: /‘/, why: 'A sound from the middle of the throat that Bangla and English do not have.' },
  { sign: '’', ar: 'ء', is: /’/, why: 'A short stop in the throat before the vowel, or after it.' },
  { script: 'en', sign: 'ⁿ', ar: 'ن', is: /ⁿ/, why: 'Say it through the nose.' },
  { script: 'bn', sample: 'অ\u0981', ar: 'ن', is: /.\u0981/g, why: 'Say it through the nose.' },
  { script: 'bn', sample: 'ব\u09CD\u200Cব', is: /(য\u09CDব|[ক-হ]\u09BC?)\u09CD\u200C\1/g, why: 'No vowel here: the letter is said twice, without a break.' },
  { script: 'en', sign: '-', is: /-/, why: 'It only keeps the letters apart: sh-sh is sh said twice, and s-h is s and then h.' },
  { sign: ',', is: /,/, why: 'One must stop here.' }
];

/** Every sign of one kind of letters, for the guide */
export const allSigns = (script: Script) => SIGNS.filter(s => !s.script || s.script === script).map(s => ({ ...s, sign: s.sign ?? s.sample ?? '' }));

export function signsIn(words: SpelledWord[], script: Script): Array<Sign & { sign: string }> {
  const text = words.map(w => w[script] + (w.stops ? ',' : '')).join(' ');
  return SIGNS.flatMap(s => {
    const found = !s.script || s.script === script ? text.match(s.is) : null;
    return found ? [{ ...s, sign: s.sign ?? [...new Set(found)].sort().slice(0, 3).join(' ') }] : [];
  });
}
