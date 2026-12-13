import { io } from "next/cache";
import { Suspense } from "react";
import News from "@/components/News";
import { Reload } from "@/components/Readings";
import GridIcon from "@/components/GridIcon";
import GridSections from "@/components/GridSections";
import OverviewCharts from "@/components/OverviewCharts";
import { recentSeries } from "@/lib/lake";
import { articles, briefingContext, storedBriefing } from "@/server/news";
import { recentForecasts } from "@/server/forecast";
import { latest, type Row } from "@/server/store";
import { freshness, generation, lakeHistory, optional } from "@/server/grid";
import { age, day, fmt, stamp, olderThan } from "@/lib/time";
import type { Forecast } from "@/model";
import styles from "./dashboard.module.css";
import { pageMetadata } from "@/lib/site";
import PageSchema from "@/components/PageSchema";

export const metadata = pageMetadata("/");

type Generation = ReturnType<typeof generation>;
type History = Awaited<ReturnType<typeof lakeHistory>>;

function exportForecast(forecast: Forecast) {
  const fields = [
    "issued_utc",
    "target_utc",
    "estimated_demand_mw",
    "estimated_domestic_supply_mw",
    "estimated_shortfall_before_imports_mw",
    "supply_source",
    "supply_observed_utc",
    "supply_collected_utc",
  ];
  const source = forecast.inputs.generation;
  const lines = forecast.hours.map((h) => [
    forecast.issuedAt,
    h.targetAt,
    h.demandMw,
    h.supplyMw,
    h.shortfallMw,
    source?.source,
    source?.observedAt,
    source?.collectedAt,
  ]);
  const csv = [fields, ...lines].map((row) => row.join(",")).join("\r\n");
  return "data:text/csv;charset=utf-8," + encodeURIComponent(csv);
}

function Header({ weather, forecast }: { weather?: Row; forecast?: Forecast }) {
  const icon =
    weather?.metrics.radiationWm2 === 0
      ? "moon"
      : Number(weather?.metrics.cloudPct) > 30
        ? "cloudSun"
        : "sun";
  return (
    <>
      <div className={styles.heading} id="overview">
        <h1>Zimbabwe’s electricity grid</h1>
        <div className={styles.meta}>
          <span>{day(new Date().toISOString())} · CAT</span>
          {weather?.observed_at ? (
            <a
              href="https://open-meteo.com/"
              aria-label={
                "Harare weather estimate from Open-Meteo · " +
                weather.metrics.temperatureC +
                "°C · " +
                age(weather.observed_at)
              }
              title={"Open-Meteo · " + stamp(weather.observed_at)}
            >
              <GridIcon name={icon} size={16} /> Harare · est. {weather.metrics.temperatureC}°C ·{" "}
              {age(weather.observed_at)}
            </a>
          ) : (
            <span>Harare weather unavailable</span>
          )}
        </div>
        <div className={styles.actions}>
          <Reload />
          {forecast && (
            <a
              className="action"
              href={exportForecast(forecast)}
              download={"zimgrid-outlook-" + forecast.issuedAt.slice(0, 13) + ".csv"}
              aria-label="Export 24-hour outlook as CSV"
              title="Export 24-hour outlook as CSV"
            >
              <GridIcon name="download" size={16} />
              <span>Export outlook</span>
            </a>
          )}
        </div>
      </div>
      <GridSections />
    </>
  );
}

function sourceData(g: Generation) {
  if (!g) return null;
  const row = g.row;
  return {
    mw: g.mw,
    output: g.output,
    url: row.url,
    label: row.source_id.toUpperCase() + " · " + (row.published_at ? day(row.published_at) : "Undated"),
    age: row.published_at
      ? "Published " + age(row.published_at)
      : (olderThan(row.collected_at, 2) ? "Overdue · " : "") + "Fetched " + age(row.collected_at),
  };
}

const stations = [
  ["Kariba", "Kariba South"],
  ["Hwange", "Hwange 1–6"],
  ["Hwange 7&8", "Hwange 7 & 8"],
  ["IPPs", "Independent producers"],
] as const;

