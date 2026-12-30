import { SURAHS_BN } from '../i18n/bnData';
import type { AyahDetail, SurahSummary } from '../types';
import { juzSpans } from './hifz';
import { latin } from './i18n';
import { fetchSurahDetail, SURAHS } from './quranApi';
import { distance, foldName, parseQuery, type Query, withoutBrackets } from './searchQuery';
import { folded, foldSpelling, hasWords, normalize, sameWords } from './searchText';

/*
 * Search in the whole Quran: by surah, by place ("2:255", "Baqarah 255", "juz 30"), or by words in Arabic, Bangla
 * or English. The text is inside the app, so it also works without internet.
 */

export interface AyahHit {
  surah: SurahSummary;
  ayah: AyahDetail;
  /** The text the words were found in */
  field: 'arabic' | 'english' | 'bangla';
}

/** Other names of surahs, as they are known in this country and in older books */
const OTHER_NAMES: Record<number, string> = {
  1: 'সূরা ফাতেহা, আলহামদু সূরা, Alhamdu, Al-Hamd, الحمد', 9: 'বারাআত, Baraah, براءة', 17: 'বনী ইসরাঈল, বনি ইসরাইল, Bani Israil, بني إسرائيل',
  35: 'Al-Malaikah, الملائكة', 40: 'মুমিন, Al-Mumin, المؤمن', 41: 'হা-মীম সাজদাহ, হামিম সেজদা, Ha Mim Sajdah, حم السجدة', 47: 'Al-Qital, القتال',
  76: 'দাহর, Ad-Dahr, الدهر', 94: 'আলাম নাশরাহ, ইনশিরাহ, Al-Inshirah, Alam Nashrah, الانشراح', 99: 'যিলযাল, Zilzal', 106: 'কুরাইশ, কোরাইশ, Quraish',
  111: 'লাহাব, আবি লাহাব, তাব্বাত, Al-Lahab, Tabbat, اللهب, تبت', 112: 'কুল হুয়াল্লাহ, Qul Huwallah, Tawhid, التوحيد'
};

/** Ayahs that people know by a name */
export interface NamedAyah {
  surah: number;
  from: number;
  to: number;
  name: 'Ayatul Kursi' | 'The last two ayahs of Al-Baqarah' | 'The Ayah of Light';
  /** What people type, folded with foldName() */
  typed: RegExp;
}
const NAMED: NamedAyah[] = [
  { surah: 2, from: 255, to: 255, name: 'Ayatul Kursi', typed: /^(?:a[iy]a[th]?[uao]?l?k[uo]rs[iy]|k[uo]rs[iy]|আ[ইয\u09BC]*াতুল?কুর[স]ি|কুরসি|ايهالكرسي|ايتالكرسي|الكرسي|كرسي)$/ },
  { surah: 2, from: 285, to: 286, name: 'The last two ayahs of Al-Baqarah', typed: /^(?:amanar?r?asul|আমানাররাসুল|আমানাররসুল|امنالرسول)$/ },
  { surah: 24, from: 35, to: 35, name: 'The Ayah of Light', typed: /^(?:a[iy]a[th]?[uao]?n?l?nu?r|আ[ইয\u09BC]*াতুননুর|আ[ইয\u09BC]*াতুনুর|ايهالنور)$/ }
];

/** "Ayatul Kursi", "আয়াতুল কুরসি" … */
export function findNamedAyah(typed: string): NamedAyah | null {
  const plain = foldSpelling(normalize(typed)).replace(/[^\p{L}\p{M}]/gu, '').replace(/আয\u09BC(?!া)/g, 'আয\u09BCা').replace(/ee/g, 'i').replace(/([a-z])\1+/g, '$1');
  return NAMED.find(a => a.typed.test(plain)) ?? null;
}

/** Surahs by number, name or meaning */
export function findSurahs(typed: string): SurahSummary[] {
  const query = typed.trim();
  if (!query) return SURAHS;
  // Only signs, like "-" or "("
  if (!/[\p{L}\p{N}]/u.test(query)) return [];
  const number = latin(query);
  if (/^\d+$/.test(number)) return SURAHS.filter(s => String(s.number) === number);
  const fold = foldName(query);
  const found = SURAHS.filter(s =>
    [s.englishName, s.englishNameTranslation, s.name, ...SURAHS_BN[s.number - 1], ...(OTHER_NAMES[s.number]?.split(', ') ?? [])].some(name => hasWords(name, query)) ||
    (fold.length > 2 && [s.englishName, SURAHS_BN[s.number - 1][0]].some(name => foldName(name).startsWith(fold)))
  );
  // One letter off: Rehman, ফাতেহা, কাওসার
  if (found.length || fold.length < 4) return found;
  return SURAHS.filter(s => [s.englishName, SURAHS_BN[s.number - 1][0]].some(name => distance(foldName(name), fold, 1) <= 1));
}

export interface QuranPlace {
  surah: SurahSummary;
  ayah: number;
  /** Set when a juz was asked for */
  juz?: number;
}

/** "2:255", "2 255", "Baqarah 255", "বাকারা ২৫৫", "juz 30", "পারা ৩০" */
export function findPlace(typed: string): QuranPlace | null {
  const query = latin(typed.trim().toLowerCase());
  const juz = Number(/^(?:juz|juzz|para|পারা|জুয|জুজ|جزء|الجزء)\s*(\d+)$/.exec(query.normalize('NFC').replace(/য\u09BC/g, 'য'))?.[1]);
  if (juz >= 1 && juz <= 30) {
    const [first] = juzSpans(juz);
    return { surah: SURAHS[first.surah - 1], ayah: first.from, juz };
  }
  const [, name, at] = /^(.+?)[\s:.,\-–/]+(\d+)$/.exec(query) ?? [];
  if (!name) return null;
  const ayah = Number(at);
  const surah = /^\d+$/.test(name) ? SURAHS[Number(name) - 1] : findSurahs(name)[0];
  return surah && ayah >= 1 && ayah <= surah.numberOfAyahs ? { surah, ayah } : null;
}

