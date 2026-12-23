import type { MosqueItem } from '../types';

/*
 * Nearby mosques, kept light on the free OpenStreetMap services:
 *  1. A result younger than CACHE_TTL_MS for (almost) the same spot is reused with no network call.
 *  2. Otherwise ONE Overpass request (mosques are tagged in OSM, so no text search is needed);
 *     Photon text search is only a fallback if every Overpass server fails.
 *  3. ONE walking-route request (OSRM "table") for the whole shortlist.
 * Concurrent callers for the same spot (Home preview + Mosques screen) share one request.
 */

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

const WALK_KMH = 4.8;
const ROAD_FACTOR = 1.28; // straight line -> typical street distance

export function formatDistance(km: number): string {
  if (km < 1) {
    return `${Math.round(km * 1000)} m`;
  }
  return `${km.toFixed(1)} km`;
}

export function formatWalkingLabel(mosque: MosqueItem): string {
  const mins = mosque.walkingMinutes ?? Math.max(1, Math.round(((mosque.distanceKm * ROAD_FACTOR) / WALK_KMH) * 60));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return `${h}h ${m}m walk`;
  }
  return `${mins} min walk`;
}

async function fetchJsonWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 8000): Promise<unknown> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return JSON.parse(await res.text());
  } finally {
    window.clearTimeout(id);
  }
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter'
];

const OVERPASS_PREF_KEY = 'noor_overpass_endpoint';

function readPreferredOverpass(): string {
  try {
    const saved = localStorage.getItem(OVERPASS_PREF_KEY);
    if (saved && OVERPASS_ENDPOINTS.includes(saved)) return saved;
  } catch {
    // ignore
  }
  return OVERPASS_ENDPOINTS[0];
}

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

async function fetchFromOverpass(lat: number, lng: number, radiusM: number): Promise<MosqueItem[]> {
  const query =
    `[out:json][timeout:12];` +
    `nwr["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusM},${lat.toFixed(5)},${lng.toFixed(5)});` +
    `out center tags 80;`;
  let lastError: unknown = null;
  // Try the server that worked last time first, so an outage doesn't cost a failed request every time
  const preferred = readPreferredOverpass();
  const order = [preferred, ...OVERPASS_ENDPOINTS.filter(e => e !== preferred)];
  for (const endpoint of order) {
    try {
      const data = (await fetchJsonWithTimeout(
        endpoint,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `data=${encodeURIComponent(query)}`
        },
        9000
      )) as { elements?: OverpassElement[] };
      const items: MosqueItem[] = [];
      for (const el of data.elements ?? []) {
        const elLat = el.lat ?? el.center?.lat;
        const elLng = el.lon ?? el.center?.lon;
        if (typeof elLat !== 'number' || typeof elLng !== 'number') continue;
        const tags = el.tags ?? {};
        const nameBn = tags['name:bn'];
        const name = tags['name:en'] || tags.name || nameBn || 'Mosque';
        const addrParts = [tags['addr:street'], tags['addr:suburb'] || tags['addr:city']].filter(Boolean);
        items.push({
          id: el.id,
          name,
          nameBn: nameBn && nameBn !== name ? nameBn : undefined,
          lat: elLat,
          lng: elLng,
          distanceKm: haversineKm(lat, lng, elLat, elLng),
          address: addrParts.length > 0 ? addrParts.join(', ') : undefined
        });
      }
      if (endpoint !== preferred) {
        try {
          localStorage.setItem(OVERPASS_PREF_KEY, endpoint);
        } catch {
          // ignore
        }
      }
      return items;
    } catch (err) {
      lastError = err;
    }
  }
  throw lastError ?? new Error('Overpass unavailable');
}

const EXCLUDE_KEYS = new Set(['highway', 'landuse', 'boundary', 'waterway', 'railway', 'shop']);
const EXCLUDE_NAME_RE = /\b(road|rd|street|st|lane|goli|avenue|ave|highway|sarani|bridge|bus stand|more|intersection|gate|complex|মার্কেট|কমপ্লেক্স|রোড|লেন|গলি)\b/i;

