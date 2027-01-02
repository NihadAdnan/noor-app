import { useEffect, useRef, useState } from 'react';
import type { GpsPosition, MosqueItem } from '../types';
import { metresBetween } from './gps';
import { addWalkingTimes, fetchNearbyMosques, type NearbyMosques } from './mosqueApi';

const HOW_MANY = 10;
/** So near to the place before, its list may stay until the new one is there, which takes a moment */
const SAME_PLACE = 300;

type Found = { place: GpsPosition } & ({ state: 'failed' } | ({ state: 'ready' } & NearbyMosques));

/** The nearest mosques around a place, again whenever it changes */
export function useMosques(place: GpsPosition | null) {
  const [found, setFound] = useState<Found | null>(null);
  const [round, setRound] = useState(0);
  const asked = useRef(0);

  useEffect(() => {
    if (!place) return;
    let active = true;
    const show = async (result: NearbyMosques) => {
      if (!active) return;
      setFound({ place, state: 'ready', ...result });
      // The order never changes afterwards, only the minutes become exact
      const ids = result.mosques.map(m => m.id).join();
      const mosques = await addWalkingTimes(place, result.mosques);
      if (active) setFound(now => (now?.state === 'ready' && now.place === place && now.mosques.map(m => m.id).join() === ids ? { ...now, mosques } : now));
    };
    const isForced = round > asked.current;
    asked.current = round;
    fetchNearbyMosques(place, HOW_MANY, isForced, quick => void show(quick)).then(
      result => void show(result),
      () => active && setFound({ place, state: 'failed' })
    );
    return () => {
      active = false;
    };
  }, [place, round]);

  // Never the list of another place: its distances are wrong here
  const now = place && found && (found.place === place || metresBetween(found.place, place) < SAME_PLACE) ? found : null;
  const none: MosqueItem[] = [];
  return {
    mosques: now?.state === 'ready' ? now.mosques : none,
    from: now?.state === 'ready' ? now.from : null,
    state: now?.state ?? ('loading' as const),
    /** From the map again, not from the saved list */
    reload: () => setRound(r => r + 1)
  };
}
