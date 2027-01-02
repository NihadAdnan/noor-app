import { Capacitor } from '@capacitor/core';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { DuaView } from '../components/DuasPanel';
import type { LibraryTab, TopicView } from '../components/HadithScreen';
import type { MoreView } from '../components/MoreScreen';
import type { TrackerView } from '../components/TrackerScreen';
import type { TabId } from '../types';
import type { HadithFilter, HadithView } from './hadithApi';
import type { HifzView } from './hifz';

export interface OpenSurah {
  number: number;
  ayah?: number;
  /** Only a look at one verse: the reader's own place in the Quran stays where it was */
  peek?: boolean;
}

/** Everything that decides which page is on the screen */
export interface Place {
  tab: TabId;
  /** The shop and the mosque list open on top of any tab */
  overlay: 'shop' | 'mosques' | null;
  surah: OpenSurah | null;
  /** The Memorize pages, inside the Quran tab */
  hifz: HifzView | null;
  hadithView: HadithView | null;
  dhikrTab: 'tasbih' | 'duas';
  duaView: DuaView | null;
  trackerView: TrackerView | null;
  moreView: MoreView | null;
  /** What is searched on this page. Kept here so that they are still there on the way back. */
  search: string;
  hadithFilter: HadithFilter | null;
  hadithTab: LibraryTab;
  hadithTopic: TopicView | null;
}

const ROOT: Place = {
  tab: 'today', overlay: null, surah: null, hifz: null, hadithView: null, dhikrTab: 'duas', duaView: null, trackerView: null, moreView: null, search: '', hadithFilter: null, hadithTab: 'topics', hadithTopic: null
};

interface State {
  place: Place;
  /** The way back: every page that was left by opening another one, and how far it was scrolled */
  trail: Array<{ place: Place; y: number }>;
  /** Where to scroll after the last move */
  y: number;
  moves: number;
}

/*
 * In a browser every page also has an entry in the browser's own history. So its Back button, or the swipe on an iPhone,
 * goes one page back inside Noor instead of leaving it, and a reload stays on the page. The Android app has the
 * phone's back button instead (App.tsx).
 */
const inBrowser = !Capacitor.isNativePlatform();
const TABS: TabId[] = ['today', 'tracker', 'quran', 'hadith', 'qibla', 'dhikr', 'more'];
type Kept = Pick<State, 'place' | 'trail' | 'y'>;

function readHistory(state: unknown): Kept | null {
  const kept = (state as { noor?: Kept } | null)?.noor;
  return kept && TABS.includes(kept.place?.tab) && Array.isArray(kept.trail) ? { place: { ...ROOT, ...kept.place }, trail: kept.trail, y: Number(kept.y) || 0 } : null;
}
function writeHistory(how: 'pushState' | 'replaceState', { place, trail, y }: Kept) {
  try {
    window.history[how]({ noor: { place, trail, y } }, '');
  } catch {
    // Safari allows only so many changes at a time. The pages work without them.
  }
}

/*
 * Android may close Noor while it is in the background. Opened again a short time later, it is on the page that was left;
 * after a longer time it begins on Today.
 */
const HERE_KEY = 'noor_here_v1';
const HERE_MS = 30 * 60_000;
function readHere(): Kept | null {
  try {
    const { at, ...kept } = JSON.parse(localStorage.getItem(HERE_KEY) ?? '{}') as Partial<Kept> & { at?: number };
    return at && Date.now() - at < HERE_MS ? readHistory({ noor: kept }) : null;
  } catch {
    return null;
  }
}
function writeHere({ place, trail, y }: Kept) {
  try {
    localStorage.setItem(HERE_KEY, JSON.stringify({ at: Date.now(), place, trail, y }));
  } catch {
    // It then opens on Today
  }
}