function isGenuineMosque(name: string, osmKey?: string, osmValue?: string): boolean {
  if (osmKey && EXCLUDE_KEYS.has(osmKey)) return false;
  if (osmKey === 'amenity' && osmValue === 'place_of_worship') return true;
  const lower = name.trim().toLowerCase();
  if (!lower) return false;
  return !EXCLUDE_NAME_RE.test(lower);
}

/** Fallback only: text search for "mosque"/"masjid"/"মসজিদ" inside a ~5 km box. */
async function fetchFromPhoton(lat: number, lng: number): Promise<MosqueItem[]> {
  const delta = 0.045;
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta].map(n => n.toFixed(5)).join(',');
  const results = await Promise.allSettled(
    ['mosque', 'masjid', 'মসজিদ'].map(q =>
      fetchJsonWithTimeout(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&bbox=${bbox}&limit=20`, {}, 7000)
    )
  );
  const items: MosqueItem[] = [];
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    const data = r.value as {
      features?: Array<{ geometry?: { coordinates?: [number, number] }; properties?: Record<string, string | number | undefined> }>;
    };
    for (const f of data?.features || []) {
      const coords = f.geometry?.coordinates;
      const props = f.properties || {};
      if (!coords || typeof coords[0] !== 'number' || typeof coords[1] !== 'number') continue;
      const name = String(props.name || 'Mosque');
      if (!isGenuineMosque(name, String(props.osm_key || ''), String(props.osm_value || ''))) continue;
      const [elLng, elLat] = coords;
      const addrParts = [props.street, props.district || props.locality, props.city].filter(Boolean).map(String);
      items.push({
        id: Number(props.osm_id) || Math.round(elLat * 100000 + elLng * 1000),
        name,
        lat: elLat,
        lng: elLng,
        distanceKm: haversineKm(lat, lng, elLat, elLng),
        address: addrParts.length > 0 ? addrParts.join(', ') : undefined
      });
    }
  }
  if (items.length === 0 && results.every(r => r.status === 'rejected')) {
    throw new Error('Photon unavailable');
  }
  return items;
}

function dedupeAndSort(items: MosqueItem[]): MosqueItem[] {
  const seen = new Set<string>();
  const unique: MosqueItem[] = [];
  for (const m of items) {
    const key = `${m.lat.toFixed(3)}_${m.lng.toFixed(3)}_${m.name.toLowerCase().slice(0, 12)}`;
    const coordKey = `${m.lat.toFixed(4)}_${m.lng.toFixed(4)}`;
    if (seen.has(coordKey) || seen.has(key)) continue;
    seen.add(coordKey);
    seen.add(key);
    unique.push(m);
  }
  unique.sort((a, b) => a.distanceKm - b.distanceKm);
  return unique;
}

function withEstimatedWalk(m: MosqueItem): MosqueItem {
  const km = m.distanceKm * ROAD_FACTOR;
  return {
    ...m,
    walkingDistanceKm: km,
    walkingMinutes: Math.max(1, Math.round((km / WALK_KMH) * 60)),
    isEstimatedWalk: true
  };
}

/** One OSRM "table" request (foot profile) for every mosque in the shortlist. */
async function addWalkingDistances(lat: number, lng: number, mosques: MosqueItem[]): Promise<MosqueItem[]> {
  if (mosques.length === 0) return mosques;
  try {
    const coords = [`${lng.toFixed(6)},${lat.toFixed(6)}`, ...mosques.map(m => `${m.lng.toFixed(6)},${m.lat.toFixed(6)}`)].join(';');
    const data = (await fetchJsonWithTimeout(
      `https://routing.openstreetmap.de/routed-foot/table/v1/driving/${coords}?sources=0&annotations=distance,duration`,
      {},
      7000
    )) as { code?: string; distances?: Array<Array<number | null>> };
    const row = data.code === 'Ok' ? data.distances?.[0] : undefined;
    if (!row) return mosques.map(withEstimatedWalk);
    return mosques.map((m, i) => {
      const meters = row[i + 1];
      if (typeof meters !== 'number' || meters <= 0) return withEstimatedWalk(m);
      const km = meters / 1000;
      return {
        ...m,
        walkingDistanceKm: km,
        walkingMinutes: Math.max(1, Math.round((km / WALK_KMH) * 60)),
        isEstimatedWalk: false
      };
    });
  } catch {
    return mosques.map(withEstimatedWalk);
  }
}

