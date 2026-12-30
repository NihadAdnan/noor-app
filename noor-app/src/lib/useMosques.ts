import { useEffect, useState } from 'react';
import type { GpsPosition, MosqueItem } from '../types';
import { addWalkingTimes, fetchNearbyMosques, type NearbyMosques } from './mosqueApi';

const HOW_MANY = 5;

type Found = { place: GpsPosition } & ({ state: 'failed' } | ({ state: 'ready' } & NearbyMosques));

/** The nearest mosques around a place, again whenever it changes */
export function useMosques(place: GpsPosition | null) {
  const [found, setFound] = useState<Found | null>(null);
  const [round, setRound] = useState(0);

  useEffect(() => {
    if (!place) return;
    let active = true;
    const load = async () => {
      try {
        const result = await fetchNearbyMosques(place, HOW_MANY, round > 0);
        if (!active) return;
        setFound({ place, state: 'ready', ...result });
        // The order never changes afterwards, only the minutes become exact
        const mosques = await addWalkingTimes(place, result.mosques);
        if (active) setFound({ place, state: 'ready', ...result, mosques });
      } catch {
        if (active) setFound({ place, state: 'failed' });
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [place, round]);

  // Never the list of the place before: its distances are wrong here
  const now = place && found?.place === place ? found : null;
  const none: MosqueItem[] = [];
  return {
    mosques: now?.state === 'ready' ? now.mosques : none,
    from: now?.state === 'ready' ? now.from : null,
    state: now?.state ?? ('loading' as const),
    /** From the map again, not from the saved list */
    reload: () => {
      setFound(null);
      setRound(r => r + 1);
    }
  };
}
