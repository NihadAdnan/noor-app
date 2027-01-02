import { useSyncExternalStore } from 'react';
import { BN, type TKey } from '../i18n/bn';
import { DISTRICTS_BN } from '../data/districts';
import { BN_DATA, SURAHS_BN } from '../i18n/bnData';

/*
 * The language of the whole app: English or Bangla.
 *
 * The English text is the key: t('Next prayer') gives that text, or its Bangla from i18n/bn.ts. A text
 * without a Bangla version does not compile. tr() is the same for texts that come from data files.
 * Call them while rendering, not when a module loads, or the text keeps the first language.
 */

export type Lang = 'en' | 'bn';
export type { TKey };

const LANG_KEY = 'noor_lang_v1';

function saved(): Lang | null {
  try {
    const value = localStorage.getItem(LANG_KEY);
    return value === 'en' || value === 'bn' ? value : null;
  } catch {
    return null;
  }
}

/** null until the user has chosen */
let chosen = saved();
const listeners = new Set<() => void>();

function markDocument() {
  document.documentElement.lang = chosen ?? 'en';
  document.title = chosen === 'bn' ? 'নূর — ইসলামিক সঙ্গী' : 'Noor — Islamic Companion';
}
markDocument();

export function setLang(next: Lang) {
  chosen = next;
  try { localStorage.setItem(LANG_KEY, next); } catch { /* ignore */ }
  markDocument();
  listeners.forEach(tell => tell());
}

export const isBangla = () => chosen === 'bn';
export const getLang = (): Lang => chosen ?? 'en';

/** The chosen language; the component renders again when it changes */
export function useLang(): Lang | null {
  return useSyncExternalStore(
    tell => {
      listeners.add(tell);
      return () => listeners.delete(tell);
    },
    () => chosen
  );
}

/* --------------------------------------------------------------- text */

type Vars = Record<string, string | number>;

const fill = (text: string, vars?: Vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (all, name: string) => (!(name in vars) ? all : typeof vars[name] === 'number' ? digits(vars[name]) : vars[name])) : text;

export function t(key: TKey, vars?: Vars): string {
  return fill(isBangla() ? BN[key] : key, vars);
}

const ALL_BN: Record<string, string> = { ...BN_DATA, ...DISTRICTS_BN, ...BN };

/** For names and texts from data files. Unknown texts, like a city found by GPS, stay as they are. */
export function tr(text: string): string {
  return isBangla() ? (ALL_BN[text] ?? text) : text;
}

/* ------------------------------------------------------------ numbers */

const BN_DIGITS = '০১২৩৪৫৬৭৮৯';

/** The same number or text with the digits of the language */
export function digits(value: string | number): string {
  const text = String(value);
  return isBangla() ? text.replace(/\d/g, d => BN_DIGITS[Number(d)]) : text;
}

/** Bangla digits typed by the user, as 0–9 */
export const latin = (text: string) => text.replace(/[০-৯]/g, d => String(BN_DIGITS.indexOf(d)));

/** A count or amount with separators: 1,23,456 in Bangla, 123,456 in English */
export function num(value: number): string {
  const text = value.toLocaleString('en-US');
  if (!isBangla()) return text;
  const [whole, rest] = text.replaceAll(',', '').split('.');
  return digits(whole.replace(/(\d)(?=(\d\d)+\d$)/g, '$1,') + (rest ? `.${rest}` : ''));
}

/* ----------------------------------------------------- dates and time */

const WEEKDAYS_BN = {
  long: ['রবিবার', 'সোমবার', 'মঙ্গলবার', 'বুধবার', 'বৃহস্পতিবার', 'শুক্রবার', 'শনিবার'],
  short: ['রবি', 'সোম', 'মঙ্গল', 'বুধ', 'বৃহঃ', 'শুক্র', 'শনি']
};
const MONTHS_BN = {
  long: ['জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর'],
  short: ['জানু', 'ফেব্রু', 'মার্চ', 'এপ্রিল', 'মে', 'জুন', 'জুলাই', 'আগস্ট', 'সেপ্টে', 'অক্টো', 'নভে', 'ডিসে']
};

interface DateOptions {
  weekday?: 'long' | 'short';
  day?: 'numeric';
  month?: 'long' | 'short';
  year?: 'numeric';
  timeZone?: string;
}

