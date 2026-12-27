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

/** A pause mark stands after a space, so a line could end before it. This keeps it with its word. */
const keepMarks = (arabic: string) => arabic.replace(/ (?=[\u06D6-\u06DC\u06E9])/g, '\u00A0');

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
      arabic: keepMarks(arabic),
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
      arabic: keepMarks(a.text),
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
      // Empty: the page says that it could not be opened, instead of showing a message as if it were a verse
      ayahs: []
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
// Reciters (one recording for every ayah, so the text can follow the voice)
// ---------------------------------------------------------------------------

export interface Reciter {
  id: string;
  name: string;
  style: string;
  /** Folder on everyayah.com */
  folder: string;
}

export const RECITERS: Reciter[] = [
  { id: 'alafasy', name: 'Mishary Rashid Alafasy', style: 'Kuwait', folder: 'Alafasy_128kbps' },
  { id: 'abdulbasit', name: 'Abdul Basit Abdus Samad', style: 'Egypt · murattal', folder: 'Abdul_Basit_Murattal_64kbps' },
  { id: 'sudais', name: 'Abdur-Rahman As-Sudais', style: 'Imam, Masjid al-Haram', folder: 'Abdurrahmaan_As-Sudais_64kbps' },
  { id: 'maher', name: 'Maher Al-Muaiqly', style: 'Imam, Masjid al-Haram', folder: 'MaherAlMuaiqly128kbps' },
  { id: 'husary', name: 'Mahmoud Khalil Al-Husary', style: 'Egypt · murattal', folder: 'Husary_128kbps' },
  { id: 'minshawi', name: 'Muhammad Siddiq Al-Minshawi', style: 'Egypt · murattal', folder: 'Minshawy_Murattal_128kbps' },
  { id: 'ghamdi', name: "Sa'd Al-Ghamdi", style: 'Saudi Arabia', folder: 'Ghamadi_40kbps' },
  { id: 'dosari', name: 'Yasser Al-Dosari', style: 'Saudi Arabia', folder: 'Yasser_Ad-Dussary_128kbps' },
  { id: 'ajamy', name: 'Ahmed Al-Ajmy', style: 'Saudi Arabia', folder: 'ahmed_ibn_ali_al_ajamy_128kbps' },
  { id: 'qatami', name: 'Nasser Al-Qatami', style: 'Saudi Arabia', folder: 'Nasser_Alqatami_128kbps' }
];

export function getReciter(id: string | undefined): Reciter {
  return RECITERS.find(r => r.id === id) ?? RECITERS[0];
}

/** Where a surah starts: 0 is the basmala, which Al-Fatiha counts as its first ayah and At-Tawbah does not have */
export const firstAyah = (surah: number) => (surah === 1 || surah === 9 ? 1 : 0);

export function getAyahAudioUrl(surah: number, ayah: number, reciterId?: string): string {
  const file = ayah === 0 ? '001001' : `${surah}`.padStart(3, '0') + `${ayah}`.padStart(3, '0');
  return `https://everyayah.com/data/${getReciter(reciterId).folder}/${file}.mp3`;
}
