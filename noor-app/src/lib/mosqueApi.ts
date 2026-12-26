import type { MosqueItem } from '../types';
import { digits, getLang, isBangla, t, tr } from './i18n';

/*
 * Nearby mosques, kept light on the free OpenStreetMap services:
 *  1. A result younger than CACHE_TTL_MS for (almost) the same spot is reused with no network call.
 *     An older result is still shown at once and refreshed quietly in the background.
 *  2. Otherwise the Overpass servers are asked AT THE SAME TIME and the first answer wins
 *     (mosques are tagged in OSM, so no text search is needed). If none has answered after
 *     a couple of seconds, Photon text search joins the race as well.
 *  3. The list is shown straight away with estimated walking times; ONE walking-route request
 *     (OSRM "table") then replaces them with real street distances via onUpdate.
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

/** In Bangla the name on the map in Bangla, if it has one */
export const mosqueName = (m: MosqueItem) => (isBangla() && m.nameBn) || tr(m.name);

export function formatDistance(km: number): string {
  if (km < 1) {
    return t('{m} m', { m: Math.round(km * 1000) });
  }
  return t('{km} km', { km: digits(km.toFixed(1)) });
}

export function formatWalkingLabel(mosque: MosqueItem): string {
  const mins = mosque.walkingMinutes ?? Math.max(1, Math.round(((mosque.distanceKm * ROAD_FACTOR) / WALK_KMH) * 60));
  if (mins >= 60) {
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return t('{h}h {m}m walk', { h, m });
  }
  return t('{mins} min walk', { mins });
}

async function fetchJsonWithTimeout(url: string, options: RequestInit = {}, timeoutMs = 8000, outer?: AbortSignal): Promise<unknown> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  if (outer) {
    if (outer.aborted) controller.abort();
    else outer.addEventListener('abort', () => controller.abort(), { once: true });
  }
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

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

