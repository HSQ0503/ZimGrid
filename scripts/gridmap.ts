import { createReadStream } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import type { Transform } from "node:stream";
import { bandFor, coarse, project, type Band, type Point } from "../src/components/gridmap/geometry";

type Feature = {
  properties: Record<string, string | null>;
  geometry:
    | { type: "LineString"; coordinates: Point[] }
    | { type: "Polygon" | "MultiLineString"; coordinates: Point[][] };
};
type Entity = {
  type?: "node" | "way" | "relation";
  id: number;
  lat: number;
  lon: number;
  refs: number[];
  tags?: Record<string, string>;
  osmosis_replication_timestamp?: number;
};
type Reader = new (options: { withTags: boolean }) => Transform;
type Town = { name: string; point: Point };

const base = "https://raw.githubusercontent.com/nvkelso/natural-earth-vector/v5.1.2/geojson/ne_10m_";
const selectedTowns = [
  "Harare",
  "Bulawayo",
  "Mutare",
  "Gweru",
  "Masvingo",
  "Hwange",
  "Kariba",
  "Beitbridge",
  "Victoria Falls",
  "Chinhoyi",
  "Marondera",
  "Kwekwe",
  "Chiredzi",
  "Gwanda",
  "Kadoma",
  "Bindura",
  "Zvishavane",
  "Chipinge",
  "Lupane",
  "Binga",
  "Mutoko",
  "Plumtree",
  "Gokwe",
  "Rusape",
  "Chivhu",
  "Karoi",
  "Nyanga",
  "Chirundu",
  "Shurugwi",
  "Mount Darwin",
  "Chitungwiza",
];

async function geographicLayer(name: string, include: (feature: Feature) => boolean) {
  const response = await fetch(base + name + ".geojson", { signal: AbortSignal.timeout(60000) });
  if (!response.ok) throw new Error(name + " returned HTTP " + response.status);
  const data: { features: Feature[] } = await response.json();
  const lines = data.features
    .filter(include)
    .flatMap(({ geometry }) =>
      geometry.type === "LineString" ? [geometry.coordinates] : geometry.coordinates,
    );
  if (lines.length === 0) throw new Error("Missing geographic layer " + name);
  return lines.map((line) => line.map(([lon, lat]) => project(lon, lat)));
}

function distanceSquared([x, y]: Point, [a, b]: Point, [c, d]: Point) {
  const length = (c - a) ** 2 + (d - b) ** 2;
  const t = length ? Math.min(1, Math.max(0, ((x - a) * (c - a) + (y - b) * (d - b)) / length)) : 0;
  return (x - a - t * (c - a)) ** 2 + (y - b - t * (d - b)) ** 2;
}

function simplify(points: Point[], tolerance: number): Point[] {
  const a = points[0],
    b = points[points.length - 1];
  let split = 0;
  let max = tolerance ** 2;
  for (let i = 1; i < points.length - 1; i++) {
    const d = distanceSquared(points[i], a, b);
    if (d > max) {
      split = i;
      max = d;
    }
  }
  if (!split) return [a, b];
  return [
    ...simplify(points.slice(0, split + 1), tolerance).slice(0, -1),
    ...simplify(points.slice(split), tolerance),
  ];
}

function inside([x, y]: Point, ring: Point[]) {
  let yes = false;
  let [a, b] = ring[ring.length - 1];
  for (const [c, d] of ring) {
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) yes = !yes;
    a = c;
    b = d;
  }
  return yes;
}

function path(line: Point[], voltage = false) {
  if (line.length < 2) return "";
  const points = simplify(line, voltage ? 1.15 : 0.95)
    .map((p) => (voltage ? coarse(p) : p.map(Math.round)).join(","))
    .filter((value, i, all) => value !== all[i - 1]);
  if (points.length < 2) return "";
  return "M" + points.join("L");
}

