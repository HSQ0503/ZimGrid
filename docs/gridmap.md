# Zimbabwe transmission map

The [local map](../public/gridmap/zimbabwe.json) shows generalized overhead line routes with voltage tags in the [Geofabrik Zimbabwe extract](https://download.geofabrik.de/africa/zimbabwe.html) of OpenStreetMap. The map date comes from the extract's replication timestamp. It says when the extract was current. Individual edits and field observations can be older.

**The map cannot establish a household connection or power status.** It has no feeder assignments, distribution coverage, switch state, outage observations or equipment inventory. The location marker is approximate. A blank area may have unrecorded lines or lines without usable voltage tags. The app reads this small file locally and sends no search or marker data to a map provider.

## What the map contains

- The script reads only `power=line` ways with a single numeric voltage in volts. It skips construction and disused ways. Voltage groups are 66–110, 132–220 and 330–400 kV. A way without usable voltage data is omitted.
- Coordinates are projected to a local equirectangular grid in approximate kilometres. The origin is 25° E, 15.5° S. East is positive x, south is positive y, and 19° S is the standard parallel.
- Each input way stays separate. The script cuts at out-of-country nodes, simplifies the remaining shapes with a 1.15 km tolerance and rounds to a 2 km grid. The map clips the result to the national outline. Short stretches may disappear, lines can appear to touch and cross-border lines may stop short of the border. Neither proximity nor an intersection implies electrical connectivity.
- The same grid is used for selected OpenStreetMap town centres and the user marker. Labels are thinned to fit the screen. A maximum zoom of four times the national view keeps the presentation regional.
- The [ZETDC contact region](https://www.zetdc.co.zw/?page_id=5742) selector highlights only named towns with direct matches in the [local service directory](../src/service-areas/directory.ts). The count refers to this map's town sample. The selector leaves all electrical routes unchanged and never assigns towns by proximity or draws electricity service boundaries.
- The public file stores the projected shapes as SVG path strings. `country` and `lake` are polygons. `provinces` and `lines` are collections of independent polylines, with a new `M` for each part. `towns` contains a name and projected x/y pair per town.

## Sources and reuse

Line geometry and towns are © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), distributed by Geofabrik. The derived [map database](../public/gridmap/zimbabwe.json) is available under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Its open-data attribution and download links remain visible on the map.

Zimbabwe's national and provincial boundaries and Lake Kariba come from [Natural Earth 1:10m, release 5.1.2](https://github.com/nvkelso/natural-earth-vector/tree/v5.1.2/geojson) under its [public-domain terms](https://www.naturalearthdata.com/about/terms-of-use/). The build reads the countries, admin-1 boundary lines and lakes layers. These outlines are for geographic orientation.

## Refresh the map

The first build used the [11 December 2026 extract](https://download.geofabrik.de/africa/zimbabwe/zimbabwe-261211.osm.pbf), SHA-256 `4bfab474c04295116724ff972aae5252a1c3f5e358b296952a72591a50f3a20b`. Geofabrik rotates dated extracts. For a refresh, run the following in PowerShell from the repo root with the project's npm dependencies installed. The PBF parser is an offline import tool and is separate from application dependencies.

```powershell
$tools = Join-Path $env:TEMP "zimgrid-geo"
$file = Join-Path $env:TEMP "zimgrid-zimbabwe.osm.pbf"
curl.exe -fL "https://download.geofabrik.de/africa/zimbabwe-latest.osm.pbf" -o $file
npm.cmd install --prefix $tools --no-audit --no-fund --ignore-scripts osm-pbf-parser-node@1.1.4
npm.cmd exec -- tsx scripts/gridmap.ts $file $tools
npm.cmd exec -- tsx --test tests/gridmap.test.ts
```

Check the date, town labels, three voltage groups and national extent before publishing. Do not fill missing segments by connecting towns or use the map to assign an address to a circuit.
