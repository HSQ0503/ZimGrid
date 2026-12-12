import Link from "next/link";
import { io } from "next/cache";
import News from "@/components/News";
import { Metric, Reload } from "@/components/Readings";
import { articles, briefingContext, storedBriefing } from "@/server/news";
import { recentForecasts } from "@/server/forecast";
import { Suspense } from "react";
import {
  ArrowUpRight,
  ArrowDownRight,
  SunMedium,
  CloudSun,
  Moon,
  Waves,
  Zap,
  Info,
  Factory,
  Wind,
  Droplets,
  Activity,
  CalendarDays,
} from "lucide-react";
import LakePlot, { recentSeries } from "@/components/LakePlot";
import { latest, type Row } from "@/server/store";
import { freshness, generation, lakeHistory, optional } from "@/server/grid";
import { age, day, fmt, stamp, olderThan } from "@/lib/time";

type Generation = ReturnType<typeof generation>;
const stations = [
  { name: "Kariba", label: "Kariba South", icon: Waves, color: "var(--blue)" },
  { name: "Hwange", label: "Hwange 1–6", icon: Factory, color: "var(--mint)" },
  { name: "Hwange 7&8", label: "Hwange 7 & 8", icon: Factory, color: "#f8c177" },
  { name: "IPPs", label: "Independent producers", icon: Wind, color: "#b39bff" },
];

function Output({ grid }: { grid: Generation }) {
  return (
    <section className="panel output">
      <h2>
        <Zap size={20} className="mint" /> Domestic generation
      </h2>
      {grid ? (
        <>
          <p className="big">
            <Metric value={fmt(grid.mw)} /> <span>MW</span>
          </p>
          <p className="sub">
            ZPC · <strong className="amber">Undated</strong>
          </p>
          <p className="sub" title={stamp(grid.row.collected_at)}>
            Last fetched {age(grid.row.collected_at)}
            {olderThan(grid.row.collected_at, 2) && <strong className="amber"> · Overdue</strong>}
          </p>
          <div className="mix">
            {grid.mw > 0 && (
              <div className="segments">
                {stations.map(
                  ({ name, color }) =>
                    grid.output[name] > 0 && (
                      <span key={name} style={{ background: color, flex: grid.output[name] }} />
                    ),
                )}
              </div>
            )}
            <div className="legend">
              {stations.map(({ name, label, color }) => (
                <span key={name}>
                  <i style={{ background: color }} />
                  {name === "IPPs" ? "IPPs" : label}{" "}
                  <b>{grid.mw ? Math.round((100 * grid.output[name]) / grid.mw) + "%" : "—"}</b>
                </span>
              ))}
            </div>
          </div>
        </>
      ) : (
        <p className="empty">No ZPC data available.</p>
      )}
    </section>
  );
}

function Reservoir({ history, lake }: { history: Awaited<ReturnType<typeof lakeHistory>>; lake?: Row }) {
  const series = recentSeries(history);
  const change = series.length > 1 ? series.at(-1)!.level - series[0].level : null;
  return (
    <Link prefetch={false} href="/kariba" className="panel water-card">
      <div className="between">
        <h2>
          <Waves size={21} className="blue" /> Lake Kariba
        </h2>
        <ArrowUpRight size={21} />
      </div>
      {lake ? (
        <>
          <div className="between level">
            <p className="big">
              <Metric value={Number(lake.metrics.elevationM).toFixed(2)} /> <span>m</span>
            </p>
            {change !== null && (
              <span className="delta">
                {change < 0 ? <ArrowDownRight size={16} /> : change > 0 ? <ArrowUpRight size={16} /> : null}
                {Math.abs(change).toFixed(2)} m
              </span>
            )}
          </div>
          <p className="sub">ZRA · {freshness(lake)}</p>
          <LakePlot series={series} />
          <div className="between storage">
            <span>Usable storage</span>
            <b className="blue">{lake.metrics.storagePct}%</b>
          </div>
        </>
      ) : (
        <p className="empty">No lake reading available.</p>
      )}
    </Link>
  );
}

