import { OFFLINE_SURAH_DETAILS, OFFLINE_SURAH_INDEX } from '../data/islamicData';
import type { SurahDetail, SurahSummary } from '../types';

const INDEX_CACHE_KEY = 'noor_surah_index_v1';
const SURAH_CACHE_PREFIX = 'noor_surah_detail_v1_';

export async function fetchSurahIndex(): Promise<{ list: SurahSummary[]; offline: boolean }> {
  try {
    const cached = localStorage.getItem(INDEX_CACHE_KEY);
    if (cached) {
      const parsed = JSON.parse(cached) as SurahSummary[];
      if (Array.isArray(parsed) && parsed.length === 114) {
        return { list: parsed, offline: false };
      }
    }
  } catch {
    // ignore storage errors
  }

  try {
    const res = await fetch('https://api.alquran.cloud/v1/surah');
    if (!res.ok) throw new Error('Network error');
    const json = await res.json();
    const list: SurahSummary[] = json.data;
    if (Array.isArray(list) && list.length > 0) {
      try {
        localStorage.setItem(INDEX_CACHE_KEY, JSON.stringify(list));
      } catch {
        // ignore quota errors
      }
      return { list, offline: false };
    }
    throw new Error('Invalid payload');
  } catch {
    return { list: OFFLINE_SURAH_INDEX, offline: true };
  }
}

// Phone storage for the web view is small (~5 MB): keep only the most recently read surahs.
const MAX_CACHED_SURAHS = 12;
const SURAH_ORDER_KEY = 'noor_surah_cache_order_v1';

function saveSurahToCache(cacheKey: string, detail: SurahDetail) {
  let order: string[] = [];
  try {
    order = (JSON.parse(localStorage.getItem(SURAH_ORDER_KEY) || '[]') as string[]).filter(k => k !== cacheKey);
  } catch {
    order = [];
  }
  order.push(cacheKey);
  while (order.length > MAX_CACHED_SURAHS) {
    const old = order.shift();
    if (old) localStorage.removeItem(old);
  }
  // On a full storage, drop the oldest entries until it fits
  for (let attempt = 0; attempt < 6; attempt++) {
    try {
      localStorage.setItem(cacheKey, JSON.stringify(detail));
      localStorage.setItem(SURAH_ORDER_KEY, JSON.stringify(order));
      return;
    } catch {
      const old = order.shift();
      if (!old || old === cacheKey) return;
      localStorage.removeItem(old);
    }
  }
}

export async function fetchSurahDetail(surahNumber: number, fallbackMeta?: SurahSummary): Promise<SurahDetail> {
  const cacheKey = `${SURAH_CACHE_PREFIX}${surahNumber}`;
  try {
    const cached = localStorage.getItem(cacheKey);
    if (cached) {
      return JSON.parse(cached) as SurahDetail;
    }
  } catch {
    // ignore storage errors
  }

  try {
    const res = await fetch(
      `https://api.alquran.cloud/v1/surah/${surahNumber}/editions/quran-uthmani,en.sahih,bn.bengali`
    );
    if (!res.ok) throw new Error('Failed to load surah');
    const json = await res.json();
    const [arData, enData, bnData] = json.data;

    const detail: SurahDetail = {
      meta: {
        number: arData.number,
        name: arData.name,
        englishName: arData.englishName,
        englishNameTranslation: arData.englishNameTranslation,
        numberOfAyahs: arData.numberOfAyahs,
        revelationType: arData.revelationType
      },
      ayahs: arData.ayahs.map((a: { numberInSurah: number; text: string }, i: number) => ({
        numberInSurah: a.numberInSurah,
        arabic: a.text,
        english: enData?.ayahs?.[i]?.text || '',
        bangla: bnData?.ayahs?.[i]?.text || ''
      })),
      isOfflineFallback: false
    };

    saveSurahToCache(cacheKey, detail);
    return detail;
  } catch {
    if (OFFLINE_SURAH_DETAILS[surahNumber]) {
      return OFFLINE_SURAH_DETAILS[surahNumber];
    }
    return {
      meta: fallbackMeta || OFFLINE_SURAH_INDEX[0],
      isOfflineFallback: true,
      ayahs: [
        {
          numberInSurah: 1,
          arabic: 'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
          english: 'Connect to the internet once to download this Surah for offline reading.',
          bangla: 'অফলাইনে পড়ার জন্য একবার ইন্টারনেটে সংযুক্ত হয়ে এই সূরাটি লোড করুন।'
        }
      ]
    };
  }
}

export function getSurahAudioUrl(surahNumber: number): string {
  return `https://cdn.islamic.network/quran/audio-surah/128/ar.alafasy/${surahNumber}.mp3`;
}
