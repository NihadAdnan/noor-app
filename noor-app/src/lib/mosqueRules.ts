import type { MosqueItem } from '../types';

/*
 * What counts as a mosque on OpenStreetMap. Used for the map servers (mosqueApi.ts) and for the mosques inside the app
 * (scripts/build-mosques.mjs), so both lists follow the same rules.
 */

/** A mosque as it is on the map, wherever the person is */
export type Place = Pick<MosqueItem, 'id' | 'name' | 'nameBn' | 'lat' | 'lng' | 'address'>;

export const MOSQUE_NAME = /mosq|mas[jz]id|mosjid|musjid|musall?a|jam[ei]+\b|ibadat ?khana|prayer (room|hall)|মসজিদ|নামাজ ?ঘর|ইবাদত ?খানা|مسجد|جامع|مصل[ىي]/i;

/** Shrines, graveyards and Eid fields are not mosques, unless they are named as one too */
const OTHER_NAME = /ma[jz]+a+r|dargah?|darbar|shrine|graveyard|cemet[ae]ry|eid ?ga+h|মাজার|মাযার|দরগা|দরবার|কবরস্থান|গোরস্থান|ঈদগা/i;

/** Many mosques are on the map without their religion, or only as a building */
export function isMosque(tags: Record<string, string>): boolean {
  if (tags.religion && tags.religion !== 'muslim') return false;
  const name = [tags.name, tags['name:en'], tags['name:bn']].join(' ');
  if (tags.building === 'mosque' || MOSQUE_NAME.test(name)) return true;
  return tags.religion === 'muslim' && !OTHER_NAME.test(name) && tags.building !== 'shrine' && tags.place_of_worship !== 'shrine';
}

/** The name to show, and the one in Bangla if the map has another */
export function namesOf(tags: Record<string, string>): Pick<Place, 'name' | 'nameBn'> {
  const nameBn = tags['name:bn'] || (/[\u0980-\u09FF]/.test(tags.name ?? '') ? tags.name : undefined);
  const name = tags['name:en'] || tags.name || nameBn || 'Mosque';
  return { name, nameBn: nameBn !== name ? nameBn : undefined };
}

/** Metres between two places, in a straight line */
export function metresBetween(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const rad = Math.PI / 180;
  const x = Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lng - a.lng) * rad) / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.sqrt(x));
}

/** One mosque can be on the map twice: as a point, and as the outline of its building */
export function withoutTwins(places: Place[]): Place[] {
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
