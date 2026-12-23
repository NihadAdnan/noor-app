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

const ROAD_NAME_RE = /\b(road|rd|street|st|lane|goli|avenue|ave|highway|sarani|bridge|bus stand|market|more)\b/i;

function isLikelyMosqueName(name: string, osmKey?: string, osmValue?: string): boolean {
  if (osmKey === 'highway' || osmKey === 'landuse' || osmKey === 'boundary') return false;
  if (osmKey === 'amenity' && osmValue === 'place_of_worship') return true;
  const lower = name.toLowerCase();
  if (ROAD_NAME_RE.test(lower) && !lower.includes('mosque') && !lower.includes('masjid') && !lower.includes('মসজিদ')) {
    return false;
  }
  if (/\b(road|lane|goli|street|avenue)\s*$/i.test(lower)) return false;
  return true;
}

const CACHE_PREFIX = 'noor_mosques_v3_';

async function fetchJsonWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('json')) {
      const text = await res.text();
      return JSON.parse(text);
    }
    return await res.json();
  } finally {
    window.clearTimeout(id);
  }
}

async function fetchFromPhoton(lat: number, lng: number): Promise<MosqueItem[]> {
  const queries = ['mosque', 'masjid'];
  const results = await Promise.allSettled(
    queries.map(q =>
      fetchJsonWithTimeout(
        `https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&lat=${lat}&lon=${lng}&limit=15`,
        {},
        7000
      )
    )
  );

  const items: MosqueItem[] = [];
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    const data = r.value as {
      features?: Array<{
        geometry?: { coordinates?: [number, number] };
        properties?: Record<string, string | number | undefined>;
      }>;
    };
    for (const f of data?.features || []) {
      const coords = f.geometry?.coordinates;
      const props = f.properties || {};
      if (!coords || typeof coords[0] !== 'number' || typeof coords[1] !== 'number') continue;

      const osmKey = String(props.osm_key || '');
      const osmValue = String(props.osm_value || '');
      const name = String(props.name || 'Mosque');

      if (!isLikelyMosqueName(name, osmKey, osmValue)) continue;

      const elLng = coords[0];
      const elLat = coords[1];
      const distanceKm = haversineKm(lat, lng, elLat, elLng);
      // Keep only genuinely nearby mosques within 15 km
      if (distanceKm > 15) continue;

      const addrParts = [props.street, props.district || props.locality, props.city]
        .filter(Boolean)
        .map(String);

      items.push({
        id: Number(props.osm_id) || Math.round(elLat * 100000 + elLng * 1000),
        name,
        lat: elLat,
        lng: elLng,
        distanceKm,
        address: addrParts.length > 0 ? addrParts.join(', ') : undefined
      });
    }
  }
  return items;
}

