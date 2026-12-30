import SURAH_INDEX from '../data/surahIndex.json';
import type { SurahDetail, SurahSummary } from '../types';

/*
 * The whole Quran ships inside the app: public/quran/<n>.json holds one surah as
 *   { a: Arabic (Tanzil Uthmani) [], e: Sahih International [], b: Muhiuddin Khan (Bangla) [] }
 * so opening a surah is a local file read: instant, and it works offline.
 * There is no other copy to fall back on: another text could be spelled or numbered differently.
 */

export const SURAHS: SurahSummary[] = SURAH_INDEX as SurahSummary[];

export function surahMeta(n: number): SurahSummary | undefined {
  return SURAHS[n - 1];
}

/** A pause mark stands after a space, so a line could end before it. This keeps it with its word. */
const keepMarks = (arabic: string) => arabic.replace(/ (?=[\u06D6-\u06DC\u06E9])/g, '\u00A0');

/** As Tanzil writes it, the same as ayah 1:1 */
export const BASMALA = 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ';

const memory = new Map<number, SurahDetail>();

interface BundledSurah {
  a: string[];
  e: string[];
  b: string[];
}

/** A surah with its translations. Without ayahs when the file cannot be read: the page then offers to try again. */
export async function fetchSurahDetail(n: number): Promise<SurahDetail> {
  const hit = memory.get(n);
  if (hit) return hit;
  const meta = SURAHS[n - 1];
  try {
    const res = await fetch(`./quran/${n}.json`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = (await res.json()) as BundledSurah;
    // A shortened file must never pass for a whole surah
    if ([data.a, data.e, data.b].some(list => list.length !== meta.numberOfAyahs)) throw new Error('Bad surah file');
    const detail: SurahDetail = {
      meta,
      ayahs: data.a.map((arabic, i) => ({ numberInSurah: i + 1, arabic: keepMarks(arabic), english: data.e[i], bangla: data.b[i] }))
    };
    memory.set(n, detail);
    return detail;
  } catch {
    return { meta, ayahs: [] };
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
  /** About how many bytes a letter and an ayah take, measured on 56 ayahs of each reciter */
  bytes: [number, number];
}

export const RECITERS: Reciter[] = [
  { id: 'alafasy', name: 'Mishary Rashid Alafasy', style: 'Kuwait', folder: 'Alafasy_128kbps', bytes: [4849, 17431] },
  { id: 'abdulbasit', name: 'Abdul Basit Abdus Samad', style: 'Egypt · murattal', folder: 'Abdul_Basit_Murattal_64kbps', bytes: [2607, 5522] },
  { id: 'sudais', name: 'Abdur-Rahman As-Sudais', style: 'Imam, Masjid al-Haram', folder: 'Abdurrahmaan_As-Sudais_64kbps', bytes: [1789, 4756] },
  { id: 'maher', name: 'Maher Al-Muaiqly', style: 'Imam, Masjid al-Haram', folder: 'MaherAlMuaiqly128kbps', bytes: [3574, 419] },
  { id: 'husary', name: 'Mahmoud Khalil Al-Husary', style: 'Egypt · murattal', folder: 'Husary_128kbps', bytes: [7140, 19756] },
  { id: 'minshawi', name: 'Muhammad Siddiq Al-Minshawi', style: 'Egypt · murattal', folder: 'Minshawy_Murattal_128kbps', bytes: [5519, -3938] },
  { id: 'ghamdi', name: "Sa'd Al-Ghamdi", style: 'Saudi Arabia', folder: 'Ghamadi_40kbps', bytes: [1298, 1968] },
  { id: 'dosari', name: 'Yasser Al-Dosari', style: 'Saudi Arabia', folder: 'Yasser_Ad-Dussary_128kbps', bytes: [4469, 2274] },
  { id: 'ajamy', name: 'Ahmed Al-Ajmy', style: 'Saudi Arabia', folder: 'ahmed_ibn_ali_al_ajamy_128kbps', bytes: [4097, 7907] },
  { id: 'qatami', name: 'Nasser Al-Qatami', style: 'Saudi Arabia', folder: 'Nasser_Alqatami_128kbps', bytes: [3487, 10554] }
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
