import { useSyncExternalStore } from 'react';

/*
 * The library: hadiths and tafsir, as small read-only files on a file server (see scripts/build-*.mjs).
 * Every file that was opened stays on the phone, so the second time it opens at once and without internet.
 * The files of a version never change; new texts get a new version (v2).
 */

const VERSION = 'v1';
const BASE = (import.meta.env.VITE_LIBRARY_URL || './library').replace(/\/$/, '');
const STORE = `noor-library-${VERSION}`;
const SAVED_KEY = `noor_library_${VERSION}`;

/** Recitations are kept in the same way; they are named by their full address */
const AUDIO_STORE = 'noor-audio-v1';
const isAudio = (path: string) => path.startsWith('https:');
const urlOf = (path: string) => (isAudio(path) ? path : `${BASE}/${VERSION}/${path}.json`);

/** Browsers only offer this store on secure pages; without it everything still works online */
const store = async (audio = false) => ('caches' in window ? caches.open(audio ? AUDIO_STORE : STORE).catch(() => null) : null);

/** A recitation that was saved on the phone */
export const savedFile = async (url: string): Promise<Blob | undefined> => (await (await store(true))?.match(url))?.blob();

const memory = new Map<string, Promise<unknown>>();
const MEMORY_LIMIT = 80;

async function download(path: string): Promise<Response> {
  const url = urlOf(path);
  for (let attempt = 0; ; attempt++) {
    try {
      const res = await fetch(url, { signal: AbortSignal.timeout(isAudio(path) ? 120_000 : 20_000) });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res;
    } catch (e) {
      if (attempt > 0 || !navigator.onLine) throw e;
    }
  }
}

async function readFile(path: string): Promise<unknown> {
  const saved = await store();
  const hit = await saved?.match(urlOf(path));
  if (hit) return hit.json();
  const res = await download(path);
  const copy = res.clone();
  const data: unknown = await res.json();
  // A full phone must not stop the reading
  void saved?.put(urlOf(path), copy).catch(() => {});
  return data;
}

/** One file of the library: from memory, from the phone, or from the internet */
export function libraryFile<T>(path: string): Promise<T> {
  const known = memory.get(path);
  if (known) return known as Promise<T>;
  const file = readFile(path);
  memory.set(path, file);
  file.catch(() => memory.delete(path));
  for (const old of memory.keys()) {
    if (memory.size <= MEMORY_LIMIT) break;
    memory.delete(old);
  }
  return file as Promise<T>;
}

/** The connection is made before the first file is asked for, which saves about a third of a second */
export function warmUp() {
  if (!/^https:/.test(BASE) || document.querySelector('link[data-library]')) return;
  const link = Object.assign(document.createElement('link'), { rel: 'preconnect', href: new URL(BASE).origin, crossOrigin: 'anonymous' });
  link.dataset.library = '';
  document.head.append(link);
}

/* ----------------------------------------------- offline downloads */

export type SaveState = { state: 'none' | 'saved' | 'failed' } | { state: 'saving'; done: number; total: number };

function readSaved(): string[] {
  try {
    const list: unknown = JSON.parse(localStorage.getItem(SAVED_KEY) ?? '[]');
    return Array.isArray(list) ? list.filter(x => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

const NONE: SaveState = { state: 'none' };
const states = new Map<string, SaveState>(readSaved().map(name => [name, { state: 'saved' }]));
const listeners = new Set<() => void>();

function setState(name: string, state: SaveState) {
  states.set(name, state);
  if (state.state !== 'saving') {
    try {
      localStorage.setItem(SAVED_KEY, JSON.stringify([...states].filter(([, s]) => s.state === 'saved').map(([n]) => n)));
    } catch {
      // Only the mark is lost, not the files
    }
  }
  listeners.forEach(tell => tell());
}

/** Is this book (or the tafsir of this surah) on the phone as a whole? */
export const isSavedOffline = (name: string) => states.get(name)?.state === 'saved';

export function useSaveState(name: string): SaveState {
  return useSyncExternalStore(
    tell => {
      listeners.add(tell);
      return () => listeners.delete(tell);
    },
    () => states.get(name) ?? NONE
  );
}

/** Keeps files on the phone. It goes on when the page is left. */
export async function saveOffline(name: string, paths: string[]): Promise<void> {
  if (states.get(name)?.state === 'saving') return;
  let done = 0;
  setState(name, { state: 'saving', done, total: paths.length });
  try {
    const saved = await store(isAudio(paths[0]));
    if (!saved) throw new Error('No store');
    // Ask the phone not to clear it by itself
    void navigator.storage?.persist?.().catch(() => false);
    const waiting = [...paths];
    const work = async () => {
      for (let path = waiting.shift(); path; path = waiting.shift()) {
        try {
          if (!(await saved.match(urlOf(path)))) await saved.put(urlOf(path), await download(path));
        } catch (e) {
          waiting.length = 0;
          throw e;
        }
        setState(name, { state: 'saving', done: ++done, total: paths.length });
      }
    };
    await Promise.all(Array.from({ length: 5 }, work));
    setState(name, { state: 'saved' });
  } catch {
    setState(name, { state: 'failed' });
  }
}

export async function removeOffline(name: string, paths: string[]): Promise<void> {
  setState(name, { state: 'none' });
  const saved = await store(isAudio(paths[0]));
  await Promise.all(paths
    // The basmala before a surah is the same file for all of them
    .filter(path => !(isAudio(path) && path.endsWith('/001001.mp3')))
    .map(path => saved?.delete(urlOf(path))));
}
