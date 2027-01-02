// Puts every mosque of Bangladesh into the app: public/mosques/<row>_<column>.json, half a degree each. Needs internet, about a minute.
//   node --experimental-strip-types --no-warnings scripts/build-mosques.mjs
// Source: OpenStreetMap (ODbL, credited on the Mosques and About pages), read through QLever of the University of Freiburg,
// because the usual map servers (Overpass) cannot send a whole country. Run it again for a new version of the app.
// A row: [id, latitude, longitude, name, name in Bangla]. "" = a mosque without a name on the map.
import fs from 'node:fs';
import { isMosque, metresBetween, namesOf, withoutTwins } from '../src/lib/mosqueRules.ts';

// The same as in src/lib/mosqueApi.ts
const BOX = { south: 20.5, north: 26.7, west: 88, east: 92.7 };
const TILE = 0.5;
const OUT = new URL('../public/mosques/', import.meta.url);
const KEY = 'https://www.openstreetmap.org/wiki/Key:';
const TAGS = ['name', 'name:bn', 'name:en', 'religion', 'amenity', 'building', 'place_of_worship'];

const query = `PREFIX geo: <http://www.opengis.net/ont/geosparql#> PREFIX geof: <http://www.opengis.net/def/function/geosparql/>
SELECT ?o ?c ${TAGS.map((_, i) => `?t${i}`).join(' ')} WHERE {
  { ?o <${KEY}amenity> "place_of_worship" } UNION { ?o <${KEY}building> "mosque" }
  ?o geo:hasGeometry/geo:asWKT ?w . BIND(geof:centroid(?w) AS ?c)
  FILTER(geof:latitude(?c) > ${BOX.south} && geof:latitude(?c) < ${BOX.north} && geof:longitude(?c) > ${BOX.west} && geof:longitude(?c) < ${BOX.east})
  ${TAGS.map((tag, i) => `OPTIONAL { ?o <${KEY}${tag}> ?t${i} }`).join(' ')}
}`;
const res = await fetch('https://qlever.dev/api/osm-planet', { method: 'POST', headers: { Accept: 'application/sparql-results+json', 'Content-Type': 'application/sparql-query' }, body: query, signal: AbortSignal.timeout(180_000) });
if (!res.ok) throw new Error(`The map answered ${res.status}`);
const { results } = await res.json();

const found = new Map();
for (const row of results.bindings) {
  const [, lng, lat] = /POINT\((\S+) (\S+)\)/i.exec(row.c.value) ?? [];
  const tags = Object.fromEntries(TAGS.flatMap((tag, i) => (row[`t${i}`]?.value ? [[tag, row[`t${i}`].value]] : [])));
  if (!lat || !isMosque(tags)) continue;
  const id = Number(row.o.value.split('/').pop());
  found.set(row.o.value, { id, ...namesOf(tags), lat: +Number(lat).toFixed(5), lng: +Number(lng).toFixed(5) });
}
if (found.size < 8000) throw new Error(`Only ${found.size} mosques: the answer is not complete`);

const tiles = new Map();
for (let y = Math.floor(BOX.south / TILE); y * TILE < BOX.north; y++) for (let x = Math.floor(BOX.west / TILE); x * TILE < BOX.east; x++) tiles.set(`${y}_${x}`, []);
for (const m of found.values()) tiles.get(`${Math.floor(m.lat / TILE)}_${Math.floor(m.lng / TILE)}`).push(m);

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
let count = 0;
let bytes = 0;
for (const [name, list] of tiles) {
  const rows = withoutTwins(list).sort((a, b) => a.id - b.id).map(m => [m.id, m.lat, m.lng, m.name === 'Mosque' ? '' : m.name, ...(m.nameBn ? [m.nameBn] : [])]);
  const text = JSON.stringify(rows);
  fs.writeFileSync(new URL(`${name}.json`, OUT), text);
  count += rows.length;
  bytes += Buffer.byteLength(text);
}
const dhaka = { lat: 23.7925, lng: 90.4078 };
console.log(`${count} mosques in ${tiles.size} files, ${Math.round(bytes / 1024)} KB. Within 1 km of Gulshan, Dhaka: ${[...found.values()].filter(m => metresBetween(m, dhaka) < 1000).length}`);