interface Row {
  surah: SurahSummary;
  ayah: AyahDetail;
  arabic: string;
  english: string;
  bangla: string;
  /** The Bangla with letters that sound alike written the same, see foldSpelling() */
  banglaFold: string;
}

/**
 * The Uthmani text writes many long vowels differently from everyday Arabic: ٱلصَّلَوٰة is الصلاة, ٱلْكِتَـٰب is الكتاب.
 * Here they become an alif, as in everyday spelling. Hamza is left out, because it is written in many ways.
 */
const plainArabic = (text: string) =>
  normalize(text.replace(/و\u0670/g, 'ا').replace(/ى\u0670/g, 'ى').replace(/\u0670/g, 'ا'))
    .replace(/[\u06D6-\u06ED]/g, '')
    .replace(/[ءؤئ]/g, '')
    .replace(/ٱ/g, 'ا')
    .replace(/[^\p{L}\s]/gu, '')
    .replace(/ا{2,}/g, 'ا')
    .replace(/\s+/g, ' ');

const patterns = new Map<string, string>();
/** A typed word as a pattern: every letter must be there, but an alif may have been left out while typing (الرحمن) */
function arabicPattern(word: string): string {
  let pattern = patterns.get(word);
  if (pattern === undefined) {
    pattern = [...plainArabic(word).trim()].map(c => (c === 'ا' ? '[اي]' : c)).join('ا?');
    patterns.set(word, pattern);
  }
  return pattern;
}

/** What is in brackets is the translator's explanation, so it is not searched */
const lines = (text: string) => ` ${normalize(withoutBrackets(text)).replace(/'/g, '').replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')} `;

let rows: Promise<Row[]> | undefined;

async function readAll(): Promise<Row[]> {
  const out: Row[] = [];
  for (let from = 0; from < SURAHS.length; from += 12) {
    const part = await Promise.all(SURAHS.slice(from, from + 12).map(s => fetchSurahDetail(s.number)));
    for (const { meta, ayahs } of part) {
      // A surah that is left out in silence would make a search untrue
      if (!ayahs.length) throw new Error(`Surah ${meta.number} could not be read`);
      for (const ayah of ayahs) {
        const bangla = lines(ayah.bangla ?? '');
        out.push({ surah: meta, ayah, arabic: ` ${plainArabic(ayah.arabic)} `, english: lines(ayah.english), bangla, banglaFold: foldSpelling(bangla) });
      }
    }
  }
  return out;
}

const isArabic = (word: string) => /[\u0600-\u06FF]/.test(word);

/** 2 = a whole word, 1 = the beginning of one, 0 = not there */
function strength(text: string, word: string, arabic: boolean, fold = ''): number {
  if (arabic) {
    const pattern = arabicPattern(word);
    if (!pattern) return 0;
    if (new RegExp(` (?:ال)?${pattern} `).test(text)) return 2;
    // "And", "the" or "with" may stand before a word as part of it
    return new RegExp(word.length > 2 ? pattern : ` ${pattern}`).test(text) ? 1 : 0;
  }
  let best = 0;
  for (const name of sameWords(word)) {
    if (text.includes(` ${name} `)) return 2;
    if (text.includes(` ${name}`)) best = 1;
    const own = fold && folded(name);
    if (!own) continue;
    if (fold.includes(` ${own} `)) return 2;
    if (fold.includes(` ${own}`)) best = 1;
  }
  return best;
}

function scoreIn(text: string, { words, phrases, without }: Query, arabic: boolean, fold: string): number {
  let score = 0;
  for (const w of words) {
    const s = strength(text, w, arabic, fold);
    if (!s) return 0;
    score += s;
  }
  const hasRow = (list: string[]) => (arabic ? new RegExp(list.map(arabicPattern).join(' (?:ال)?')).test(text) : text.includes(` ${list.join(' ')}`));
  if (!phrases.every(hasRow)) return 0;
  if (without.some(w => isArabic(w) === arabic && strength(text, w, arabic, fold))) return 0;
  // The words next to each other count for more
  return score + (words.length > 1 && hasRow(words) ? words.length : 0);
}

/** The ayahs with all of these words, the best first */
export async function searchAyahs(typed: string): Promise<AyahHit[]> {
  const query = parseQuery(typed);
  if (!query.words.length) return [];
  rows ??= readAll();
  rows.catch(() => (rows = undefined));
  const all = await rows;
  const arabic = query.words.every(isArabic);
  const fields = arabic ? (['arabic'] as const) : (['bangla', 'english'] as const);
  const found: Array<AyahHit & { score: number }> = [];
  for (const row of all) {
    for (const field of fields) {
      const score = scoreIn(row[field], query, arabic, field === 'bangla' ? row.banglaFold : '');
      if (!score) continue;
      found.push({ surah: row.surah, ayah: row.ayah, field, score });
      break;
    }
  }
  return found.sort((a, b) => b.score - a.score);
}

/** Which words of an Arabic ayah were searched, as it is written there */
export function isArabicHit(word: string, searched: string[]): boolean {
  const own = plainArabic(word);
  return searched.some(s => new RegExp(s.length > 2 ? arabicPattern(s) : `^${arabicPattern(s)}`).test(own));
}
