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

interface OverpassElement {
  id: number;
  type: 'node' | 'way' | 'relation';
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

const CACHE_PREFIX = 'noor_mosques_v1_';

export async function fetchNearbyMosques(
  lat: number,
  lng: number,
  radiusMeters: number = 3000
): Promise<{ mosques: MosqueItem[]; fromCache: boolean }> {
  const cacheKey = `${CACHE_PREFIX}${lat.toFixed(2)}_${lng.toFixed(2)}_${radiusMeters}`;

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
      const mosques: MosqueItem[] = [];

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

        mosques.push({
          id: el.id,
          name: nameEn,
          nameBn,
          lat: elLat,
          lng: elLng,
          distanceKm,
          address: addrParts.length > 0 ? addrParts.join(', ') : undefined
        });
      }

      mosques.sort((a, b) => a.distanceKm - b.distanceKm);

      try {
        localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), mosques }));
      } catch {
        // ignore quota errors
      }

      return { mosques, fromCache: false };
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
        return { mosques: parsed.mosques, fromCache: true };
      }
    }
  } catch {
    // ignore storage errors
  }

  throw new Error('Could not load nearby mosques. Please check your internet connection and try again.');
}