/** Like toLocaleDateString. The Bangla names are our own, because not every phone knows them. */
export function formatDate(date: Date, options: DateOptions): string {
  if (!isBangla()) return date.toLocaleDateString('en-US', options);
  const parts = new Intl.DateTimeFormat('en-US', {
    year: 'numeric', month: 'numeric', day: 'numeric', timeZone: options.timeZone
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value);
  const [y, m, d] = [get('year'), get('month') - 1, get('day')];
  const rest = [
    options.day && digits(d),
    options.month && MONTHS_BN[options.month][m],
    options.year && digits(y)
  ].filter(Boolean).join(' ');
  const weekday = options.weekday && WEEKDAYS_BN[options.weekday][new Date(Date.UTC(y, m, d)).getUTCDay()];
  return [weekday, rest].filter(Boolean).join(', ');
}

/** Bangla has no am and pm: the part of the day goes before the time */
function partOfDay(hour: number, minute: number, month: number): string {
  if (hour < 3 || (hour === 3 && minute < 30)) return 'রাত';
  if (hour < 6) return 'ভোর';
  if (hour < 12) return 'সকাল';
  if (hour < 15) return 'দুপুর';
  // From October to February the sun sets before six
  if (hour < 17 || (hour === 17 && month > 2 && month < 10)) return 'বিকাল';
  return hour < 19 || (hour === 19 && month > 2 && month < 10) ? 'সন্ধ্যা' : 'রাত';
}

/** 5:18 AM or ভোর ৫:১৮; bare leaves out the part of the day */
const clocks = new Map<string, Intl.DateTimeFormat>();
/** Making one of these takes far longer than using it, and a year of reminders uses thousands */
export function clockFor(locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  const key = `${locale}${JSON.stringify(options)}`;
  let clock = clocks.get(key);
  if (!clock) clocks.set(key, clock = new Intl.DateTimeFormat(locale, options));
  return clock;
}

export function formatTime(date: Date, timeZone?: string, bare = false): string {
  const parts = clockFor('en-US', {
    month: 'numeric', hour: 'numeric', minute: '2-digit', hourCycle: 'h23', timeZone
  }).formatToParts(date);
  const get = (type: string) => Number(parts.find(p => p.type === type)?.value);
  const [hour, minute] = [get('hour'), get('minute')];
  const time = digits(`${hour % 12 || 12}:${String(minute).padStart(2, '0')}`);
  if (bare) return time;
  return isBangla() ? `${partOfDay(hour, minute, get('month'))} ${time}` : `${time} ${hour < 12 ? 'AM' : 'PM'}`;
}

/** 3:36 PM – 4:56 PM or বিকাল ৩:৩৬ – ৪:৫৬: Bangla says the part of the day once when it is the same */
export function formatTimeRange(start: number, end: number, timeZone?: string): string {
  const [from, to] = [formatTime(new Date(start), timeZone), formatTime(new Date(end), timeZone)];
  const samePart = isBangla() && from.split(' ')[0] === to.split(' ')[0];
  return `${from} – ${samePart ? to.split(' ')[1] : to}`;
}

/* --------------------------------------------------------- references */

export const surahName = (s: { number: number; englishName: string }) =>
  isBangla() ? (SURAHS_BN[s.number - 1]?.[0] ?? s.englishName) : s.englishName;
export const surahMeaning = (s: { number: number; englishNameTranslation: string }) =>
  isBangla() ? (SURAHS_BN[s.number - 1]?.[1] ?? s.englishNameTranslation) : s.englishNameTranslation;

/** Parts of a hadith number: 596a is ৫৯৬ক in Bangla */
const PARTS_BN = 'কখগঘঙচছজঝঞটঠডঢণতথদধনপফবভমযর';
export const refNumber = (value: string) =>
  isBangla() ? digits(value.replace(/(\d)([a-z])(?![a-z])/g, (_, n: string, part: string) => n + PARTS_BN[part.charCodeAt(0) - 97])) : value;
/** A number typed in Bangla, as it is stored */
export const plainRefNumber = (text: string) =>
  latin(text).replace(/(\d)([ক-র])$/, (all, n: string, part: string) => (PARTS_BN.includes(part) ? n + String.fromCharCode(97 + PARTS_BN.indexOf(part)) : all));

/** "Sahih Muslim 596a", "Quran 2:43" or "Ar-Ra'd 13:28" */
export function reference(ref: string): string {
  if (!isBangla()) return ref;
  const [, book, number] = /^(.*?) (\d.*)$/.exec(ref) ?? [];
  if (!book) return tr(ref);
  const surah = number.includes(':') && book !== 'Quran' ? SURAHS_BN[parseInt(number) - 1]?.[0] : undefined;
  return `${surah ?? tr(book)} ${refNumber(number)}`;
}

const GRADE_WORDS: Array<[RegExp, string]> = [
  [/Agreed Upon/g, 'মুত্তাফাকুন আলাইহি'],
  [/Bukhari And Muslim/g, 'বুখারি ও মুসলিম'],
  [/Bukhari/g, 'বুখারি'],
  [/Muslim/g, 'মুসলিম'],
  [/Lighairihi/g, 'লিগাইরিহি'],
  [/Isnaad/g, 'ইসনাদ'],
  [/Mauquf|Muquf/g, 'মাওকুফ'],
  [/Maqtu/g, 'মাকতু'],
  [/Mutawatir/g, 'মুতাওয়াতির'],
  [/Matn/g, 'মতন'],
  [/Mukhtasar/g, 'মুখতাসার'],
  [/Shadh/g, 'শায'],
  [/Hadith/g, 'হাদিস'],
  [/Sahih/g, 'সহিহ'],
  [/Hasan/g, 'হাসান'],
  [/Daif/g, 'যঈফ']
];

/** The grade of a hadith, like "Isnaad Sahih" */
export const gradeName = (grade: string) =>
  isBangla() ? digits(GRADE_WORDS.reduce((text, [word, bn]) => text.replace(word, bn), grade)) : grade;