async function fetchFromNominatim(lat: number, lng: number): Promise<MosqueItem[]> {
  const delta = 0.05; // ~5.5 km bounding box
  const viewbox = `${(lng - delta).toFixed(4)},${(lat + delta).toFixed(4)},${(lng + delta).toFixed(4)},${(lat - delta).toFixed(4)}`;

  const queries = ['mosque', 'masjid'];
  const results = await Promise.allSettled(
    queries.map(q =>
      fetchJsonWithTimeout(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&bounded=1&viewbox=${viewbox}&limit=15&addressdetails=1`,
        {},
        8000
      )
    )
  );

  const items: MosqueItem[] = [];
  for (const r of results) {
    if (r.status !== 'fulfilled' || !Array.isArray(r.value)) continue;
    for (const el of r.value as Array<{
      place_id: number;
      osm_id?: number;
      lat: string;
      lon: string;
      class?: string;
      type?: string;
      name?: string;
      display_name?: string;
      address?: Record<string, string>;
    }>) {
      const elLat = Number(el.lat);
      const elLng = Number(el.lon);
      if (Number.isNaN(elLat) || Number.isNaN(elLng)) continue;

      const name = el.name || el.display_name?.split(',')[0] || 'Mosque';
      if (!isLikelyMosqueName(name, el.class, el.type)) continue;

      const distanceKm = haversineKm(lat, lng, elLat, elLng);
      if (distanceKm > 15) continue;

      const addr = el.address || {};
      const addrParts = [addr.road, addr.suburb || addr.neighbourhood, addr.city || addr.town].filter(Boolean);

      items.push({
        id: el.osm_id || el.place_id,
        name,
        lat: elLat,
        lng: elLng,
        distanceKm,
        address: addrParts.length > 0 ? addrParts.join(', ') : undefined
      });
    }
  }
  return items;
}

function dedupeAndSort(items: MosqueItem[]): MosqueItem[] {
  const seen = new Set<string>();
  const unique: MosqueItem[] = [];
  for (const m of items) {
    const key = `${m.lat.toFixed(4)}_${m.lng.toFixed(4)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    unique.push(m);
  }
  unique.sort((a, b) => a.distanceKm - b.distanceKm);
  return unique;
}

async function enrichWithWalkingDistance(
  originLat: number,
  originLng: number,
  mosque: MosqueItem
): Promise<MosqueItem> {
  const estimatedKm = mosque.distanceKm * 1.28;
  const estimatedMinutes = Math.max(1, Math.round((estimatedKm / 4.8) * 60));

  try {
    const url = `https://router.project-osrm.org/route/v1/foot/${originLng},${originLat};${mosque.lng},${mosque.lat}?overview=false`;
    const data = (await fetchJsonWithTimeout(url, {}, 5000)) as {
      routes?: Array<{ distance?: number; duration?: number }>;
    };
    const route = data?.routes?.[0];
    if (route && typeof route.distance === 'number' && typeof route.duration === 'number') {
      const walkKm = route.distance / 1000;
      const rawMin = Math.round(route.duration / 60);
      const realisticMin = Math.max(1, Math.round((walkKm / 4.8) * 60));
      return {
        ...mosque,
        walkingDistanceKm: walkKm,
        walkingMinutes: rawMin > 0 ? Math.max(rawMin, Math.round(realisticMin * 0.85)) : realisticMin,
        isEstimatedWalk: false
      };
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
  _radiusMeters: number = 3000,
  limit: number = 5
): Promise<{ mosques: MosqueItem[]; fromCache: boolean }> {
  const cacheKey = `${CACHE_PREFIX}${lat.toFixed(3)}_${lng.toFixed(3)}_${limit}`;

  // Try Photon first (fast, CORS-friendly, verified working), then Nominatim
  let candidates: MosqueItem[] = [];
  try {
    candidates = await fetchFromPhoton(lat, lng);
  } catch {
    candidates = [];
  }

  if (candidates.length < limit) {
    try {
      const nom = await fetchFromNominatim(lat, lng);
      candidates = [...candidates, ...nom];
    } catch {
      // continue with whatever we have
    }
  }

  const sorted = dedupeAndSort(candidates);

  if (sorted.length > 0) {
    const shortlist = sorted.slice(0, Math.max(limit * 2, 8));
    const enriched = await Promise.all(
      shortlist.map(m => enrichWithWalkingDistance(lat, lng, m))
    );
    enriched.sort((a, b) => (a.walkingDistanceKm ?? a.distanceKm) - (b.walkingDistanceKm ?? b.distanceKm));
    const top = enriched.slice(0, limit);

    try {
      localStorage.setItem(cacheKey, JSON.stringify({ ts: Date.now(), mosques: top }));
    } catch {
      // ignore quota errors
    }
    return { mosques: top, fromCache: false };
  }

  // Fallback to cached results if offline
  try {
    const raw = localStorage.getItem(cacheKey);
    if (raw) {
      const parsed = JSON.parse(raw) as { mosques?: MosqueItem[] };
      if (Array.isArray(parsed.mosques) && parsed.mosques.length > 0) {
        return { mosques: parsed.mosques.slice(0, limit), fromCache: true };
      }
    }
  } catch {
    // ignore storage errors
  }

  throw new Error('Could not load nearby mosques. Check your internet connection or open Google Maps below.');
}

export async function reverseGeocodeArea(lat: number, lng: number): Promise<string | null> {
  try {
    const data = (await fetchJsonWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1`,
      {},
      5000
    )) as {
      address?: Record<string, string>;
    };
    const a = data?.address;
    if (!a) return null;
    const area = a.suburb || a.neighbourhood || a.quarter || a.city_district || a.town || a.village;
    const city = a.city || a.state_district || a.state;
    if (area && city && area !== city) return `${area}, ${city}`;
    return area || city || null;
  } catch {
    return null;
  }
}
