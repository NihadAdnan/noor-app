import type { CityLocation, GpsPosition, MosqueItem } from '../types';
import { metresBetween } from './gps';
import { digits, getLang, isBangla, t, tr } from './i18n';

/*
 * The nearest mosques, from OpenStreetMap:
 *  1. EVERY mosque inside a circle is fetched, never a part of them, so none that is nearer can be missing.
 *     The circle grows until it surely holds enough of them.
 *  2. The whole circle is kept on the phone for a day. The distances are always measured again from where the
 *     person stands now, in a straight line; the list is in that order.
 *  3. Walking times come from one request for the streets (OSRM "table"), and never change the order.
 */

const WALK_KMH = 4.8;
const ROAD_FACTOR = 1.3; // straight line -> typical street distance

/** In Bangla the name on the map in Bangla, if it has one */
export const mosqueName = (m: MosqueItem) => (isBangla() && m.nameBn) || tr(m.name);

export function formatDistance(km: number): string {
  if (km < 0.995) return t('{m} m', { m: Math.max(5, Math.round(km * 200) * 5) });
  return t('{km} km', { km: digits(km.toFixed(1)) });
}

export function formatWalkingLabel({ walkingMinutes: mins = 1 }: MosqueItem): string {
  if (mins >= 60) return t('{h}h {m}m walk', { h: Math.floor(mins / 60), m: mins % 60 });
  return t('{mins} min walk', { mins });
}

/** "240 m away, about 4 min walk" */
export function mosqueWay(m: MosqueItem): string {
  const parts = { distance: formatDistance(m.distanceKm), walk: formatWalkingLabel(m) };
  return m.isEstimatedWalk ? t('{distance} away, about {walk}', parts) : t('{distance} away, {walk}', parts);
}

export const directionsUrl = ({ lat, lng }: MosqueItem) => `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}&travelmode=walking`;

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
  'https://maps.mail.ru/osm/tools/overpass/api/interpreter',
  'https://overpass.private.coffee/api/interpreter'
];

interface OverpassElement {
  type: string;
  id: number;
  lat?: number;
  lon?: number;
  center?: { lat: number; lon: number };
  tags?: Record<string, string>;
}

/** A mosque as it is on the map, wherever the person is */
type Place = Pick<MosqueItem, 'id' | 'name' | 'nameBn' | 'lat' | 'lng' | 'address'>;

const MOSQUE_NAME = /mosq|mas[jz]id|mosjid|musjid|musall?a|jam[ei]+\b|ibadat ?khana|prayer (room|hall)|মসজিদ|নামাজ ?ঘর|ইবাদত ?খানা|مسجد|جامع|مصل[ىي]/i;

/** Shrines, graveyards and Eid fields are not mosques, unless they are named as one too */
const OTHER_NAME = /ma[jz]+a+r|dargah?|darbar|shrine|graveyard|cemet[ae]ry|eid ?ga+h|মাজার|মাযার|দরগা|দরবার|কবরস্থান|গোরস্থান|ঈদগা/i;

/** Many mosques are on the map without their religion, or only as a building */
function isMosque(tags: Record<string, string>): boolean {
  if (tags.religion && tags.religion !== 'muslim') return false;
  const name = [tags.name, tags['name:en'], tags['name:bn']].join(' ');
  if (tags.building === 'mosque' || MOSQUE_NAME.test(name)) return true;
  return tags.religion === 'muslim' && !OTHER_NAME.test(name) && tags.building !== 'shrine' && tags.place_of_worship !== 'shrine';
}