function Stations({ grid, other }: { grid: Generation; other: Generation }) {
  const differences = ["Kariba", "Hwange", "IPPs"].map((name) => {
    const zpc = grid && grid.output[name] + (name === "Hwange" ? grid.output["Hwange 7&8"] : 0);
    const zesa = other && other.output[name];
    return { name, diff: zpc !== null && zesa !== null ? zpc - zesa : null };
  });
  const largest = differences.reduce((a, b) => (Math.abs(a.diff ?? 0) > Math.abs(b.diff ?? 0) ? a : b));
  return (
    <section id="generation" className={"panel " + styles.stations}>
      <div className="between">
        <h2>Generation by station</h2>
        <span className="unit">MW</span>
      </div>
      <table>
        <caption className="sr-only">Domestic generation reported in megawatts</caption>
        <thead>
          <tr>
            <th scope="col">Power station</th>
            {[grid, other].map((g, i) => {
              const name = i === 0 ? "ZPC" : "ZESA";
              if (!g)
                return (
                  <th key={name} scope="col">
                    {name}
                    <small>No data</small>
                  </th>
                );
              const publication = g.row.published_at;
              return (
                <th key={name} scope="col">
                  <a href={g.row.url} title={freshness(g.row)} aria-label={name + " · " + freshness(g.row)}>
                    <span>
                      {name} <GridIcon name="external" size={13} />
                    </span>
                    <small>{publication ? day(publication) : "Undated"}</small>
                  </a>
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {stations.map(([name, label]) => (
            <tr key={name}>
              <th scope="row">{label}</th>
              <td>{grid ? fmt(grid.output[name]) : "—"}</td>
              {name !== "Hwange 7&8" && (
                <td rowSpan={name === "Hwange" ? 2 : 1}>
                  {other ? fmt(other.output[name]) : "—"}
                  {name === "Hwange" && other && <small>combined</small>}
                </td>
              )}
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr>
            <th>Total reported</th>
            <td>{grid ? fmt(grid.mw) : "—"}</td>
            <td>{other ? fmt(other.mw) : "—"}</td>
          </tr>
        </tfoot>
      </table>
      <div className={styles.dates}>
        {grid && <span>ZPC fetched {age(grid.row.collected_at)}</span>}
        {other?.row.published_at && (
          <span title={stamp(other.row.published_at)}>ZESA published {age(other.row.published_at)}</span>
        )}
        {other && olderThan(other.row.collected_at, 2) && <span className="amber">ZESA check overdue</span>}
      </div>
      {!!largest.diff && (
        <aside className={styles.disagreement}>
          <GridIcon name="warning" size={16} />
          <p>
            <strong>
              {largest.name} differs by {fmt(Math.abs(largest.diff))} MW.
            </strong>{" "}
            The reports cover different or unknown times. This difference doesn’t establish a change in
            supply.
          </p>
        </aside>
      )}
    </section>
  );
}

function Conditions({ rows }: { rows: Row[] }) {
  const flow = rows.find((r) => r.entity === "Victoria Falls");
  const discharge = rows.find((r) => r.kind === "discharge");
  const readings = [
    [flow, "Victoria Falls river flow", "flowM3s"],
    [discharge, "Turbine discharge", "turbineM3s"],
    [discharge, "Spillage", "spillageM3s"],
  ] as const;
  return (
    <section id="flows" className={"panel " + styles.flows}>
      <h2>Water flows</h2>
      {readings.map(([row, label, key]) => (
        <div key={label}>
          <div className="between">
            <span>{label}</span>
            <b>
              {typeof row?.metrics[key] === "number" ? fmt(Number(row.metrics[key])) + " m³/s" : "No data"}
            </b>
          </div>
          {row && (
            <p className="sub">
              <a href={row.url}>
                ZRA <GridIcon name="external" size={12} />
              </a>{" "}
              · {freshness(row)}
            </p>
          )}
        </div>
      ))}
      <p className="sub">Victoria Falls is upstream. Discharge and spillage cover Zambia and Zimbabwe.</p>
    </section>
  );
}

async function Updates({ rows, history, forecast }: { rows: Row[]; history: History; forecast?: Forecast }) {
  const items = await optional(articles());
  const { id } = briefingContext(rows, history, items ?? [], forecast, new Date().toISOString());
  const brief = items && (await optional(storedBriefing(id)));
  return <News items={items} brief={brief ?? null} />;
}

async function Dashboard() {
  await io();
  const [data, history, forecasts] = await Promise.all([
    optional(latest()),
    optional(lakeHistory()),
    optional(recentForecasts(1)),
  ]);
  const rows = data ?? [],
    grid = generation(rows, "zpc"),
    other = generation(rows, "zesa");
  const forecast = forecasts?.[0],
    point = history?.at(-1);
  return (
    <>
      <Header weather={rows.find((r) => r.kind === "weather")} forecast={forecast} />
      {!data && (
        <p role="alert" className="warning">
          The data service is unavailable. Please try again shortly.
        </p>
      )}
      <OverviewCharts
        key={forecast?.issuedAt}
        current={sourceData(grid)}
        alternative={sourceData(other)}
        history={recentSeries(history ?? [])}
        lake={
          point
            ? { level: point.level, storage: point.storage, age: day(point.date) + " · " + age(point.date) }
            : null
        }
        hours={forecast?.hours ?? []}
        forecastAge={
          forecast ? (olderThan(forecast.issuedAt, 2) ? "Archived " : "Issued ") + age(forecast.issuedAt) : ""
        }
      />
      <div className={styles.dashboard}>
        <Stations grid={grid} other={other} />
        <Conditions rows={rows} />
        <Suspense fallback={<p className="panel sub">Checking notices…</p>}>
          <Updates rows={rows} history={history ?? []} forecast={forecast} />
        </Suspense>
      </div>
    </>
  );
}
export default function Home() {
  return (
    <>
      <PageSchema path="/" />
      <Suspense fallback={<p className="empty">Checking the latest readings…</p>}>
        <Dashboard />
      </Suspense>
    </>
  );
}