async function collect(file: string, parser: Reader, ring: Point[]) {
  const towns: Town[] = [];
  const routes: { group: Band; refs: number[] }[] = [];
  const required = new Set<number>();
  let asOf = "";
  async function scan(withTags: boolean, visit: (item: Entity) => void) {
    const stream = new parser({ withTags });
    const input = createReadStream(file);
    input.on("error", (error) => stream.destroy(error));
    input.pipe(stream);
    for await (const batch of stream) {
      for (const item of batch as Entity[]) visit(item);
    }
  }
  await scan(true, (item) => {
    if (item.osmosis_replication_timestamp) {
      asOf = new Date(item.osmosis_replication_timestamp * 1000).toISOString();
    }
    const tags = item.tags;
    if (!tags) return;
    if (item.type === "node" && ["city", "town"].includes(tags.place) && selectedTowns.includes(tags.name)) {
      const point = project(item.lon, item.lat);
      if (inside(point, ring) && !towns.some((town) => town.name === tags.name)) {
        towns.push({ name: tags.name, point: coarse(point) });
      }
    }
    if (item.type !== "way" || tags.power !== "line" || tags.disused === "yes" || tags.construction) return;
    const group = bandFor(tags.voltage);
    if (!group) return;
    routes.push({ group, refs: item.refs });
    for (const ref of item.refs) required.add(ref);
  });
  // Only retain coordinates needed to reconstruct the included line geometries.
  const nodes = new Map<number, Point>();
  await scan(false, (item) => {
    if (item.type === "node" && required.has(item.id)) nodes.set(item.id, project(item.lon, item.lat));
  });
  if (nodes.size !== required.size) throw new Error("Incomplete reference set, keeping existing map");

  const lines: Record<Band, string> = { high: "", middle: "", lower: "" };
  for (const { group, refs } of routes) {
    let part: Point[] = [];
    for (const ref of refs) {
      const point = nodes.get(ref)!;
      if (inside(point, ring)) part.push(point);
      else if (part.length) {
        lines[group] += path(part, true);
        part = [];
      }
    }
    lines[group] += path(part, true);
  }
  towns.sort((a, b) => selectedTowns.indexOf(a.name) - selectedTowns.indexOf(b.name));
  if (!asOf || towns.length < 10 || Object.values(lines).some((d) => d.length < 50)) {
    throw new Error("Incomplete source, keeping existing map");
  }
  return { asOf, towns, lines };
}

async function main() {
  const [, , file, tools] = process.argv;
  if (!file || !tools) throw new Error("Pass a Zimbabwe .osm.pbf file and the offline npm tools directory");
  const modulePath = resolve(tools, "node_modules/osm-pbf-parser-node/parser.js");
  const { OSMTransform }: { OSMTransform: Reader } = await import(pathToFileURL(modulePath).href);
  const [country, provinces, lakes] = await Promise.all([
    geographicLayer("admin_0_countries", (f) => f.properties.ADM0_A3 === "ZWE"),
    geographicLayer("admin_1_states_provinces_lines", (f) => f.properties.ADM0_A3 === "ZWE"),
    geographicLayer("lakes", (f) => f.properties.name === "Lake Kariba"),
  ]);
  const ring = country[0];
  const network = await collect(file, OSMTransform, simplify(ring, 0.3));
  const data = {
    credit: "© OpenStreetMap contributors via Geofabrik Zimbabwe. Geography from Natural Earth v5.1.2.",
    license: "https://opendatacommons.org/licenses/odbl/1-0/",
    projection: "SVG km from 25 E, 15.5 S. Equirectangular, 19 S standard parallel. Generalized geometry.",
    country: path(ring) + "Z",
    provinces: provinces.map((line) => path(line)).join(""),
    lake: path(lakes[0]) + "Z",
    ...network,
  };
  await mkdir("public/gridmap", { recursive: true });
  await writeFile("public/gridmap/zimbabwe.json", JSON.stringify(data) + "\n");
  console.log(network.asOf, network.towns.length, "towns,", JSON.stringify(data).length, "characters");
}

main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