async function queryOverpass(endpoint: string, lat: number, lng: number, radiusM: number, signal: AbortSignal): Promise<Place[]> {
  const near = `(around:${radiusM},${lat.toFixed(5)},${lng.toFixed(5)})`;
  // No limit: the servers send in any order, so a limit could drop the nearest one
  const query = `[out:json][timeout:15];(nwr["amenity"="place_of_worship"]${near};nwr["building"="mosque"]${near};);out center tags;`;
  const data = (await fetchJsonWithTimeout(
    endpoint,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: `data=${encodeURIComponent(query)}`
    },
    16000,
    signal
  )) as { elements?: OverpassElement[]; remark?: string };
  // A server that ran out of time sends a part of the list, with a remark
  if (!Array.isArray(data.elements) || data.remark) throw new Error('Bad Overpass reply');
  const places: Place[] = [];
  for (const el of data.elements) {
    const elLat = el.lat ?? el.center?.lat;
    const elLng = el.lon ?? el.center?.lon;
    const tags = el.tags ?? {};
    if (typeof elLat !== 'number' || typeof elLng !== 'number' || !isMosque(tags)) continue;
    const nameBn = tags['name:bn'] || (/[\u0980-\u09FF]/.test(tags.name ?? '') ? tags.name : undefined);
    const name = tags['name:en'] || tags.name || nameBn || 'Mosque';
    const address = [tags['addr:street'], tags['addr:suburb'] || tags['addr:city']].filter(Boolean).join(', ');
    places.push({ id: el.id, name, nameBn: nameBn !== name ? nameBn : undefined, lat: elLat, lng: elLng, address: address || undefined });
  }
  return places;
}