async function queryOverpass(endpoint: string, lat: number, lng: number, radiusM: number, signal: AbortSignal): Promise<MosqueItem[]> {
  const query =
    `[out:json][timeout:8];` +
    `nwr["amenity"="place_of_worship"]["religion"="muslim"](around:${radiusM},${lat.toFixed(5)},${lng.toFixed(5)});` +
    `out center tags 150;`;
  const data = (await fetchJsonWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`
    },
    10000,
    signal
  )) as { elements?: OverpassElement[] };
  if (!Array.isArray(data.elements)) throw new Error('Bad Overpass reply');
  const items: MosqueItem[] = [];
  for (const el of data.elements) {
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
  return items;
}

/** Every Overpass server at once; the first good answer wins and the others are cancelled. */
async function fetchFromOverpass(lat: number, lng: number, radiusM: number, signal: AbortSignal): Promise<MosqueItem[]> {
  const race = new AbortController();
  const stop = () => race.abort();
  signal.addEventListener('abort', stop, { once: true });
  try {
    return await Promise.any(OVERPASS_ENDPOINTS.map(e => queryOverpass(e, lat, lng, radiusM, race.signal)));
  } finally {
    race.abort();
    signal.removeEventListener('abort', stop);
  }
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
async function fetchFromPhoton(lat: number, lng: number, signal?: AbortSignal): Promise<MosqueItem[]> {
  const delta = 0.045;
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta].map(n => n.toFixed(5)).join(',');
  const results = await Promise.allSettled(
    ['mosque', 'masjid', 'মসজিদ'].map(q =>
      fetchJsonWithTimeout(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&bbox=${bbox}&limit=20`, {}, 7000, signal)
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
      6000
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

const CACHE_PREFIX = 'noor_mosques_v6_';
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

const PHOTON_HEDGE_MS = 2500;

function sortByWalk(list: MosqueItem[]): MosqueItem[] {
  return [...list].sort((a, b) => (a.walkingDistanceKm ?? a.distanceKm) - (b.walkingDistanceKm ?? b.distanceKm));
}

/** Overpass (all servers in parallel), with Photon joining the race if Overpass is slow. */
async function findMosques(lat: number, lng: number, limit: number): Promise<MosqueItem[]> {
  const abort = new AbortController();
  let hedge = 0;
  try {
    const overpass = (async () => {
      let found = dedupeAndSort(await fetchFromOverpass(lat, lng, 2000, abort.signal));
      if (found.length < limit) {
        // Sparse area: widen the circle (still a single, parallel request)
        found = dedupeAndSort(await fetchFromOverpass(lat, lng, 5000, abort.signal));
      }
      return found;
    })();
    const photon = new Promise<MosqueItem[]>((resolve, reject) => {
      const go = () => {
        fetchFromPhoton(lat, lng, abort.signal)
          .then(items => {
            const list = dedupeAndSort(items);
            if (list.length > 0) resolve(list);
            else reject(new Error('Photon found nothing'));
          })
          .catch(reject);
      };
      hedge = window.setTimeout(go, PHOTON_HEDGE_MS);
      // Overpass failed outright: don't wait for the hedge timer
      overpass.catch(() => {
        window.clearTimeout(hedge);
        go();
      });
    });
    return await Promise.any([overpass, photon]);
  } finally {
    window.clearTimeout(hedge);
    abort.abort();
  }
}

interface NetworkResult {
  quick: MosqueItem[];
  refined: Promise<MosqueItem[]>;
}

const inFlight = new Map<string, Promise<NetworkResult>>();

async function loadFromNetwork(lat: number, lng: number, limit: number, cacheKey: string): Promise<NetworkResult> {
  const found = await findMosques(lat, lng, limit);
  const shortlist = found.slice(0, Math.max(limit * 2, 8));
  const quick = sortByWalk(shortlist.map(withEstimatedWalk)).slice(0, limit);
  if (quick.length > 0) writeCache(cacheKey, quick);
  const refined = addWalkingDistances(lat, lng, shortlist).then(list => {
    const out = sortByWalk(list).slice(0, limit);
    if (out.length > 0 && out.some(m => !m.isEstimatedWalk)) writeCache(cacheKey, out);
    return out;
  });
  return { quick, refined };
}

export interface MosqueFetchOptions {
  force?: boolean;
  /** Wait for the real walking distances, so the list never changes order after it is shown. */
  settled?: boolean;
  /** Called later with a better list: real walking distances, or a background refresh of an old cache. */
  onUpdate?: (mosques: MosqueItem[]) => void;
}

function startRequest(lat: number, lng: number, limit: number, cacheKey: string): Promise<NetworkResult> {
  let request = inFlight.get(cacheKey);
  if (!request) {
    request = loadFromNetwork(lat, lng, limit, cacheKey).finally(() => inFlight.delete(cacheKey));
    inFlight.set(cacheKey, request);
  }
  return request;
}

export async function fetchNearbyMosques(
  lat: number,
  lng: number,
  limit: number = 5,
  options: MosqueFetchOptions = {}
): Promise<{ mosques: MosqueItem[]; fromCache: boolean }> {
  // ~110 m grid: moving a few steps reuses the same result
  const cacheKey = `${CACHE_PREFIX}${lat.toFixed(3)}_${lng.toFixed(3)}_${limit}`;
  const cached = readCache(cacheKey);
  const { onUpdate } = options;

  if (!options.force && cached) {
    const fresh = Date.now() - cached.ts < CACHE_TTL_MS;
    const unrefined = cached.mosques.some(m => m.isEstimatedWalk);
    if (!fresh) {
      // Show what we have now, refresh it quietly
      startRequest(lat, lng, limit, cacheKey)
        .then(r => {
          onUpdate?.(r.quick);
          return r.refined;
        })
        .then(list => onUpdate?.(list))
        .catch(() => undefined);
    } else if (unrefined && options.settled) {
      const list = await addWalkingDistances(lat, lng, cached.mosques);
      if (list.some(m => !m.isEstimatedWalk)) {
        const out = sortByWalk(list).slice(0, limit);
        writeCache(cacheKey, out);
        return { mosques: out, fromCache: false };
      }
    } else if (unrefined && onUpdate) {
      // Walking routes failed last time: retry just that step
      addWalkingDistances(lat, lng, cached.mosques)
        .then(list => {
          if (!list.some(m => !m.isEstimatedWalk)) return;
          const out = sortByWalk(list).slice(0, limit);
          writeCache(cacheKey, out);
          onUpdate(out);
        })
        .catch(() => undefined);
    }
    return { mosques: cached.mosques.slice(0, limit), fromCache: false };
  }

  try {
    const result = await startRequest(lat, lng, limit, cacheKey);
    if (result.quick.length > 0) {
      if (options.settled) return { mosques: await result.refined, fromCache: false };
      result.refined.then(list => onUpdate?.(list)).catch(() => undefined);
      return { mosques: result.quick, fromCache: false };
    }
  } catch {
    // fall through to stale cache
  }

  if (cached) {
    return { mosques: cached.mosques.slice(0, limit), fromCache: true };
  }
  throw new Error(t('Could not load nearby mosques. Check your internet connection or open Google Maps below.'));
}

const GEOCODE_PREFIX = 'noor_area_v1_';

export async function reverseGeocodeArea(lat: number, lng: number): Promise<string | null> {
  const key = `${GEOCODE_PREFIX}${isBangla() ? 'bn_' : ''}${lat.toFixed(3)}_${lng.toFixed(3)}`;
  try {
    const hit = localStorage.getItem(key);
    if (hit) return hit;
  } catch {
    // ignore
  }
  try {
    const data = (await fetchJsonWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=json&lat=${lat}&lon=${lng}&zoom=14&addressdetails=1&accept-language=${getLang()}`,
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
