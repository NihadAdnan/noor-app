import { useCallback, useLayoutEffect, useState } from 'react';
import type { DuaView } from '../components/DuasPanel';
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
  /** What is searched on this page, and the page of its list. Kept here so that they are still there on the way back. */
  search: string;
  hadithFilter: HadithFilter | null;
  listPage: number | null;
}

const ROOT: Place = {
  tab: 'today', overlay: null, surah: null, hifz: null, hadithView: null, dhikrTab: 'duas', duaView: null, trackerView: null, moreView: null, search: '', hadithFilter: null, listPage: null
};

interface State {
  place: Place;
  /** The way back: every page that was left by opening another one, and how far it was scrolled */
  trail: Array<{ place: Place; y: number }>;
  /** Where to scroll after the last move */
  y: number;
  moves: number;
}

/** Where the user is, and the way back. The back buttons in the pages and the one of the phone do the same. */
export function usePlace(first: TabId) {
  const [state, setState] = useState<State>({ place: { ...ROOT, tab: first }, trail: [], y: 0, moves: 0 });

  /** Open a page; back returns to this one */
  const open = useCallback((change: Partial<Place>) => {
    const y = window.scrollY;
    setState(s => ({
      place: { ...s.place, overlay: null, search: '', hadithFilter: null, listPage: null, ...change },
      trail: [...s.trail, { place: s.place, y }].slice(-30),
      y: 0,
      moves: s.moves + 1
    }));
  }, []);

  /** Show another page in place of this one, like the next chapter */
  const replace = useCallback((change: Partial<Place>) => {
    setState(s => ({ ...s, place: { ...s.place, search: '', hadithFilter: null, listPage: null, ...change }, y: 0, moves: s.moves + 1 }));
  }, []);

  /** Remember something about this page without moving */
  const keep = useCallback((change: Pick<Partial<Place>, 'search' | 'hadithFilter' | 'listPage' | 'dhikrTab'>) => {
    setState(s => ({ ...s, place: { ...s.place, ...change } }));
  }, []);

  /** A tap in the menu: the first page of that tab, with a new trail */
  const openTab = useCallback((tab: TabId, change?: Pick<Partial<Place>, 'dhikrTab'>) => {
    setState(s => ({ place: { ...ROOT, tab, ...change }, trail: [], y: 0, moves: s.moves + 1 }));
  }, []);

  const back = useCallback(() => {
    setState(s => {
      const last = s.trail.at(-1);
      return { place: last?.place ?? ROOT, trail: s.trail.slice(0, -1), y: last?.y ?? 0, moves: s.moves + 1 };
    });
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