/** Where the user is, and the way back. The back buttons in the pages and the one of the phone do the same. */
export function usePlace(first: TabId) {
  const [state, setState] = useState<State>(() => {
    const kept = first !== 'today' ? null : inBrowser ? readHistory(window.history.state) : readHere();
    return kept ? { ...kept, moves: kept.y > 0 ? 1 : 0 } : { place: { ...ROOT, tab: first }, trail: [], y: 0, moves: 0 };
  });
  const latest = useRef(state);
  useLayoutEffect(() => {
    latest.current = state;
  }, [state]);

  /** Shows a page and gives it an entry of its own in the browser's history */
  const go = useCallback((next: (s: State, y: number) => Omit<State, 'y' | 'moves'>, isNewEntry = true) => {
    const s = latest.current;
    const y = window.scrollY;
    const to: State = { ...next(s, y), y: 0, moves: s.moves + 1 };
    if (inBrowser && isNewEntry) {
      writeHistory('replaceState', { ...s, y });
      writeHistory('pushState', to);
    }
    latest.current = to;
    setState(to);
  }, []);

  /** Open a page; back returns to this one */
  const open = useCallback((change: Partial<Place>) => {
    go((s, y) => ({
      place: { ...s.place, overlay: null, search: '', hadithFilter: null, ...change },
      trail: [...s.trail, { place: s.place, y }].slice(-30)
    }));
  }, [go]);

  /** Show another page in place of this one, like the next chapter */
  const replace = useCallback((change: Partial<Place>) => {
    setState(s => ({ ...s, place: { ...s.place, search: '', hadithFilter: null, ...change }, y: 0, moves: s.moves + 1 }));
  }, []);

  /** Remember something about this page without moving */
  const keep = useCallback((change: Pick<Partial<Place>, 'search' | 'hadithFilter' | 'hadithTab' | 'dhikrTab'>) => {
    setState(s => ({ ...s, place: { ...s.place, ...change } }));
  }, []);

  /** A tap in the menu: the first page of that tab, with a new trail */
  const openTab = useCallback((tab: TabId, change?: Pick<Partial<Place>, 'dhikrTab'>) => {
    // Already there: only up to its top
    const { place, trail } = latest.current;
    go(() => ({ place: { ...ROOT, tab, ...change }, trail: [] }), trail.length > 0 || place.tab !== tab);
  }, [go]);

  const back = useCallback(() => {
    if (inBrowser && latest.current.trail.length > 0 && readHistory(window.history.state)) {
      window.history.back();
      return;
    }
    setState(s => {
      const last = s.trail.at(-1);
      return { place: last?.place ?? ROOT, trail: s.trail.slice(0, -1), y: last?.y ?? 0, moves: s.moves + 1 };
    });
  }, []);

  // What changed on the page itself (a search, the next chapter) belongs to the entry it already has
  useEffect(() => {
    if (!inBrowser) return;
    const timer = window.setTimeout(() => writeHistory('replaceState', { ...latest.current, y: window.scrollY }), 400);
    return () => window.clearTimeout(timer);
  }, [state]);

  useEffect(() => {
    if (!inBrowser) return;
    window.history.scrollRestoration = 'manual';
    let returning = false;
    const onPop = (e: PopStateEvent) => {
      if (returning) {
        returning = false;
        return;
      }
      // An open popup closes first
      const dialog = [...document.querySelectorAll('dialog[open]')].at(-1);
      if (dialog) {
        dialog.dispatchEvent(new Event('cancel', { cancelable: true }));
        returning = true;
        window.history.forward();
        return;
      }
      const kept = readHistory(e.state);
      if (kept) setState(s => ({ ...kept, moves: s.moves + 1 }));
    };
    // For a reload. When the page is leaving it is too late to write this down
    let timer = 0;
    const onScroll = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => writeHistory('replaceState', { ...latest.current, y: window.scrollY }), 300);
    };
    window.addEventListener('popstate', onPop);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('scroll', onScroll);
      window.clearTimeout(timer);
    };
  }, []);

  useEffect(() => {
    if (inBrowser) return;
    const onHidden = () => {
      if (document.visibilityState === 'hidden') writeHere({ ...latest.current, y: window.scrollY });
    };
    document.addEventListener('visibilitychange', onHidden);
    return () => document.removeEventListener('visibilitychange', onHidden);
  }, []);

  const { y, moves } = state;
  useLayoutEffect(() => {
    if (moves === 0) return;
    let frame = 0;
    let tries = 0;
    // A list that is still loading may be too short for a moment
    const scroll = () => {
      window.scrollTo(0, y);
      if (Math.abs(window.scrollY - y) > 2 && tries++ < 45) frame = requestAnimationFrame(scroll);
    };
    scroll();
    return () => cancelAnimationFrame(frame);
  }, [y, moves]);

  return { place: state.place, atHome: state.trail.length === 0 && state.place.tab === 'today',
    /** The tab this way began in */
    from: state.trail[0]?.place.tab ?? null,
    open, replace, keep, openTab, back };
}
