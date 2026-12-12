import { localities, regionPages, towns, type Entry, type Region } from "./directory";

const base = "https://www.zetdc.co.zw/";
const directoryUrl =
  base + "wp-content/uploads/2023/10/Customer-Complaint-or-Compliment-Handling-Procedure.pdf";

export const utilityLinks = {
  app: "https://play.google.com/store/apps/details?id=com.zetdc.outages",
  reportFault: "https://www.zesaholdings.co.zw/Selfservice",
  trackFault: "https://zums.zetdc.co.zw/selfservice-web/#/customerService/progressTracking",
  notices: base + "?page_id=4768",
  contacts: base + "?page_id=4487",
  centres: base + "?page_id=4767",
  regions: base + "?page_id=5742",
} as const;

export const contactCentre = {
  phone: "704",
  alternate: "08688003485",
  whatsapp: "+263715519387",
  email: "contactcentre@zetdc.co.zw",
} as const;

export type ServiceArea = {
  basis: "town" | "locality" | "nearby";
  town: string;
  locality: string | null;
  region: Region;
  district: string | null;
  centre: string | null;
  sourceUrl: string;
  regionUrl: string;
  checkedOn: string;
};

function normalise(name: string) {
  return name
    .trim()
    .toLowerCase()
    .replace(/^mt\.?\s+/, "mount ")
    .replace(/[\s.'’-]+/g, "");
}

function lookup(rows: readonly Entry[], name: string) {
  const key = normalise(name);
  for (const row of rows) {
    const match = row[4].find((candidate) => normalise(candidate) === key);
    if (match) return { row, match };
  }
  return null;
}

// The input is a settlement name, never a street address or coordinates.
// A missing locality match leaves the result at town precision.
export function serviceArea(town: string | null, suburb?: string | null): ServiceArea | null {
  if (!town) return null;
  const settlement = lookup(towns, town);
  if (!settlement) return null;
  const local = suburb ? lookup(localities[settlement.match] ?? [], suburb) : null;
  const [page, region, district, centre] = (local ?? settlement).row;
  return {
    basis: local ? "locality" : "town",
    town: settlement.match,
    locality: local?.match ?? null,
    region,
    district,
    centre,
    sourceUrl: directoryUrl + "#page=" + page,
    regionUrl: base + "?page_id=" + regionPages[region],
    checkedOn: "2026-12-12",
  };
}

type Place = {
  name: string;
  kind: string;
  city: string | null;
  region: string | null;
};

export function serviceAreaForPlace(place: Place): ServiceArea | null {
  if (place.kind === "city" || place.kind === "town") return serviceArea(place.name);

  const isNeighbourhood = ["suburb", "neighbourhood", "quarter"].includes(place.kind);
  if (isNeighbourhood) {
    // Near city edges the closest town can differ from the directory's city.
    // Use a metropolitan province only to scope a named locality match.
    const province = place.region
      ?.trim()
      .replace(/\s+province$/i, "")
      .toLowerCase();
    const metro = province === "harare" || province === "bulawayo" ? province : null;
    const listing = serviceArea(metro ?? place.city, place.name);
    if (listing?.locality) return listing;
  }

  // The offline gazetteer supplies a nearby town for context. A road's name,
  // a rural place or proximity alone cannot identify its service counter.
  if (!isNeighbourhood && place.kind !== "street") return null;
  const nearby = serviceArea(place.city);
  return nearby && { ...nearby, basis: "nearby", district: null, centre: null };
}
