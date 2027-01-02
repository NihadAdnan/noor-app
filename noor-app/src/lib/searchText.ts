/* Shared by the app and scripts/build-search.mjs: both must read words in exactly the same way. */

/** Ignores case, Arabic vowel marks and common spelling variants, so typed text matches the book's text. */
export function normalize(s: string): string {
  return s
    .toLowerCase()
    .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u0640\u200C-\u200F]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[‘’`´]/g, "'")
    .replace(/[০-৯]/g, d => String(d.charCodeAt(0) - 0x09e6))
    .normalize('NFC')
    // Bangla spellings differ between translators: নিয়ত, নিয়াত and নিয়্যাত are the same word
    .replace(/\u09CD\u09AF/g, '')
    .replace(/\u09AF\u09BC\u09BE/g, '\u09AF\u09BC');
}

/** The words of a text: Qur'an is one word, Arabic ones are without the article ال. A single letter is not a word to search for. */
export function wordsOf(text: string): string[] {
  return (normalize(text).replace(/'/g, '').match(/[\p{L}\p{M}\p{N}]+/gu) ?? [])
    .filter(w => w.length > 1)
    .map(w => (w.startsWith('ال') && w.length > 4 ? w.slice(2) : w));
}

/**
 * The same thing, written in different ways: other spellings of a word, and the names that different translators use.
 * Each list is written as normalize() leaves it. Spellings that only differ in letters that sound alike (ী/ি, ূ/ু, শ/স,
 * য/জ, ণ/ন) need no list, see foldSpelling().
 */
const SAME: string[][] = ([
  ['নামায', 'নামাজ', 'নামায়', 'সালাত', 'সালাহ', 'সলাত', 'সলাহ', 'ছালাত', 'ছালাহ'],
  ['salah', 'salat', 'salaah', 'salaat', 'namaz', 'prayer'],
  // Fasting: রোজা, রোযা, সিয়াম, সাওম
  ['রোজা', 'রোযা', 'সিয়াম', 'ছিয়াম', 'সাওম', 'সওম', 'ছাওম', 'ছওম'],
  ['fasting', 'sawm', 'saum', 'siyam', 'siyaam'],
  ['রমজান', 'রমযান', 'রমাযান', 'রামাযান', 'রামাজান', 'রমাদান', 'রামাদান', 'রমাদ্বান'],
  ['ramadan', 'ramadhan', 'ramadaan', 'ramzan', 'ramazan'],
  ['ওযু', 'ওজু', 'অযু', 'অজু', 'উযু', 'উজু', 'ওযূ', 'অযূ', 'উযূ', 'ওজূ', 'অজূ', 'উজূ'],
  ['wudu', 'wudhu', 'wuduu', 'wuzu', 'ablution'],
  ['কুরআন', 'কোরআন', 'কুরান', 'কোরান', 'ক্বুরআন'],
  ['quran', 'koran', 'quraan'],
  ['হজ্জ', 'হজ্ব', 'হজ', 'হাজ্জ'],
  ['উমরা', 'ওমরা', 'উমরাহ', 'ওমরাহ'],
  ['umra', 'umrah'],
  ['zakat', 'zakah', 'zakaat', 'zakaah', 'zakath'],
  ['যাকাত', 'জাকাত', 'যাকাহ'],
  ['দুআ', 'দোআ', 'দোয়া', 'দুয়া', 'দো\'আ'],
  ['dua', 'duaa'],
  ['নবী', 'নবি'],
  ['ওহী', 'ওহি', 'অহি', 'অহী'],
  ['দীন', 'দ্বীন'],
  ['ঈসা', 'ইসা'],
  ['ইশা', 'এশা', 'ঈশা'],
  ['সূরা', 'সুরা', 'ছূরা', 'ছুরা'],
  ['ঈমান', 'ইমান'],
  ['জানাযা', 'জানাজা', 'জানাযাহ', 'জানাজাহ'],
  ['সিজদা', 'সেজদা', 'সাজদা', 'সাজদাহ', 'সিজদাহ', 'সেজদাহ'],
  ['রুকূ', 'রুকু'],
  ['কিয়ামত', 'কেয়ামত', 'কিয়ামাত', 'ক্বিয়ামত'],
  ['ইবাদত', 'এবাদত', 'ইবাদাত'],
  ['হিদায়াত', 'হেদায়াত', 'হেদায়েত', 'হিদায়েত'],
  ['ফিরিশতা', 'ফেরেশতা', 'ফেরেস্তা', 'ফিরিস্তা', 'ফেরেশ্তা', 'ফিরিশ্তা'],
  ['মুমিন', 'মোমিন', 'মু\'মিন'],
  ['মুনাফিক', 'মোনাফেক', 'মুনাফেক'],
  ['কাফির', 'কাফের'],
  ['মুশরিক', 'মুশরেক', 'মোশরেক'],
  ['শিরক', 'শেরক', 'শির্ক'],
  ['জিহাদ', 'জেহাদ'],
  ['যিকর', 'জিকর', 'যিকির', 'জিকির'],
  ['কিতাব', 'কেতাব'],
  ['জুমুআ', 'জুমআ', 'জুমা', 'জুম্মা', 'জুমুয়া'],
  ['জামাআত', 'জামাত', 'জামায়াত'],
  ['বিতর', 'বিতির', 'বেতের', 'বেতর'],
  ['সাহরী', 'সেহরী', 'সাহরি', 'সেহরি', 'সাহারী', 'সাহারি'],
  ['মিসওয়াক', 'মেসওয়াক'],
  ['ইকামত', 'একামত', 'ইকামাত'],
  ['তিলাওয়াত', 'তেলাওয়াত'],
  ['গুনাহ', 'গোনাহ'],
  ['সাদাকা', 'সদকা', 'সাদকা', 'সাদাকাহ', 'সদাকা', 'ছদকা', 'সাদ্কা'],
  ['ফিতনা', 'ফেতনা', 'ফিতনাহ'],
  ['কিবলা', 'কেবলা', 'ক্বিবলা'],
  ['সুন্নাত', 'সুন্নত', 'সুন্নাহ'],
  ['মুহাম্মাদ', 'মুহাম্মদ', 'মোহাম্মদ', 'মোহাম্মাদ'],
  ['muhammad', 'mohammad', 'mohammed', 'muhammed', 'mohamed'],
  ['আয়িশা', 'আয়েশা', 'আইশা', 'আয়শা', 'আয়িশাহ', 'আয়েশাহ', 'আইশাহ'],
  ['aisha', 'ayesha', 'aishah', 'aesha', 'aysha'],
  ['খাদিজা', 'খাদীজা', 'খাদেজা', 'খাদীজাহ', 'খাদিজাহ'],
  ['ফাতিমা', 'ফাতেমা', 'ফাতিমাহ', 'ফাতিমাহ্'],
  ['হুরায়রা', 'হুরাইরা', 'হুরায়রাহ', 'হুরাইরাহ', 'হোরায়রা', 'হুরাইরাহ্'],
  ['huraira', 'hurairah', 'hurayra', 'hurayrah', 'hurairoh', 'hurerah', 'hurera'],
  ['আবূ', 'আবু'],
  ['উমর', 'ওমর', 'উমার', 'ওমার'],
  ['umar', 'omar'],
  ['উসমান', 'ওসমান', 'উছমান', 'ওছমান'],
  ['uthman', 'usman', 'othman', 'osman'],
  ['হুসাইন', 'হোসাইন', 'হুসায়ন', 'হোসেন', 'হুসায়েন'],
  ['ইবরাহীম', 'ইব্রাহীম', 'ইবরাহিম', 'ইব্রাহিম'],
  ['জিবরীল', 'জিবরাঈল', 'জিব্রাঈল', 'জিবরাইল', 'জিব্রাইল', 'জিবরিল', 'জিব্রীল'],
  ['makkah', 'mecca', 'makka', 'meccah'],
  ['madinah', 'medina', 'madina', 'medinah'],
  ['মক্কা', 'মাক্কা', 'মাক্কাহ', 'মক্কাহ'],
  ['kabah', 'kaaba', 'kaabah', 'kaba'],
  ['কাবা', 'কা\'বা', 'কাবাহ', 'কাবাঘর']
] as string[][]).map(names => [...new Set(names.map(n => normalize(n).replace(/'/g, '')))]);

/** Letters that are said alike, and are therefore written one for the other. The length of a text stays the same. */
const ALIKE: Array<[RegExp, string]> = [[/ঈ/g, 'ই'], [/ঊ/g, 'উ'], [/ী/g, 'ি'], [/ূ/g, 'ু'], [/ণ/g, 'ন'], [/[শষ]/g, 'স'], [/য(?!\u09BC)/g, 'জ'], [/ৎ/g, 'ত']];
/** With these, two different words would become one: দিন (day) and দীন (religion), আশা (hope) and আসা (to come) … */
const DIFFERENT = /^(?:দিন|দীন|আশা|আসা|সোনা|শোনা|বাধা|বাঁধা|সূরা|সুরা|শূরা|শুরা|ঈসা|ইসা|ইশা|ঈশা|জীবি|জিবি|নীচ|নিচ|শাবী|সাবী|সাবি|হাসি|হাশি|শামা|সামা|সারা|শারা|শেষে|সেসে|বিশে|বিষে|আসে|আশে|আসি|আশি|জাবা|যাবা|জানে|যানে|জানা|যানা|নিল|নীল|মাসে|মাষে|কোণ|সাদী|সাদি|শাদি|শাদী|সাপ|শাপ|সবে|শবে)/;

export function foldSpelling(text: string): string {
  let out = text.replace(/ঁ/g, '').replace(/([কত])্ব/g, '$1').replace(/ঙ্গ|ং/g, 'ঙ');
  for (const [letters, one] of ALIKE) out = out.replace(letters, one);
  return out;
}

/** The searched word in its folded form, or null when only its own spelling may count: too short, or another word would be found */
export function folded(word: string): string | null {
  if (!/[\u0980-\u09FF]/.test(word) || DIFFERENT.test(word)) return null;
  const fold = foldSpelling(word);
  return fold.length > 3 ? fold : null;
}

const known = new Map<string, string[]>();
/** A searched word and its other names, endings kept: নামাজের → নামাযের, সালাতের … */
export function sameWords(word: string): string[] {
  let names = known.get(word);
  if (!names) {
    names = [word];
    let longest = 0;
    for (const list of SAME) {
      const name = list.filter(n => word.startsWith(n)).sort((a, b) => b.length - a.length)[0];
      if (!name || name.length <= longest) continue;
      longest = name.length;
      names = [...new Set([word, ...list.map(n => n + word.slice(name.length))])];
    }
    if (known.size > 500) known.clear();
    known.set(word, names);
  }
  return names;
}

/** How a word of a text answers to a searched word, in any spelling: 2 = the word itself, 1 = a longer one, 0 = another word */
export function likeness(own: string, searched: string): 0 | 1 | 2 {
  let best: 0 | 1 = 0;
  for (const name of sameWords(searched)) {
    if (own === name) return 2;
    if (own.startsWith(name)) best = 1;
    const fold = folded(name);
    if (!fold || DIFFERENT.test(own)) continue;
    const ownFold = foldSpelling(own);
    if (ownFold === fold) return 2;
    if (ownFold.startsWith(fold)) best = 1;
  }
  return best;
}

/** Whether a short text (a name, a title) has every searched word, in any spelling */
export function hasWords(text: string, query: string, fromStart = false): boolean {
  // With a space before every word, and one before the searched word: "দয়া" is then not found inside "হৃদয়"
  const gap = fromStart ? ' ' : '';
  const where = fromStart ? ` ${normalize(text).replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ')}` : normalize(text);
  const fold = foldSpelling(where);
  return normalize(query).trim().split(/\s+/).every(w => sameWords(w).some(n => {
    const own = folded(n);
    return where.includes(gap + n) || (own !== null && fold.includes(gap + own));
  }));
}

/** Every file in which a word can be: each spelling of its first two letters has a file of its own */
export function shardsOf(word: string): string[] {
  if (!folded(word)) return [shardOf(word)];
  const letters = [...foldSpelling(word).slice(0, 2)].map(letter => ['ইঈ', 'উঊ', 'িী', 'ুূ', 'নণ', 'সশষ', 'জয', 'তৎ'].find(all => all[0] === letter) ?? letter);
  const starts = [...letters[0]].flatMap(a => [...letters[1]].map(b => a + b));
  return [...new Set([shardOf(word), ...starts.map(shardOf)])];
}

/** The words that only stand in brackets are kept in this many files (scripts/build-brackets.mjs) */
export const BRACKET_FILES = 32;
export const bracketFile = (word: string): number => (word.charCodeAt(0) * 31 + word.charCodeAt(1)) % BRACKET_FILES;

/** Words are kept in files by their first two letters */
export function shardOf(word: string): string {
  return [0, 1].map(i => word.charCodeAt(i).toString(16)).join('-');
}
