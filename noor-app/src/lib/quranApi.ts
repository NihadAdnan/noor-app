import { OFFLINE_SURAH_DETAILS, OFFLINE_SURAH_INDEX } from '../data/islamicData';
import SURAH_INDEX from '../data/surahIndex.json';
import type { SurahDetail, SurahSummary } from '../types';

/*
 * The whole Quran ships inside the app: public/quran/<n>.json holds one surah as
 *   { a: Arabic (Tanzil Uthmani) [], e: Sahih International [], b: Muhiuddin Khan (Bangla) [] }
 * so opening a surah is a local file read: instant, and it works offline.
 * The online API is only a fallback in case a bundled file cannot be read.
 */

const LIST: SurahSummary[] = SURAH_INDEX as SurahSummary[];

export async function fetchSurahIndex(): Promise<{ list: SurahSummary[]; offline: boolean }> {
  return { list: LIST.length === 114 ? LIST : OFFLINE_SURAH_INDEX, offline: false };
}

export function surahMeta(n: number): SurahSummary | undefined {
  return LIST[n - 1];
}

const memory = new Map<number, SurahDetail>();

interface BundledSurah {
  a: string[];
  e: string[];
  b: string[];
}

async function readBundled(n: number): Promise<SurahDetail> {
  const res = await fetch(`./quran/${n}.json`);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = (await res.json()) as BundledSurah;
  if (!Array.isArray(data.a) || data.a.length === 0) throw new Error('Bad surah file');
  const meta = surahMeta(n) ?? OFFLINE_SURAH_INDEX[0];
  return {
    meta,
    ayahs: data.a.map((arabic, i) => ({
      numberInSurah: i + 1,
      arabic,
      english: data.e[i] ?? '',
      bangla: data.b[i] ?? ''
    })),
    isOfflineFallback: false
  };
}

async function readOnline(n: number): Promise<SurahDetail> {
  const res = await fetch(`https://api.alquran.cloud/v1/surah/${n}/editions/quran-uthmani,en.sahih,bn.bengali`);
  if (!res.ok) throw new Error('Failed to load surah');
  const json = await res.json();
  const [arData, enData, bnData] = json.data;
  return {
    meta: surahMeta(n) ?? {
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
}

export async function fetchSurahDetail(surahNumber: number, fallbackMeta?: SurahSummary): Promise<SurahDetail> {
  const hit = memory.get(surahNumber);
  if (hit) return hit;
  try {
    const detail = await readBundled(surahNumber).catch(() => readOnline(surahNumber));
    memory.set(surahNumber, detail);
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
          english: 'This surah could not be opened. Please try again.',
          bangla: 'সূরাটি খোলা যায়নি। আবার চেষ্টা করুন।'
        }
      ]
    };
  }
}

/** Older versions kept downloaded surahs in localStorage; the text is bundled now, so free that space. */
export function clearOldQuranCache() {
  try {
    const drop: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k && (k.startsWith('noor_surah_detail_') || k === 'noor_surah_index_v1' || k === 'noor_surah_cache_order_v1')) {
        drop.push(k);
      }
    }
    drop.forEach(k => localStorage.removeItem(k));
  } catch {
    // ignore
  }
}

// ---------------------------------------------------------------------------
// Reciters (whole-surah MP3s)
// ---------------------------------------------------------------------------

export interface Reciter {
  id: string;
  name: string;
  style: string;
  url: (surah: number) => string;
}

const islamicNetwork = (edition: string) => (n: number) =>
  `https://cdn.islamic.network/quran/audio-surah/128/${edition}/${n}.mp3`;
const quranicAudio = (folder: string) => (n: number) =>
  `https://download.quranicaudio.com/quran/${folder}/${String(n).padStart(3, '0')}.mp3`;

export const RECITERS: Reciter[] = [
  { id: 'alafasy', name: 'Mishary Rashid Alafasy', style: 'Kuwait', url: islamicNetwork('ar.alafasy') },
  { id: 'abdulbasit', name: 'Abdul Basit Abdus Samad', style: 'Egypt · murattal', url: islamicNetwork('ar.abdulbasitmurattal') },
  { id: 'sudais', name: 'Abdur-Rahman As-Sudais', style: 'Imam, Masjid al-Haram', url: quranicAudio('abdurrahmaan_as-sudays') },
  { id: 'maher', name: 'Maher Al-Muaiqly', style: 'Imam, Masjid al-Haram', url: quranicAudio('maher_almu3aiqly/year1440') },
  { id: 'husary', name: 'Mahmoud Khalil Al-Husary', style: 'Egypt · murattal', url: quranicAudio('mahmood_khaleel_al-husaree') },
  { id: 'minshawi', name: 'Muhammad Siddiq Al-Minshawi', style: 'Egypt · murattal', url: quranicAudio('muhammad_siddeeq_al-minshaawee') },
  { id: 'ghamdi', name: "Sa'd Al-Ghamdi", style: 'Saudi Arabia', url: quranicAudio('sa3d_al-ghaamidi/complete') },
  { id: 'dosari', name: 'Yasser Al-Dosari', style: 'Saudi Arabia', url: quranicAudio('yasser_ad-dussary') },
  { id: 'ajamy', name: 'Ahmed Al-Ajmy', style: 'Saudi Arabia', url: quranicAudio('ahmed_ibn_3ali_al-3ajamy') },
  { id: 'qatami', name: 'Nasser Al-Qatami', style: 'Saudi Arabia', url: quranicAudio('nasser_bin_ali_alqatami') }
];

export function getReciter(id: string | undefined): Reciter {
  return RECITERS.find(r => r.id === id) ?? RECITERS[0];
}

export function getSurahAudioUrl(surahNumber: number, reciterId?: string): string {
  return getReciter(reciterId).url(surahNumber);
}
