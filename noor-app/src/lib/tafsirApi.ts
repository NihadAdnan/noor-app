import STARTS from '../data/tafsirParts.json';
import { isSavedOffline, libraryFile } from './library';
import type { TKey } from './i18n';
import type { TranslationLang } from '../types';

/*
 * Tafsir comes from the library, made by scripts/build-tafsir.mjs: tafsir/<id>/<surah>/<first ayah of a part>.
 * Short texts travel six ayahs at a time; Ibn Kathir explains passages, and each passage is a part.
 */

const PART = 6;

export interface Tafsir {
  id: string;
  lang: 'bn' | 'en';
  kind: 'short' | 'full';
  /** On the button */
  label: TKey;
  name: TKey;
  by: TKey;
  /** What the reader should know about this copy */
  note?: TKey;
}

export const TAFSIRS: Tafsir[] = [
  { id: 'mukhtasar-bn', lang: 'bn', kind: 'short', label: 'Short', name: 'Al-Mukhtasar', by: 'Tafsir Center for Quranic Studies' },
  { id: 'zakaria-bn', lang: 'bn', kind: 'full', label: 'Abu Bakr Zakaria', name: 'Tafsir Abu Bakr Zakaria', by: 'King Fahd Quran Printing Complex' },
  { id: 'ibn-kathir-bn', lang: 'bn', kind: 'full', label: 'Ibn Kathir', name: 'Tafsir Ibn Kathir', by: 'Tawheed Publication', note: 'Where you see “(আরবি)” or “(আরবী)”, our source left out the Arabic text.' },
  { id: 'mukhtasar-en', lang: 'en', kind: 'short', label: 'Short', name: 'Al-Mukhtasar', by: 'Tafsir Center for Quranic Studies' },
  { id: 'ibn-kathir-en', lang: 'en', kind: 'full', label: 'Ibn Kathir', name: 'Tafsir Ibn Kathir (abridged)', by: 'Hafiz Ibn Kathir' }
];

export const tafsirsIn = (lang: TranslationLang) => TAFSIRS.filter(x => lang === 'both' || x.lang === lang);

/** [from ayah, to ayah, text] */
export type TafsirText = [number, number, string];

function partOf(id: string, surah: number, ayah: number): number {
  const starts = (STARTS as Record<string, number[][]>)[id]?.[surah - 1];
  return starts ? (starts.findLast(first => first <= ayah) ?? starts[0]) : ayah - ((ayah - 1) % PART);
}

/** The name of a download, and its one file */
export const tafsirFile = (id: string, surah: number) => `tafsir/${id}/${surah}/all`;

/** null = this tafsir has no text for the ayah */
export async function loadTafsir(id: string, surah: number, ayah: number): Promise<TafsirText | null> {
  const whole = tafsirFile(id, surah);
  const list = await libraryFile<TafsirText[]>(isSavedOffline(whole) ? whole : `tafsir/${id}/${surah}/${partOf(id, surah, ayah)}`);
  return list.find(([from, to]) => ayah >= from && ayah <= to) ?? null;
}

/** Some copies come as one endless paragraph. For easy reading it is cut at the end of sentences; no word is changed. */
export function paragraphsOf(text: string): string[] {
  return text.split('\n').flatMap(paragraph => {
    if (paragraph.length < 800) return [paragraph];
    const out: string[] = [];
    for (const sentence of paragraph.split(/(?<=[।.!?]["”’')]*)\s+/)) {
      const last = out.at(-1);
      if (last && last.length < 380) out[out.length - 1] = `${last} ${sentence}`;
      else out.push(sentence);
    }
    return out;
  });
}
