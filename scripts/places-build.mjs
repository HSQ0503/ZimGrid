import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { pathToFileURL } from "node:url";

// The PBF reader lives in a temporary tools directory, outside the application.
const [, , pbf, tools] = process.argv;
if (!pbf || !tools) throw Error("Usage: node scripts/places-build.mjs <zimbabwe.osm.pbf> <tools directory>");
const parser = join(tools, "node_modules", "osm-pbf-parser-node", "parser.js");
const { OSMTransform } = await import(pathToFileURL(parser).href);
const read = (withTags) => createReadStream(pbf).pipe(new OSMTransform({ withTags }));
const places = [];
const ways = [];
const areas = [];
const provinces = [];
const borders = new Map();
const coords = new Map();
const kinds = ["city", "town", "suburb", "neighbourhood", "quarter", "village", "hamlet", "street"];
const roads = new Set([
  "trunk",
  "primary",
  "secondary",
  "tertiary",
  "residential",
  "unclassified",
  "living_street",
  "pedestrian",
]);
// Named residential land use can include individual buildings. Only include
// reviewed housing areas, never all residential features or house numbers.
const residential =
  /^(?:Bloomingdale|Glen Lorne|Gletwyn|Madokero Estate|Manresa Estate|Southerton Residential Area|Bepe Park|Ivene|Nyamhuka (?:one|two)|MBIZO 1[4-8])$/i;
let asOf;

function placeInfo(tags, kind) {
  const name = tags.name.trim().replace(/\s+/g, " ");
  const alternate = [tags.alt_name, tags.short_name, tags["name:en"], tags.old_name]
    .filter(Boolean)
    .flatMap((s) => s.split(";"))
    .map((s) => s.trim())
    .filter((s) => s && s !== name && s.length < 60);
  return { name, kind, alternate: [...new Set(alternate)] };
}

for await (const batch of read(true)) {
  for (const item of batch) {
    if (!item.type) {
      asOf = new Date(item.osmosis_replication_timestamp * 1000).toISOString();
      continue;
    }
    const t = item.tags;
    if (!t) continue;
    if (item.type === "way" && t.boundary === "administrative") borders.set(item.id, item.refs);
    if (!t.name?.trim() || !/\p{L}/u.test(t.name) || t.name.trim().length < 2) continue;
    if (item.type === "relation") {
      if (t.admin_level === "4" && t["ISO3166-2"]?.startsWith("ZW-")) {
        const refs = item.members.filter((m) => m.type === "way").map((m) => m.ref);
        provinces.push({ name: t.name, refs });
      } else if (t.type === "multipolygon" && kinds.includes(t.place)) {
        const refs = item.members.filter((m) => m.type === "way" && m.role === "outer").map((m) => m.ref);
        if (refs.length) areas.push({ ...placeInfo(t, t.place), refs });
      }
    } else if (item.type === "node" && kinds.includes(t.place) && t.place !== "street") {
      places.push({ ...placeInfo(t, t.place), lat: item.lat, lon: item.lon });
    } else if (item.type === "way") {
      const generic = /^(?:road|street|close|lane|drive|avenue|unnamed|unknown|no name)$/i.test(
        t.name.trim(),
      );
      const road = roads.has(t.highway) && t.area !== "yes" && !generic;
      const area = item.refs.length >= 4 && item.refs.at(-1) === item.refs[0];
      const housing = t.landuse === "residential" && residential.test(t.name);
      if (road || (area && (kinds.includes(t.place) || housing))) {
        ways.push({ ...placeInfo(t, road ? "street" : t.place || "neighbourhood"), refs: item.refs });
      }
    }
  }
}
if (provinces.length !== 10 || !asOf) throw Error("Check the Zimbabwe PBF and province boundaries");
const needed = new Set([...provinces, ...areas].flatMap(({ refs }) => refs));
if ([...needed].some((id) => !borders.has(id))) {
  // A boundary way may inherit its tags only from the province relation.
  for await (const batch of read(false)) {
    for (const item of batch) if (item.type === "way" && needed.has(item.id)) borders.set(item.id, item.refs);
  }
}
for (const area of areas) ways.push({ ...area, refs: area.refs.flatMap((id) => borders.get(id)) });
for (const id of needed) for (const ref of borders.get(id)) coords.set(ref, null);
for (const way of ways) for (const ref of way.refs) coords.set(ref, null);
for await (const batch of read(false)) {
  for (const item of batch) {
    if (item.type === "node" && coords.has(item.id)) coords.set(item.id, { lat: item.lat, lon: item.lon });
  }
}
if ([...coords.values()].includes(null)) throw Error("Incomplete PBF coordinates");

