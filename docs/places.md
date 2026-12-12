# Zimbabwe place search

ZimGrid searches a [local place index](../public/places/zw.json). At first use, `loadPlaces()` fetches the same static file for every visitor, with credentials and referrer omitted. Once loaded, `findPlaces(index, query)` needs no network access. It returns up to eight named candidates without saving or transmitting the query. The loaded index lives in memory for the page session.

## Source and coverage

[© OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/), via [Geofabrik](https://download.geofabrik.de/africa/zimbabwe.html). The [derived data notice](../public/places/LICENSE.txt) accompanies the index. Keep the map credit visible and offer the database for download at `/places/zw.json`.

The 11 December 2026 extract has a replication time of 21:21:20 UTC. After filtering, the index includes 8 cities, 89 towns, 256 suburbs, neighbourhoods and quarters, 555 villages and hamlets, and 6,876 street groups across all ten mapped provinces. The file is 299,404 bytes or about 83 KB with gzip compression. OpenStreetMap coverage varies by area. Missing features do not indicate missing electricity service.

## How a match works

- The builder filters named place nodes, mapped areas, a reviewed selection of residential areas and named public road classes. It ignores building addresses and house numbers. A point must fall in a mapped Zimbabwe province. This removes neighbouring towns included in the source extract.
- For a named area the builder uses its mapped place point or the mean of its outline vertices. It merges nearby like-named places within two kilometres. It groups road segments of the same name within eight kilometres of the first segment in the same province and nearby-town context. A representative road vertex near the group centre supplies an approximate location. Coordinates are rounded to 0.001 degrees.
- `city` is the nearest mapped city or town within 20 km in the same province, where available. It is a label for orientation only. A suburb of Harare can be closer to Epworth than to central Harare. A province boundary cannot identify an electricity supply area.
- Queries tolerate case, punctuation, common abbreviations, and a leading house number. The search recognises city names at either end, prefers a named suburb in a full address and presents alternatives for repeated names. If a street is absent and the city is recognised, the result can be the city alone. Use the returned name and kind when showing a result. Ask the resident to confirm the place.
- The index contains no service-area boundaries, feeder assignments, outage schedules, forecasts or live observations. Never infer household power status from a match. Match public notice areas separately using explicit names and dates.

## Regeneration

Use Node 22 and npm. Run from the repository root. The pinned PBF parser is an offline build tool installed in a separate temporary directory. It is deprecated upstream and is excluded from the app dependencies. Use a trusted Geofabrik extract. The [dated file](https://download.geofabrik.de/africa/zimbabwe/zimbabwe-261211.osm.pbf) may rotate off the server. The [latest extract](https://download.geofabrik.de/africa/zimbabwe-latest.osm.pbf) is suitable for an update.

```powershell
$tools = Join-Path $env:TEMP "zimgrid-geo"
$pbf = Join-Path $env:TEMP "zimgrid-zimbabwe.osm.pbf"
New-Item -ItemType Directory -Path $tools -Force | Out-Null
npm.cmd --prefix $tools install --ignore-scripts --no-audit --no-fund --no-save --no-package-lock osm-pbf-parser-node@1.1.4
if (!(Test-Path -LiteralPath $pbf)) {
  curl.exe -fsSL --proto '=https' 'https://download.geofabrik.de/africa/zimbabwe/zimbabwe-261211.osm.pbf' -o $pbf
}
$expected = '4BFAB474C04295116724FF972AAE5252A1C3F5E358B296952A72591A50F3A20B'
if ((Get-FileHash -LiteralPath $pbf -Algorithm SHA256).Hash -ne $expected) { throw 'Check extract version' }
node scripts/places-build.mjs $pbf $tools
node --import tsx --test tests/places.test.ts
```

For a newer extract, choose a new path, verify its published checksum, update the hash and source timestamp, and inspect coverage and ambiguous names before publishing. The checked-in extract's MD5 matched Geofabrik's published value, `e6d8dcec2b458a04fbf3c5dd1e7a4812`.

Each row contains the name, kind index, latitude and longitude in thousandths of a degree, province index, nearby-town index (−1 if absent), and optional semicolon-separated alternative names from OpenStreetMap. The source data stays separate from resident searches.
