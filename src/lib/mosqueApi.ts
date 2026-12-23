import type { MosqueItem } from '../types';

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function formatWalkingLabel(mosque: MosqueItem): string {
  const mins = mosque.walkingMinutes ?? Math.max(1, Math.round((mosque.distanceKm * 1.28) / 4.8 * 60));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m walk`;
  }
  return `${mins} min walk`;
}

interface OverpassElement {
  id: number;
  type: 'node' | 'way' | 'relation';
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const CACHE_PREFIX = 'noor_mosques_v2_';

/**
 * Fetches real street/footpath walking distance & duration from the free OSRM public router.
 * Falls back cleanly to a road-adjusted walking estimate (1.28x straight-line at ~4.8 km/h).
 */
async function enrichWithWalkingDistance(
  originLat: number,
  originLng: number,
  mosque: MosqueItem
): Promise<MosqueItem> {
  const estimatedKm = mosque.distanceKm * 1.28;
  const estimatedMinutes = Math.max(1, Math.round((estimatedKm / 4.8) * 60));

  try {
    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 5000);
    const url = `https://router.project-osrm.org/route/v1/foot/${originLng},${originLat};${mosque.lng},${mosque.lat}?overview=false`;
    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timeoutId);

    if (res.ok) {
      const data = await res.json();
      const route = data?.routes?.[0];
      if (route && typeof route.distance === 'number' && typeof route.duration === 'number') {
        const walkKm = route.distance / 1000;
        // OSRM foot profile can be fast; clamp to realistic human walking speed (~4.8 km/h) if duration is missing/tiny
        const rawMin = Math.round(route.duration / 60);
        const realisticMin = Math.max(1, Math.round((walkKm / 4.8) * 60));
        return {
          ...mosque,
          walkingDistanceKm: walkKm,
          walkingMinutes: rawMin > 0 ? Math.max(rawMin, Math.round(realisticMin * 0.8)) : realisticMin,
          isEstimatedWalk: false
        };
      }
    }
  } catch {
    // Graceful fallback to road-adjusted estimate
  }

  return {
    ...mosque,
    walkingDistanceKm: estimatedKm,
    walkingMinutes: estimatedMinutes,
    isEstimatedWalk: true
  };
}

export async function fetchNearbyMosques(
  lat: number,
  lng: number,
  radiusMeters: number = 3000,
  limit: number = 5
): Promise<{ mosques: MosqueItem[]; fromCache: boolean }> {
  const cacheKey = `${CACHE_PREFIX}${lat.toFixed(2)}_${lng.toFixed(2)}_${radiusMeters}_${limit}`;

  const query = `[out:json][timeout:18];(node["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${lat},${lng});way["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${lat},${lng});relation["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusMeters},${lat},${lng}););out center tags 60;`;

  const endpoints = [
    'https://overpass-api.de/api/interpreter',
    'https://overpass.kumi.systems/api/interpreter'
  ];

  for (const url of endpoints) {
    try {
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 14000);
      const res = await fetch(`${url}?data=${encodeURIComponent(query)}`, {
        signal: controller.signal
      });
      window.clearTimeout(timeoutId);
      if (!res.ok) continue;

      const data = await res.json();
      const elements: OverpassElement[] = Array.isArray(data?.elements) ? data.elements : [];

      const seen = new Set<string>();
      const candidates: MosqueItem[] = [];

      for (const el of elements) {
        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        if (typeof elLat !== 'number' || typeof elLng !== 'number') continue;

        const tags = el.tags || {};
        const nameEn = tags['name:en'] || tags.name || tags['name:bn'] || 'Unnamed Mosque';
        const nameBn = tags['name:bn'] && tags['name:bn'] !== nameEn ? tags['name:bn'] : undefined;

        const dedupeKey = `${nameEn.toLowerCase()}_${elLat.toFixed(4)}_${elLng.toFixed(4)}`;
        if (seen.has(dedupeKey)) continue;
        seen.add(dedupeKey);

        const addrParts = [tags['addr:housenumber'], tags['addr:street'], tags['addr:suburb'] || tags['addr:city']].filter(Boolean);
        const distanceKm = haversineKm(lat, lng, elLat, elLng);
        const imageUrl = tags.image && /^https:\/\//.test(tags.image) ? tags.image : undefined;

        candidates.push({
          id: el.id,
          name: nameEn,
          nameBn,
          lat: elLat,
          lng: elLng,
          distanceKm,
          address: addrParts.length > 0 ? addrParts.join(', ') : undefined,
          imageUrl
        });
      }

      // Take top candidates by straight-line distance, then compute real walking distance via OSRM
      candidates.sort((a, b) => a.distanceKm - b.distanceKm);
      const shortlist = candidates.slice(0, Math.max(limit * 2, 8));

      const enriched = await Promise.all(
        shortlist.map(m => enrichWithWalkingDistance(lat, lng, m))
      );

      // Re-sort by actual walking distance so the truly closest walking mosque is #1
      enriched.sort((a, b) => (a.walkingDistanceKm ?? a.distanceKm) - (b.walkingDistanceKm ?? b.distanceKm));
      const top = enriched.slice(0, limit);

      try {
        localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), mosques: top }));
      } catch {
        // ignore quota errors
      }

      return { mosques: top, fromCache: false };
    } catch {
      // try next mirror endpoint
    }
  }

  // Offline / network error fallback from cache
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { mosques?: MosqueItem[] };
      if (Array.isArray(parsed.mosques)) {
        return { mosques: parsed.mosques.slice(0, limit), fromCache: true };
      }
    }
  } catch {
    // ignore storage errors
  }

  throw new Error('Could not load nearby mosques. Please check your internet connection and try again.');
}
