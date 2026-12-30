import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { getLang } from './i18n';
import { isSavedOffline, savedFile } from './library';
import { firstAyah, getAyahAudioUrl, getReciter, surahMeta } from './quranApi';

/*
 * The recitation outside of the page: its buttons on the lock screen, and the surahs that are kept on the phone.
 * In the Android app a small service keeps it going while the screen is locked (RecitationService.java); browsers have
 * their own way for that, the media session.
 */

export type PlaybackCommand = 'play' | 'pause' | 'next' | 'previous' | 'stop';

const NoorPlayback = registerPlugin<{
  show(options: { title: string; reciter: string; playing: boolean; lang: string }): Promise<void>;
  hide(): Promise<void>;
  addListener(event: 'command', tell: (data: { command: PlaybackCommand }) => void): Promise<PluginListenerHandle>;
}>('NoorPlayback');

const isAndroid = () => Capacitor.getPlatform() === 'android';

/** Shows on the lock screen what is recited; null = nothing any more */
export function showPlayback(now: { title: string; reciter: string; playing: boolean } | null) {
  if (isAndroid()) {
    void (now ? NoorPlayback.show({ ...now, lang: getLang() }) : NoorPlayback.hide()).catch(() => undefined);
    return;
  }
  if (!('mediaSession' in navigator)) return;
  navigator.mediaSession.metadata = now && new MediaMetadata({
    title: now.title,
    artist: now.reciter,
    album: 'Noor',
    artwork: [{ src: new URL('./icon-512.png', document.baseURI).href, sizes: '512x512', type: 'image/png' }]
  });
  navigator.mediaSession.playbackState = now ? (now.playing ? 'playing' : 'paused') : 'none';
}

/** Tells which button was tapped there. Returns how to stop listening. */
export function onPlaybackCommand(tell: (command: PlaybackCommand) => void): () => void {
  if (isAndroid()) {
    const listener = NoorPlayback.addListener('command', ({ command }) => tell(command));
    return () => void listener.then(l => l.remove());
  }
  if (!('mediaSession' in navigator)) return () => undefined;
  const buttons = [['play', 'play'], ['pause', 'pause'], ['nexttrack', 'next'], ['previoustrack', 'previous'], ['stop', 'stop']] as const;
  const set = (action: MediaSessionAction, handler: (() => void) | null) => {
    try { navigator.mediaSession.setActionHandler(action, handler); } catch { /* a browser without this button */ }
  };
  for (const [action, command] of buttons) set(action, () => tell(command));
  return () => buttons.forEach(([action]) => set(action, null));
}

/* ----------------------------------------------- kept on the phone */

export const surahAudioName = (surah: number, reciter: string) => `audio/${getReciter(reciter).id}/${surah}`;

export function surahAudioFiles(surah: number, reciter: string): string[] {
  const from = firstAyah(surah);
  return Array.from({ length: (surahMeta(surah)?.numberOfAyahs ?? 0) - from + 1 }, (_, i) => getAyahAudioUrl(surah, from + i, reciter));
}

/** About how large the recitation of a surah is, in MB. Worked out from its letters, see RECITERS. */
export function surahAudioMb(ayahs: Array<{ arabic: string }>, reciter: string): number {
  const [perLetter, perAyah] = getReciter(reciter).bytes;
  const letters = ayahs.reduce((n, a) => n + a.arabic.replace(/[^\u0621-\u064A\u0671]/g, '').length, 0);
  return Math.max(0.1, (letters * perLetter + ayahs.length * perAyah) / 1_000_000);
}

let shown = '';
/** Where to play an ayah from. A saved one gets an address of its own, and the one before is given up. */
export function ayahSource(surah: number, ayah: number, reciter: string): string | Promise<string> {
  const url = getAyahAudioUrl(surah, ayah, reciter);
  // Without a wait in between: an iPhone only plays right after the tap
  if (!isSavedOffline(surahAudioName(surah, reciter))) return url;
  return savedFile(url).then(file => {
    if (!file) return url;
    if (shown) URL.revokeObjectURL(shown);
    return (shown = URL.createObjectURL(file));
  });
}