/** Every Overpass server at once; the first good answer wins and the others are cancelled. */
async function fetchFromOverpass(lat: number, lng: number, radiusM: number, signal: AbortSignal): Promise<Place[]> {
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

/** Only when no Overpass server answers: a text search, which may miss some */
async function fetchFromPhoton(lat: number, lng: number): Promise<Place[]> {
  const delta = 0.02;
  const bbox = [lng - delta, lat - delta, lng + delta, lat + delta].map(n => n.toFixed(5)).join(',');
  const results = await Promise.allSettled(
    ['mosque', 'masjid', 'মসজিদ'].map(q =>
      fetchJsonWithTimeout(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&bbox=${bbox}&lat=${lat}&lon=${lng}&osm_tag=amenity:place_of_worship&limit=50`, {}, 7000)
    )
  );
  if (results.every(r => r.status === 'rejected')) throw new Error('Photon unavailable');
  const places: Place[] = [];
  for (const r of results) {
    if (r.status !== 'fulfilled') continue;
    const data = r.value as { features?: Array<{ geometry?: { coordinates?: [number, number] }; properties?: Record<string, string | number | undefined> }> };
    for (const { geometry, properties = {} } of data?.features ?? []) {
      const [elLng, elLat] = geometry?.coordinates ?? [];
      const name = String(properties.name ?? '');
      if (typeof elLat !== 'number' || typeof elLng !== 'number' || !MOSQUE_NAME.test(name)) continue;
      const address = [properties.street, properties.district || properties.locality, properties.city].filter(Boolean).join(', ');
      places.push({ id: Number(properties.osm_id), name, lat: elLat, lng: elLng, address: address || undefined });
    }
  }
  return places;
}

/** One mosque can be on the map twice: as a point, and as the outline of its building */
function withoutTwins(places: Place[]): Place[] {
  const kept: Place[] = [];
  const plain = (name?: string) => (!name || name === 'Mosque' ? '' : name.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu, ''));
  const isSame = (a?: string, b?: string) => plain(a) !== '' && plain(a) === plain(b);
  // Those with a name first, so that the one without it is left out
  for (const p of [...places].sort((a, b) => Number(!plain(a.name)) - Number(!plain(b.name)))) {
    // Two mosques never stand within 20 m of each other, but one is often written in two ways
    const twin = kept.find(k => k.id === p.id || metresBetween(k, p) < (!plain(p.name) ? 40 : isSame(k.name, p.name) || isSame(k.nameBn, p.nameBn) ? 80 : 20));
    if (twin) twin.nameBn ??= p.nameBn;
    else kept.push(p);
  }
  return kept;
}

/* ------------------------------------------------------------ the saved circle */

interface Circle {
  ts: number;
  lat: number;
  lng: number;
  /** Every mosque within this many metres is in the list */
  radius: number;
  places: Place[];
}

const CIRCLE_KEY = 'noor_mosques_v7';
const FRESH_MS = 24 * 60 * 60 * 1000;
const RADII = [1500, 5000, 20000];

function savedCircle(): Circle | null {
  try {
    const circle = JSON.parse(localStorage.getItem(CIRCLE_KEY) ?? 'null') as Circle | null;
    return circle && Array.isArray(circle.places) && Number.isFinite(circle.radius) ? circle : null;
  } catch {
    return null;
  }
}

function saveCircle(circle: Circle) {
  try {
    for (const key of Object.keys(localStorage)) if (/^noor_(mosques_v[1-6]_|area_v1_)/.test(key)) localStorage.removeItem(key);
    localStorage.setItem(CIRCLE_KEY, JSON.stringify(circle));
  } catch { /* it is only fetched again */ }
}

/** The nearest ones in the circle, measured from here */
const nearestIn = ({ places }: Circle, here: { lat: number; lng: number }, limit: number): MosqueItem[] =>
  places
    .map(p => {
      const distanceKm = metresBetween(here, p) / 1000;
      return { ...p, distanceKm, walkingMinutes: Math.max(1, Math.round(((distanceKm * ROAD_FACTOR) / WALK_KMH) * 60)), isEstimatedWalk: true };
    })
    .sort((a, b) => a.distanceKm - b.distanceKm)
    .slice(0, limit);

/** Whether the list is surely the nearest ones: nothing outside the circle can be nearer than the last of them */
function holds(circle: Circle, here: { lat: number; lng: number }, limit: number): boolean {
  const last = nearestIn(circle, here, limit)[limit - 1];
  return !!last && metresBetween(circle, here) + last.distanceKm * 1000 <= circle.radius;
}

let loading: { lat: number; lng: number; circle: Promise<Circle> } | null = null;

async function loadCircle(here: { lat: number; lng: number }, limit: number): Promise<Circle> {
  let circle: Circle | null = null;
  const stop = new AbortController();
  for (const radius of RADII) {
    try {
      circle = { ts: Date.now(), ...here, radius, places: withoutTwins(await fetchFromOverpass(here.lat, here.lng, radius, stop.signal)) };
    } catch (e) {
      // A smaller circle that did arrive is still true
      if (circle?.places.length) break;
      throw e;
    }
    if (holds(circle, here, limit)) break;
  }
  if (circle!.places.length) saveCircle(circle!);
  return circle!;
}

export interface NearbyMosques {
  mosques: MosqueItem[];
  /** 'saved' = no internet, an earlier list; 'partial' = the main service did not answer, so some may be missing */
  from: 'map' | 'saved' | 'partial';
}

export async function fetchNearbyMosques({ lat, lng }: Pick<GpsPosition, 'lat' | 'lng'>, limit: number, force = false): Promise<NearbyMosques> {
  const here = { lat, lng };
  const saved = savedCircle();
  if (!force && saved && Date.now() - saved.ts < FRESH_MS && holds(saved, here, limit)) return { mosques: nearestIn(saved, here, limit), from: 'map' };
  try {
    // The Today page and the Mosques page ask at the same time for the same place
    if (!loading || metresBetween(loading, here) > 30) {
      const mine = { ...here, circle: loadCircle(here, limit) };
      loading = mine;
      const done = () => {
        if (loading === mine) loading = null;
      };
      mine.circle.then(done, done);
    }
    return { mosques: nearestIn(await loading.circle, here, limit), from: 'map' };
  } catch { /* the saved list, or the other service */ }
  if (saved && holds(saved, here, limit)) return { mosques: nearestIn(saved, here, limit), from: 'saved' };
  try {
    const places = withoutTwins(await fetchFromPhoton(lat, lng));
    if (places.length) return { mosques: nearestIn({ ts: 0, ...here, radius: 0, places }, here, limit), from: 'partial' };
  } catch { /* no internet */ }
  throw new Error(t('Could not load nearby mosques. Check your internet connection or open Google Maps below.'));
}

/** The same list with walking times along the streets, where the map knows a sensible way */
export async function addWalkingTimes({ lat, lng }: Pick<GpsPosition, 'lat' | 'lng'>, mosques: MosqueItem[]): Promise<MosqueItem[]> {
  if (mosques.length === 0) return mosques;
  try {
    const points = [{ lat, lng }, ...mosques].map(p => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
    const data = (await fetchJsonWithTimeout(`https://routing.openstreetmap.de/routed-foot/table/v1/driving/${points}?sources=0&annotations=distance`, {}, 6000)) as {
      code?: string;
      distances?: Array<Array<number | null>>;
    };
    const row = data.code === 'Ok' ? data.distances?.[0] : undefined;
    return mosques.map((m, i) => {
      const metres = row?.[i + 1];
      const straight = m.distanceKm * 1000;
      // Small lanes are missing on the map: then the "way" is a long detour, or begins at another street
      if (typeof metres !== 'number' || metres < straight * 0.9 || metres > straight * 2.5 + 150) return m;
      return { ...m, walkingMinutes: Math.max(1, Math.round((metres / 1000 / WALK_KMH) * 60)), isEstimatedWalk: false };
    });
  } catch {
    return mosques;
  }
}

/* ------------------------------------------------------------ the name of a place */

const NAME_KEY = 'noor_place_v2';

/**
 * What people call the place: "Kazipara, Dhaka". The map is asked about the very spot (zoom 18): asked about an area,
 * it answers with the one whose middle is nearest, which is often the next one.
 */
export async function reverseGeocodeArea({ lat, lng, accuracy }: GpsPosition): Promise<string | null> {
  const lang = getLang();
  // A rough position only tells the town
  const isRough = accuracy > 300;
  try {
    const last = JSON.parse(localStorage.getItem(NAME_KEY) ?? 'null') as { lat: number; lng: number; lang: string; isRough: boolean; name: string } | null;
    if (last && last.lang === lang && last.isRough === isRough && metresBetween(last, { lat, lng }) < 40) return last.name;
  } catch { /* asked again */ }
  try {
    const { address: a } = (await fetchJsonWithTimeout(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=${isRough ? 10 : 18}&addressdetails=1&accept-language=${lang}`,
      {},
      8000
    )) as { address?: Record<string, string> };
    if (!a) return null;
    const area = isRough ? undefined : a.suburb || a.quarter || a.neighbourhood || a.residential || a.village || a.hamlet || a.city_district || a.town;
    const city = a.city || a.town || a.municipality || a.county || a.state_district || a.state;
    const name = area && city && area !== city ? `${area}, ${city}` : area || city || null;
    if (name) {
      try { localStorage.setItem(NAME_KEY, JSON.stringify({ lat, lng, lang, isRough, name })); } catch { /* asked again */ }
    }
    return name;
  } catch {
    return null;
  }
}

/**
 * A village, area or road in Bangladesh by name, for who cannot or does not want to use GPS.
 * Only after a tap on "search": this free service does not allow searching with every letter.
 */
export async function searchPlaces(text: string): Promise<CityLocation[]> {
  const places = (await fetchJsonWithTimeout(
    `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=bd&layer=address,poi&limit=10&addressdetails=1&accept-language=${getLang()}&q=${encodeURIComponent(text)}`,
    {},
    10_000
  )) as Array<{ lat?: string; lon?: string; name?: string; address?: Record<string, string> }>;
  const found = new Map<string, CityLocation>();
  for (const { lat, lon, name, address: a = {} } of places) {
    const [latN, lngN] = [Number(lat), Number(lon)];
    if (!lat || !lon || !Number.isFinite(latN) || !Number.isFinite(lngN)) continue;
    const parts = [name || a.road, a.suburb || a.quarter || a.village || a.town, a.city || a.municipality || a.county, a.state_district?.replace(/ (District|জেলা)$/, '')];
    const full = [...new Set(parts.filter((x): x is string => !!x))].slice(0, 3).join(', ');
    if (full && !found.has(full)) found.set(full, { name: full, country: 'Bangladesh', lat: Number(latN.toFixed(5)), lng: Number(lngN.toFixed(5)), timeZone: 'Asia/Dhaka', isSpot: true });
  }
  return [...found.values()].slice(0, 6);
}