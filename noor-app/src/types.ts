export type TabId = 'today' | 'quran' | 'hadith' | 'qibla' | 'dhikr' | 'tracker' | 'more';
export type ThemeMode = 'light' | 'dark';
/** 'Auto' = the method of the country where the person is */
export type CalcMethodId = 'Auto' | FixedMethodId;
export type FixedMethodId = 'Karachi' | 'MWL' | 'ISNA' | 'Egypt' | 'UmmAlQura' | 'Singapore' | 'Turkey' | 'Dubai' | 'Kuwait' | 'Qatar' | 'Morocco' | 'Tunisia' | 'Jordan' | 'Russia' | 'Portugal' | 'France';
export type MadhabId = 'Hanafi' | 'Shafi';
export type TranslationLang = 'en' | 'bn' | 'both';

export interface GpsPosition {
  lat: number;
  lng: number;
  /** The phone says it is within this many metres of the true place */
  accuracy: number;
}

export interface CityLocation {
  name: string;
  country: string;
  lat: number;
  lng: number;
  timeZone?: string;
  /** GPS only: right to within this many metres */
  accuracy?: number;
  /** A place the user searched for: exact enough to look for mosques around it */
  isSpot?: boolean;
  /** A whole district: the longitudes of its ends, so that one timetable is right everywhere in it (data/districts.ts) */
  edges?: { east: number; dawn: number; dusk: number };
}

/** 'gps' follows the phone's position on every open; 'manual' keeps the city the user picked. */
export type LocationMode = 'gps' | 'manual';

/** Where the settings are kept in localStorage */
export const SETTINGS_KEY = 'noor_settings_v1';

export interface AppSettings {
  /** The design the theme was chosen in. 2 = midnight blue and gold, where dark is the main look. */
  look?: number;
  /** 2 = the method follows the country, unless the user picked one */
  times?: number;
  theme: ThemeMode;
  location: CityLocation;
  locationMode: LocationMode;
  /** Days added to the Umm al-Qura Hijri date. null = automatic (−1 in Bangladesh, 0 elsewhere). */
  hijriOffset: number | null;
  calcMethod: CalcMethodId;
  madhab: MadhabId;
  translationLang: TranslationLang;
  arabicFontSize: number;
  /** Quran reciter id, see RECITERS in lib/quranApi */
  reciter: string;
  /** The tafsir that was read last, see TAFSIRS in lib/tafsirApi */
  tafsir?: string;
  /** The detailed one the reader prefers */
  tafsirFull?: string;
  showTransliteration: boolean;
  currency: 'BDT' | 'USD' | 'GBP' | 'SAR';
  prayerAlerts: Partial<Record<AlertId, boolean>>;
  /** Sound of notifications: Noor's own, the phone's usual one, or only vibration */
  alertSound: AlertSound;
  /** Sound and vibration for taps in the app */
  sounds: boolean;
  vibration: boolean;
}

export type AlertSound = 'noor' | 'phone' | 'vibrate';

/** Everything a reminder can be set for: the prayer times, the forbidden times and Tahajjud */
export type AlertId = PrayerItem['id'] | 'zawal' | 'sunset' | 'tahajjud';

export interface PrayerItem {
  id: 'fajr' | 'sunrise' | 'dhuhr' | 'asr' | 'maghrib' | 'isha';
  name: string;
  arabic: string;
  time: Date;
  formatted: string;
  status: 'done' | 'next' | 'upcoming';
}

export interface SurahSummary {
  number: number;
  name: string;
  englishName: string;
  englishNameTranslation: string;
  numberOfAyahs: number;
  revelationType: string;
}

export interface AyahDetail {
  numberInSurah: number;
  arabic: string;
  english: string;
  bangla?: string;
}

export interface SurahDetail {
  meta: SurahSummary;
  ayahs: AyahDetail[];
}

export type DuaCategory =
  | 'morning' | 'sleep' | 'prayer' | 'daily' | 'travel' | 'hardship' | 'forgive' | 'family' | 'guidance';

export interface DuaItem {
  id: string;
  category: DuaCategory;
  title: string;
  arabic: string;
  transliteration: string;
  english: string;
  bangla: string;
  reference: string;
  /** Grade of the hadith (not set for Quran duas) */
  grade?: string;
  /** When or how often to say it */
  when?: string;
  /** The hadith in the bundled library */
  hadith?: { book: string; chapter: number; target: string };
}

export interface TasbihPreset {
  id: string;
  label: string;
  arabic: string;
  meaning: string;
  banglaMeaning: string;
  defaultGoal: number;
  /** What an authentic hadith says about it */
  virtue: string;
  reference: string;
  hadith: { book: string; chapter: number; target: string };
}

export interface NameOfAllah {
  number: number;
  arabic: string;
  transliteration: string;
  meaning: string;
  bangla: string;
  /** Verse where the name itself describes Allah, e.g. '59:22' */
  quran?: string;
}

export interface MosqueItem {
  id: number;
  name: string;
  nameBn?: string;
  lat: number;
  lng: number;
  /** In a straight line from the person */
  distanceKm: number;
  walkingMinutes?: number;
  /** The time is worked out from the distance, not from the streets */
  isEstimatedWalk?: boolean;
  address?: string;
  imageUrl?: string;
}