// ---------------------------------------------------------------------------
// Cache + public API
// ---------------------------------------------------------------------------

const CACHE_PREFIX = 'noor_mosques_v5_';
const CACHE_TTL_MS = 24 * 60 * 60 * 1000;
const MAX_CACHE_ENTRIES = 12;

interface CacheEntry {
  ts: number;
  mosques: MosqueItem[];
}

function readCache(key: string): CacheEntry | null {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CacheEntry;
    return Array.isArray(parsed.mosques) && parsed.mosques.length > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, mosques: MosqueItem[]) {
  try {
    localStorage.setItem(key, JSON.stringify({ ts: Date.now(), mosques }));
    // keep only the newest few locations
    const keys: Array<{ k: string; ts: number }> = [];
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (!k) continue;
      if (k.startsWith('noor_mosques_') && !k.startsWith(CACHE_PREFIX)) {
        keys.push({ k, ts: 0 }); // older cache versions
      } else if (k.startsWith(CACHE_PREFIX)) {
        keys.push({ k, ts: readCache(k)?.ts ?? 0 });
      }
    }
    keys.sort((a, b) => b.ts - a.ts);
    keys.slice(MAX_CACHE_ENTRIES).forEach(({ k }) => localStorage.removeItem(k));
    keys.filter(({ k }) => !k.startsWith(CACHE_PREFIX)).forEach(({ k }) => localStorage.removeItem(k));
  } catch {
    // ignore quota errors
  }
}

const inFlight = new Map<string, Promise<MosqueItem[]>>();

async function loadFromNetwork(lat: number, lng: number, limit: number): Promise<MosqueItem[]> {
  let found: MosqueItem[] = [];
  try {
    found = dedupeAndSort(await fetchFromOverpass(lat, lng, 2000));
    if (found.length < limit) {
      found = dedupeAndSort(await fetchFromOverpass(lat, lng, 5000));
    }
  } catch {
    found = dedupeAndSort(await fetchFromPhoton(lat, lng));
  }
  const shortlist = found.slice(0, Math.max(limit * 2, 8));
  const withWalk = await addWalkingDistances(lat, lng, shortlist);
  withWalk.sort((a, b) => (a.walkingDistanceKm ?? a.distanceKm) - (b.walkingDistanceKm ?? b.distanceKm));
  return withWalk.slice(0, limit);
}

export async function fetchNearbyMosques(
  lat: number,
  lng: number,
  limit: number = 5,
  options: { force?: boolean } = {}
): Promise<{ mosques: MosqueItem[]; fromCache: boolean }> {
  // ~110 m grid: moving a few steps reuses the same result
  const cacheKey = `${CACHE_PREFIX}${lat.toFixed(3)}_${lng.toFixed(3)}_${limit}`;
  const cached = readCache(cacheKey);
  if (!options.force && cached && Date.now() - cached.ts < CACHE_TTL_MS) {
    return { mosques: cached.mosques.slice(0, limit), fromCache: false };
  }

  let request = inFlight.get(cacheKey);
  if (!request) {
    request = loadFromNetwork(lat, lng, limit).finally(() => inFlight.delete(cacheKey));
    inFlight.set(cacheKey, request);
  }

  try {
    const mosques = await request;
    if (mosques.length > 0) {
      writeCache(cacheKey, mosques);
      return { mosques, fromCache: false };
    }
  } catch {
    // fall through to stale cache
  }

  if (cached) {
    return { mosques: cached.mosques.slice(0, limit), fromCache: true };
  }
  throw new Error('Could not load nearby mosques. Check your internet connection or open Google Maps below.');
}

const GEOCODE_PREFIX = 'noor_area_v1_';

export async function reverseGeocodeArea(lat: number, lng: number): Promise<string | null> {
  const key = `${GEOCODE_PREFIX}${lat.toFixed(3)}_${lng.toFixed(3)}`;
  try {
    const hit = localStorage.getItem(key);
    if (hit) return hit;
  } catch {
    // ignore
  }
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
    const label = area && city && area !== city ? `${area}, ${city}` : area || city || null;
    if (label) {
      try {
        localStorage.setItem(key, label);
      } catch {
        // ignore
      }
    }
    return label;
  } catch {
    return null;
  }
}
