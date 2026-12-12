import Link from "next/link";
import { io } from "next/cache";
import { Suspense } from "react";
import { ArrowUpRight, ArrowDownRight, SunMedium, CloudSun, Moon, TriangleAlert } from "lucide-react";
import News from "@/components/News";
import { Metric, Reload } from "@/components/Readings";
import GenerationMix from "@/components/GenerationMix";
import LakePlot, { recentSeries } from "@/components/LakePlot";
import Curve from "./outlook/Curve";
import { articles, briefingContext, storedBriefing } from "@/server/news";
import { recentForecasts } from "@/server/forecast";
import { latest, type Row } from "@/server/store";
import { freshness, generation, lakeHistory, optional } from "@/server/grid";
import { age, day, fmt, stamp, olderThan } from "@/lib/time";
import type { Forecast } from "@/model";
import styles from "./dashboard.module.css";

type Generation = ReturnType<typeof generation>;
type History = Awaited<ReturnType<typeof lakeHistory>>;

function Header({ weather }: { weather?: Row }) {
  const WeatherIcon =
    weather?.metrics.radiationWm2 === 0
      ? Moon
      : Number(weather?.metrics.cloudPct) > 30
        ? CloudSun
        : SunMedium;
  return (
    <div className={styles.heading}>
      <div className={styles.title}>
        <h1>National grid</h1>
        <span>{day(new Date().toISOString())}</span>
      </div>
      {weather?.observed_at ? (
        <a
          href="https://open-meteo.com/"
          className={styles.weather}
          title={"Open-Meteo · " + stamp(weather.observed_at)}
        >
          <WeatherIcon size={17} strokeWidth={1.65} aria-hidden />
          <span>Harare · est. {weather.metrics.temperatureC}°C</span>
          <small>Open-Meteo · {age(weather.observed_at)}</small>
        </a>
      ) : (
        <span className="sub">Harare weather unavailable</span>
      )}
      <Reload />
    </div>
  );
}

function Balance({ forecast }: { forecast?: Forecast }) {
  return (
    <section className={"panel " + styles.balance}>
      <div className="between">
        <h2>Supply and demand</h2>
        <Link href="/outlook" className={styles.link} prefetch={false}>
          24-hour outlook <ArrowUpRight size={15} />
        </Link>
      </div>
      {forecast ? (
        <>
          <Curve key={forecast.issuedAt} hours={forecast.hours} summary />
          <div className={styles.source}>
            <span>Estimates before imports</span>
            <span
              className={olderThan(forecast.issuedAt, 2) ? "amber" : undefined}
              title={stamp(forecast.issuedAt)}
            >
              {olderThan(forecast.issuedAt, 2) ? "Archived" : "Issued"} {age(forecast.issuedAt)}
            </span>
          </div>
        </>
      ) : (
        <p className="empty">No hourly estimates available.</p>
      )}
    </section>
  );
}

function Output({ grid }: { grid: Generation }) {
  return (
    <section className={"panel " + styles.output}>
      <div className="between">
        <h2>Domestic generation</h2>
        {grid && (
          <a className={styles.link} href={grid.row.url}>
            ZPC <ArrowUpRight size={15} />
          </a>
        )}
      </div>
      {grid ? (
        <>
          <GenerationMix outputs={grid.output} total={grid.mw} />
          <div className={styles.source}>
            <span className="amber">ZPC reading undated</span>
            <span title={stamp(grid.row.collected_at)}>
              {olderThan(grid.row.collected_at, 2) ? "Overdue · " : ""}Fetched {age(grid.row.collected_at)}
            </span>
          </div>
        </>
      ) : (
        <p className="empty">No ZPC data available.</p>
      )}
    </section>
  );
}

function Reservoir({ history, lake }: { history: History; lake?: Row }) {
  const series = recentSeries(history);
  const change = series.length > 1 ? series.at(-1)!.level - series[0].level : null;
  return (
    <section className={"panel " + styles.lake}>
      <div className="between">
        <h2>Lake Kariba</h2>
        <Link href="/kariba" prefetch={false} className={styles.link}>
          Explore dam <ArrowUpRight size={15} />
        </Link>
      </div>
      {lake ? (
        <>
          <div className={styles.level}>
            <p>
              <Metric value={Number(lake.metrics.elevationM).toFixed(2)} /> <small>m</small>
            </p>
            {change !== null && (
              <span>
                {change < 0 ? <ArrowDownRight size={16} /> : change > 0 ? <ArrowUpRight size={16} /> : null}
                {Math.abs(change).toFixed(2)} m
              </span>
            )}
          </div>
          <LakePlot series={series} />
          <div className={styles.storage}>
            <span>Usable storage</span>
            <b>{lake.metrics.storagePct}%</b>
          </div>
          <div className={styles.source}>
            <a href={lake.url}>
              ZRA <ArrowUpRight size={14} />
            </a>
            <span>{freshness(lake)}</span>
          </div>
        </>
      ) : (
        <p className="empty">No lake reading available.</p>
      )}
    </section>
  );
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
    <section className={"panel " + styles.stations}>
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
                      {name} <ArrowUpRight size={13} />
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
          <TriangleAlert size={16} strokeWidth={1.8} />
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
    <section className={"panel " + styles.flows}>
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
              <a href={row.url}>ZRA ↗</a> · {freshness(row)}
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
  return (
    <>
      <Header weather={rows.find((r) => r.kind === "weather")} />
      {!data && (
        <p role="alert" className="warning">
          The data service is unavailable. Please try again shortly.
        </p>
      )}
      <div className={styles.dashboard}>
        <Balance forecast={forecasts?.[0]} />
        <Output grid={grid} />
        <div className={styles.left}>
          <Stations grid={grid} other={other} />
          <Suspense fallback={<p className="panel sub">Checking notices…</p>}>
            <Updates rows={rows} history={history ?? []} forecast={forecasts?.[0]} />
          </Suspense>
        </div>
        <div className={styles.right}>
          <Reservoir lake={rows.find((r) => r.kind === "lake")} history={history ?? []} />
          <Conditions rows={rows} />
        </div>
      </div>
    </>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<p className="empty">Checking the latest readings…</p>}>
      <Dashboard />
    </Suspense>
  );
}
