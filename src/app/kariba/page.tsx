import { Suspense } from "react";
import { io } from "next/cache";
import { ArrowUpRight, CalendarRange, Waves } from "lucide-react";
import KaribaExplorer from "@/components/kariba/KaribaExplorer";
import { recentSeries, type Sample } from "@/components/LakePlot";
import { day, age, catDate } from "@/lib/time";
import { lakeHistory, optional, freshness } from "@/server/grid";
import { latest } from "@/server/store";
import Scenarios from "@/components/scenario/Scenarios";
import { allocation } from "@/model/references";
import styles from "./page.module.css";

export const metadata = { title: "Lake Kariba" };
const zra = "https://zambezira.org/hydrology/lake-levels";

function History({ series }: { series: Sample[] }) {
  const current = recentSeries(series);
  const last = current.at(-1);
  if (!last || current.length < 2)
    return <p className="panel">No consecutive daily levels to compare yet.</p>;
  const prior = current.map((s) =>
    series.find((d) => d.date === Number(s.date.slice(0, 4)) - 1 + s.date.slice(4)),
  );
  const values = [...current, ...prior].flatMap((s) => (s ? [s.level] : []));
  const top = Math.ceil(Math.max(...values) * 2) / 2 + 0.1;
  const bottom = Math.floor(Math.min(...values) * 2) / 2 - 0.1;
  const x = (i: number) => 3 + (594 * i) / (current.length - 1);
  const y = (v: number) => (150 * (top - v)) / (top - bottom);
  const previous = prior.at(-1);
  const difference = previous && last.level - previous.level;
  return (
    <section className="panel">
      <h2>
        <CalendarRange className="blue" size={18} /> Level history
      </h2>
      <div className={styles.keys}>
        <span>Latest period</span>
        <span>Previous year</span>
      </div>
      <div
        className={styles.graph}
        role="img"
        aria-label="Elevation by day in metres. Exact values follow in the table."
      >
        {[top, (top + bottom) / 2, bottom].map((v, i) => (
          <div key={v} className={styles.axis} style={{ top: i * 50 + "%" }}>
            {v.toFixed(2)}
          </div>
        ))}
        <svg viewBox="0 0 600 150" preserveAspectRatio="none">
          {[current, prior].map((set, index) => (
            <g key={index} stroke={index === 0 ? "var(--blue)" : "var(--muted)"}>
              {set.map((s, i) => {
                const prev = set[i - 1];
                return (
                  s && (
                    <g key={s.date}>
                      {prev && (
                        <line
                          x1={x(i - 1)}
                          y1={y(prev.level)}
                          x2={x(i)}
                          y2={y(s.level)}
                          vectorEffect="non-scaling-stroke"
                          strokeWidth="2"
                          strokeDasharray={index ? "4 4" : undefined}
                        />
                      )}
                      <circle cx={x(i)} cy={y(s.level)} r="2.6">
                        <title>{day(s.date) + " · " + s.level + " m"}</title>
                      </circle>
                    </g>
                  )
                );
              })}
            </g>
          ))}
        </svg>
      </div>
      <div className="between sub">
        <span>{day(current[0].date)}</span>
        <span>{day(last.date)}</span>
      </div>
      {difference != null && (
        <p className={styles.note}>
          The lake was{" "}
          <b>
            {Math.abs(difference).toFixed(2)} m {difference >= 0 ? "higher" : "lower"}
          </b>{" "}
          than on the same day a year earlier.
        </p>
      )}
      <details>
        <summary>Daily observations</summary>
        <table>
          <thead>
            <tr>
              <th>Date</th>
              <th>Level</th>
              <th>Year prior</th>
            </tr>
          </thead>
          <tbody>
            {current.map((s, i) => (
              <tr key={s.date}>
                <th>{day(s.date)}</th>
                <td>{s.level.toFixed(2)} m</td>
                <td>{prior[i]?.level.toFixed(2) ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

async function Lake() {
  await io();
  const [history, rows] = await Promise.all([optional(lakeHistory()), optional(latest())]);
  const point = history?.at(-1);
  if (!point || !history)
    return (
      <p className="panel" role="status">
        No lake observations available. <a href={zra}>Check ZRA ↗</a>
      </p>
    );
  const distance = point.level - 475.5;
  const flow = rows?.find(
    (r) =>
      r.kind === "flow" &&
      r.entity === "Victoria Falls" &&
      r.observed_at &&
      catDate(r.observed_at) === point.date,
  );
  return (
    <>
      <div className={styles.facts}>
        <div>
          <span>Elevation</span>
          <strong>{point.level.toFixed(2)} m</strong>
        </div>
        <div>
          <span>Usable storage</span>
          <strong>{point.storage === null ? "—" : point.storage + "%"}</strong>
        </div>
        <div>
          <span>{distance >= 0 ? "Above" : "Below"} minimum</span>
          <strong>{Math.abs(distance).toFixed(2)} m</strong>
        </div>
      </div>
      <p className="sub">
        Latest <a href={zra}>ZRA observation ↗</a> · {day(point.date)} · {age(point.date)}
      </p>
      <KaribaExplorer history={history} />
      <div className={styles.pair}>
        <History series={history} />
        <section className="panel">
          <h2>
            <Waves size={20} className="blue" /> Water allocation
          </h2>
          <p className={styles.allocation}>
            {allocation.bcm} <span>billion m³</span>
          </p>
          <p>
            The {allocation.year} allocation for power generation falls from {allocation.previousBcm} billion
            m³ in {allocation.year - 1}. Both countries share this volume.
          </p>
          <p className={styles.note}>
            Less water is available to run the turbines over the year. The daily output still depends on when
            operators release it.
          </p>
          <a className={styles.source} href={allocation.url}>
            ZRA communiqué · {day(allocation.meetingDate)} <ArrowUpRight size={16} />
          </a>
        </section>
      </div>
      {point.storage !== null && (
        <>
          <Scenarios
            date={point.date}
            level={point.level}
            storage={point.storage}
            inflowM3s={typeof flow?.metrics.flowM3s === "number" ? flow.metrics.flowM3s : null}
          />
          <p className="sub">
            {flow ? (
              <>
                Victoria Falls gauge · {flow.metrics.flowM3s} m³/s · <a href={flow.url}>ZRA</a> ·{" "}
                {freshness(flow)}
              </>
            ) : (
              "No matching river gauge reading. Scenarios use historical inflows only."
            )}
          </p>
        </>
      )}
    </>
  );
}

export default function KaribaPage() {
  return (
    <div className={styles.page}>
      <h1>Lake Kariba</h1>
      <Suspense fallback={<p className="empty">Loading lake observations…</p>}>
        <Lake />
      </Suspense>
    </div>
  );
}