function Stations({ grid, other }: { grid: Generation; other: Generation }) {
  const differences = ["Kariba", "Hwange", "IPPs"].map((name) => {
    const zpc = grid && grid.output[name] + (name === "Hwange" ? grid.output["Hwange 7&8"] : 0);
    const zesa = other && other.output[name];
    return { name, zpc, zesa, diff: zpc !== null && zesa !== null ? zpc - zesa : null };
  });
  const largest = differences.reduce((a, b) => (Math.abs(a.diff ?? 0) > Math.abs(b.diff ?? 0) ? a : b));
  return (
    <section className="panel stations">
      <div className="between">
        <h2>
          <Activity size={19} className="mint" /> Generation by station
        </h2>
        <span className="unit">MW</span>
      </div>
      <div className="table-wrap">
        <table>
          <caption className="sr-only">Reported domestic generation in megawatts</caption>
          <thead>
            <tr>
              <th>Power station</th>
              <th>ZPC</th>
              <th>ZESA</th>
            </tr>
          </thead>
          <tbody>
            {stations.map(({ name, icon: Icon, label, color }) => (
              <tr key={name}>
                <th scope="row">
                  <span className="station">
                    <Icon size={17} style={{ color }} />
                    {label}
                  </span>
                </th>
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
      </div>
      <div className="sources sub">
        {[grid, other].map((g, i) => (
          <div key={i}>
            {g ? (
              <>
                <a href={g.row.url}>{g.row.source_id.toUpperCase()} ↗</a> · {freshness(g.row)}
              </>
            ) : (
              (i === 0 ? "ZPC" : "ZESA") + " · No data"
            )}
          </div>
        ))}
      </div>
      {!!largest.diff && (
        <aside className="warning">
          <Info size={18} />
          <p>
            <strong>
              Sources disagree by {fmt(Math.abs(largest.diff))} MW at {largest.name}.
            </strong>{" "}
            The reports cover different or unknown times. Their difference does not establish a change in
            supply.
          </p>
        </aside>
      )}
    </section>
  );
}

function Conditions({ rows }: { rows: Row[] }) {
  const flow = rows.find((r) => r.entity === "Victoria Falls"),
    discharge = rows.find((r) => r.kind === "discharge");
  return (
    <section className="panel conditions">
      <h2>
        <Droplets size={19} className="blue" /> Water flows
      </h2>
      {[
        [flow, "Victoria Falls river flow", "flowM3s"],
        [discharge, "Turbine discharge", "turbineM3s"],
        [discharge, "Spillage", "spillageM3s"],
      ].map((tuple) => {
        const [row, label, key] = tuple as [Row | undefined, string, string];
        return (
          <div key={label} className="flow">
            <div className="between">
              <span>{label}</span>
              <b>{row ? fmt(Number(row.metrics[key])) + " m³/s" : "No data"}</b>
            </div>
            {row && (
              <p className="sub">
                <a href={row.url}>ZRA ↗</a> · {freshness(row)}
              </p>
            )}
          </div>
        );
      })}
      <p className="sub">
        Victoria Falls is an upstream gauge. Discharge and spillage cover both Zambia and Zimbabwe.
      </p>
    </section>
  );
}

async function Updates({ rows, history }: { rows: Row[]; history: Awaited<ReturnType<typeof lakeHistory>> }) {
  const [items, forecasts] = await Promise.all([optional(articles()), optional(recentForecasts(1))]);
  const { id } = briefingContext(rows, history, items ?? [], forecasts?.[0], new Date().toISOString());
  const brief = items && (await optional(storedBriefing(id)));
  const forecast = forecasts?.[0];
  const peak = forecast?.hours.reduce((a, b) => (a.demandMw > b.demandMw ? a : b));
  return (
    <>
      {forecast && peak && (
        <Link className="panel outlook-link" href="/outlook" prefetch={false}>
          <div className="between">
            <h2>
              <Activity size={19} className="amber" /> {olderThan(forecast.issuedAt,2) ? "Archived outlook" : "24-hour outlook"}
            </h2>
            <ArrowUpRight size={20} />
          </div>
          <p className="sub">Estimated peak gap before imports</p>
          <strong>{peak.shortfallMw === null ? "No data" : fmt(peak.shortfallMw) + " MW"}</strong>
          <small className="sub">
            For {stamp(peak.targetAt)} · Issued {age(forecast.issuedAt)}
            {forecast.inputs.generation?.observedAt === null && " · ZPC undated"}
          </small>
        </Link>
      )}
      <News items={items} brief={brief ?? null} />
    </>
  );
}

async function Dashboard() {
  await io();
  const [data, history] = await Promise.all([optional(latest()), optional(lakeHistory())]);
  const rows = data ?? [],
    grid = generation(rows, "zpc"),
    other = generation(rows, "zesa");
  const weather = rows.find((r) => r.kind === "weather");
  const WeatherIcon =
    weather?.metrics.radiationWm2 === 0
      ? Moon
      : Number(weather?.metrics.cloudPct) > 30
        ? CloudSun
        : SunMedium;
  return (
    <>
      <div className="title-row">
        <div>
          <div className="heading">
            <h1>National grid</h1>
            <Reload />
          </div>
          <p className="dateline">
            <CalendarDays size={15} />
            {day(new Date().toISOString())} · Central Africa Time
          </p>
        </div>
        {weather?.observed_at ? (
          <a className="weather" href="https://open-meteo.com/" title={stamp(weather.observed_at)}>
            <WeatherIcon size={23} />
            <span>
              Harare <b>{weather.metrics.temperatureC}°C</b>
              <small>Open-Meteo estimate · {age(weather.observed_at)}</small>
            </span>
          </a>
        ) : (
          <p className="sub">Harare weather unavailable</p>
        )}
      </div>
      {!data && (
        <p role="alert" className="warning">
          The data service is unavailable. Please try again shortly.
        </p>
      )}
      <div className="dashboard">
        <Output grid={grid} />
        <Reservoir lake={rows.find((r) => r.kind === "lake")} history={history ?? []} />
        <div className="stack">
          <Stations grid={grid} other={other} />
          <Conditions rows={rows} />
        </div>
        <div className="stack">
          <Suspense fallback={<p className="panel sub">Checking notices…</p>}>
            <Updates rows={rows} history={history ?? []} />
          </Suspense>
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
