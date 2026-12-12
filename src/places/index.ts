export type Place = {
  name: string;
  kind: "city" | "town" | "suburb" | "neighbourhood" | "quarter" | "village" | "hamlet" | "street";
  lat: number;
  lon: number;
  city: string | null;
  region: string | null;
};

type FileData = {
  asOf: string;
  kinds: Place["kind"][];
  regions: string[];
  cities: string[];
  rows: [string, number, number, number, number, number, string?][];
};

type Entry = { place: Place; names: string[]; city: string; region: string };
export type PlaceIndex = { asOf: string; records: Entry[]; cities: string[]; localities: Set<string> };

const abbreviations = new Map(
  Object.entries({
    rd: "road",
    str: "st",
    street: "st",
    saint: "st",
    ave: "avenue",
    av: "avenue",
    ln: "lane",
    dr: "drive",
    cres: "crescent",
    cl: "close",
    hwy: "highway",
    blvd: "boulevard",
    mt: "mount",
    byo: "bulawayo",
    hre: "harare",
    vic: "victoria",
  }),
);

function normalize(value: string) {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}|['’]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\b[a-z]+\b/g, (word) => abbreviations.get(word) ?? word);
}

export function preparePlaces(data: FileData): PlaceIndex {
  const cities = data.cities.map(normalize);
  const regions = data.regions.map((region) => normalize(region).replace(/ province$/, ""));
  const records = data.rows.map(([name, kind, lat, lon, region, city, alternate]) => ({
    place: {
      name,
      kind: data.kinds[kind],
      lat: lat / 1000,
      lon: lon / 1000,
      region: data.regions[region] ?? null,
      city: data.cities[city] ?? null,
    },
    names: [name, ...(alternate?.split(";") ?? [])].map(normalize).filter((label) => label.length > 1),
    city: cities[city] ?? "",
    region: regions[region],
  }));
  const localities = new Set(records.flatMap((entry) => (entry.place.kind === "street" ? [] : entry.names)));
  return { asOf: data.asOf, records, cities: cities.sort((a, b) => b.length - a.length), localities };
}

let pending: Promise<PlaceIndex> | undefined;

// No address or selection is needed for this fixed, same-origin asset request.
export function loadPlaces(): Promise<PlaceIndex> {
  pending ??= fetch("/places/zw.json", { referrerPolicy: "no-referrer", credentials: "omit" })
    .then(async (response) => {
      if (!response.ok) throw new Error("Place index unavailable");
      return preparePlaces(await response.json());
    })
    .catch((error) => {
      pending = undefined;
      throw error;
    });
  return pending;
}

const streetSuffix =
  /^ (?:road|st|avenue|way|crescent|drive|close|lane|highway|boulevard|place|terrace|court)\b/;

function rank(entry: Entry, query: string, city: string) {
  const { kind } = entry.place;
  const settlement = kind === "city" || kind === "town";
  if (city && settlement && entry.names.includes(city)) return 5;
  if (city && entry.city !== city && entry.region !== city) return 0;

  const street = kind === "street";
  const area = !street && !settlement;
  const context = city && entry.city === city ? 10 : 0;
  const padded = " " + query + " ";
  let best = 0;
  for (const name of entry.names) {
    const at = padded.indexOf(" " + name + " ");
    let score = 0;
    if (name === query || (area && name.includes(" ") && name.replaceAll(" ", "") === query)) {
      score = 500 + (settlement ? 40 : area ? 30 : 0);
    } else if (at !== -1 && name.length >= 3) {
      // "Borrowdale Road" mentions a suburb name but is not a suburb match.
      const suffix = padded.slice(at + name.length + 1);
      if (!street && streetSuffix.test(suffix)) continue;
      score = (area ? 300 : street ? 210 : 120) + Math.min(name.length, 45);
    } else if (name.startsWith(query)) {
      score = (settlement ? 95 : area ? 80 : 55) - Math.min(name.length - query.length, 30);
    }
    if (score) best = Math.max(best, score + context);
  }
  return best;
}

export function findPlaces(index: PlaceIndex, query: string): Place[] {
  const text = normalize(query.slice(0, 220))
    .replace(/^(?:(?:no|house|plot|stand|lot|flat|unit) )?\d+[a-z]?(?: |$)/, "")
    .replace(/(?:^| )(?:zimbabwe|zw)$/, "");
  if (text.length < 2 || !/\p{L}/u.test(text)) return [];

  const trailing = index.cities.find((name) => text.endsWith(" " + name));
  const leading =
    !trailing &&
    index.cities.find((name) => text.startsWith(name + " ") && !streetSuffix.test(text.slice(name.length)));
  const city = trailing || leading || "";
  const body = trailing ? text.slice(0, -city.length - 1) : leading ? text.slice(city.length + 1) : text;
  const namedLocality = city && index.localities.has(body);
  const ranked: { place: Place; score: number }[] = [];
  for (const entry of index.records) {
    if (namedLocality && entry.place.kind === "street") continue;
    const score = rank(entry, body, city);
    if (score) ranked.push({ place: entry.place, score });
  }
  ranked.sort((a, b) => b.score - a.score);

  const hits: Place[] = [];
  const seen = new Set<string>();
  for (const { place } of ranked) {
    const key = [normalize(place.name), place.city, place.region, place.kind].join("|");
    if (seen.has(key)) continue;
    seen.add(key);
    hits.push(place);
    if (hits.length === 8) break;
  }
  return hits;
}
