# Build now — public data only

Everything here needs no hardware, no partnership and no permission. This is the scope of the website until the items in [later.md](later.md) unblock.

## Data sources

All responded to a plain HTTP request on 2026-12-12. None has been parsed yet, so "reachable" is all that is confirmed.

| Source | URL | What we take | Cadence | Caveat |
|---|---|---|---|---|
| ZRA lake levels | zambezira.org/hydrology/lake-levels | Kariba elevation, usable storage %, turbine discharge, spillage | Daily | Discharge is both countries combined, not Zimbabwe's share |
| ZRA river flows | zambezira.org/hydrology/river-flows | Upstream Zambezi flow | Daily | |
| ZRA press releases | zambezira.org | Annual water allocation (2027: 23 bn m³, down from 36) | Irregular | Manual entry is fine |
| ZPC | zpc.co.zw | MW per station: Kariba, Hwange, Hwange 7&8, IPPs | Unknown | No timestamp on the page |
| ZESA Holdings | zesaholdings.co.zw | Same breakdown, dated | Irregular | Was two months stale and disagreed with ZPC |
| ZETDC | zetdc.co.zw | Load-shedding and maintenance notices | Irregular | Notices only, no outage data |
| Open-Meteo | api.open-meteo.com | Temperature, rain, cloud, solar radiation, wind; archived past forecasts | Hourly | Free API, no key |
| SAPP | sapp.co.zw | Peak demand, capacity, trade volumes | Monthly PDFs | Not hourly |
| Ember, ZIMSTAT, RBZ | — | Historical generation, demand, imports | Annual / quarterly | One-off backfill |
| GloFAS, CHIRPS | Copernicus / UCSB | River discharge forecast, rainfall history | Daily | Only needed for the seasonal Kariba model |

## What we build

1. **Collectors.** One per source. Every reading stores `observed_at`, `published_at` and `collected_at`, plus the raw snapshot. Missing is never stored as zero.
2. **Freshness and disagreement tracking.** Show how old each number is and flag when ZPC and ZESA disagree. This is the first thing that makes us more trustworthy than the official pages.
3. **National dashboard.** Generation by station, Kariba level, data age. The lightweight page that must load on a bad connection.
4. **Kariba page.** Level history, storage, distance to the 475.5 m minimum operating level, 2027 allocation. The 3D view goes here and only here.
5. **Kariba hydrology model.** Water balance plus `P = ηρgQH`, run as wet / central / dry scenarios. Physics, so it works without training data.
6. **Scenario simulator.** Sliders for Kariba, thermal, imports, IPPs and demand, showing the shortfall. Pure client-side maths.
7. **Experimental national shortage outlook.** Supply from the collectors, demand from an assumed daily profile (ZETDC's stated peaks: 08:00–11:00 and 18:00–21:00) scaled to SAPP peak figures. Labelled as an estimate, because demand is not measured.
8. **Forecast log.** Store every forecast before its outcome, from day one, so accuracy can be measured later.

## What this version cannot claim

- No suburb-level "power on / off" prediction. Nothing public says which neighbourhoods are cut.
- No restoration times.
- No live national demand. It is modelled, not measured.

## Stack for this phase

Next.js (App Router) + TypeScript + Tailwind, Supabase Postgres, collectors as scheduled route handlers. Python comes in only when the ML models in [later.md](later.md) do; nothing in this phase needs it.

## Build order

1. ZRA lake-level collector and Supabase schema
2. ZPC and ZESA collectors with freshness checks
3. Open-Meteo collector
4. National dashboard
5. Kariba page and hydrology model
6. Scenario simulator
7. Shortage outlook and forecast log