const band = (lat) => Math.floor(lat * 20);
for (const p of provinces) {
  p.bands = new Map();
  const open = new Set();
  for (const ref of p.refs) {
    const ids = borders.get(ref);
    for (const end of [ids[0], ids.at(-1)]) if (!open.delete(end)) open.add(end);
    for (let i = 1; i < ids.length; i++) {
      const a = coords.get(ids[i - 1]),
        b = coords.get(ids[i]);
      for (let j = band(Math.min(a.lat, b.lat)); j <= band(Math.max(a.lat, b.lat)); j++) {
        if (!p.bands.has(j)) p.bands.set(j, []);
        p.bands.get(j).push([a, b]);
      }
    }
  }
  if (open.size) throw Error("Open province boundary for " + p.name);
}

// Even-odd point-in-polygon across all edges, including any inner rings.
function provinceAt({ lat, lon }) {
  return provinces.findIndex((p) => {
    let inside = false;
    for (const [a, b] of p.bands.get(band(lat)) ?? []) {
      if (a.lat > lat !== b.lat > lat && lon < ((b.lon - a.lon) * (lat - a.lat)) / (b.lat - a.lat) + a.lon)
        inside = !inside;
    }
    return inside;
  });
}

// Local equirectangular distance in km is sufficient for deduplication and labels.
function km(a, b) {
  return Math.hypot((a.lat - b.lat) * 111.2, (a.lon - b.lon) * 111.2 * Math.cos((a.lat * Math.PI) / 180));
}

function centre(points) {
  const lat = points.reduce((sum, p) => sum + p.lat, 0) / points.length;
  const lon = points.reduce((sum, p) => sum + p.lon, 0) / points.length;
  return { lat, lon };
}

for (const way of ways) {
  const points = way.refs.map((ref) => coords.get(ref));
  const mean = centre(points);
  // Use an actual road vertex close to its centre. Do not interpolate addresses.
  const point = way.kind === "street" ? points.reduce((a, b) => (km(a, mean) < km(b, mean) ? a : b)) : mean;
  places.push({ ...way, ...point });
}

const priority = (p) => kinds.indexOf(p.kind);
places.sort((a, b) => priority(a) - priority(b) || a.name.localeCompare(b.name, "en"));
const settlements = [];
const clusters = new Map();
for (const place of places) {
  const province = provinceAt(place);
  if (province < 0) continue;
  const major = place.kind === "city" || place.kind === "town";
  const street = place.kind === "street";
  let nearby = null;
  let best = 20;
  if (!major) {
    for (const town of settlements) {
      if (town.province !== province) continue;
      const distance = km(place, town);
      if (distance < best) {
        best = distance;
        nearby = town.name;
      }
    }
  }
  const key = [province, nearby, street, place.name.toLowerCase()].join("|");
  if (!clusters.has(key)) clusters.set(key, []);
  const batch = clusters.get(key);
  const existing = batch.find((c) => km(c.point, place) < (street ? 8 : 2));
  if (existing) {
    if (street) existing.vertices.push(place);
    continue;
  }
  if (major) settlements.push({ ...place, province });
  batch.push({ point: place, nearby, province, vertices: [place] });
}

const cities = [...new Set(settlements.map((s) => s.name))].sort();
const rows = [];
for (const group of clusters.values()) {
  for (const { point, province, nearby, vertices } of group) {
    const mean = centre(vertices);
    const representative = vertices.reduce((a, b) => (km(a, mean) < km(b, mean) ? a : b));
    const row = [
      point.name,
      priority(point),
      Math.round(representative.lat * 1000),
      Math.round(representative.lon * 1000),
      province,
      cities.indexOf(nearby),
    ];
    if (point.alternate.length) row.push(point.alternate.join(";"));
    rows.push(row);
  }
}

const index = {
  attribution: "© OpenStreetMap contributors, via Geofabrik",
  license: "https://opendatacommons.org/licenses/odbl/1-0/",
  source: "https://download.geofabrik.de/africa/zimbabwe.html",
  asOf,
  kinds,
  regions: provinces.map((p) => p.name),
  cities,
  rows,
};
await mkdir("public/places", { recursive: true });
await writeFile("public/places/zw.json", JSON.stringify(index) + "\n");
console.log(asOf, Object.fromEntries(kinds.map((kind, i) => [kind, rows.filter((r) => r[1] === i).length])));
