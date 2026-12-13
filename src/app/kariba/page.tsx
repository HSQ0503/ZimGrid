import { Suspense } from "react";
import { io } from "next/cache";
import GridIcon from "@/components/GridIcon";
import KaribaExplorer from "@/components/kariba/KaribaExplorer";
import { recentSeries, type Sample } from "@/lib/lake";
import { day, age, catDate } from "@/lib/time";
import { lakeHistory, optional, freshness } from "@/server/grid";
import { latest } from "@/server/store";
import Scenarios from "@/components/scenario/Scenarios";
import { allocation } from "@/model/references";
import styles from "./page.module.css";
import { pageMetadata } from "@/lib/site";
import PageSchema from "@/components/PageSchema";

export const metadata = pageMetadata("/kariba");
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
    <section className={`panel ${styles.history}`}>
      <div className={styles.chartHeading}>
        <h2>Level history</h2>
        <div className={styles.keys}>
          <span>Latest period</span>
          <span>Previous year</span>
        </div>
      </div>
      <div
        className={styles.graph}
        role="img"
        aria-label="Elevation by day in metres. Exact values follow in the table."
      >
        {[top, (top + bottom) / 2, bottom].map((v, i) => (
          <div key={v} className={styles.axis} style={{ top: i * 50 + "%" }}>
            {v.toFixed(2)} m
          </div>
        ))}
        <svg viewBox="0 0 600 150" preserveAspectRatio="none">
          {[current, prior].map((set, index) => (
            <g key={index} stroke={index === 0 ? "var(--series)" : "var(--muted)"}>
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
      <div className={styles.dates}>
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
        <summary>
          Daily observations <GridIcon name="chevronDown" size={15} />
        </summary>
        <table>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Level (m)</th>
              <th scope="col">Year prior (m)</th>
            </tr>
          </thead>
          <tbody>
            {current.map((s, i) => (
              <tr key={s.date}>
                <th scope="row">{day(s.date)}</th>
                <td>{s.level.toFixed(2)}</td>
                <td>{prior[i]?.level.toFixed(2) ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}

function Allocation() {
  const { year, bcm, previousBcm } = allocation;
  const volumes = [
    { year: year - 1, value: previousBcm },
    { year, value: bcm },
  ];
  const largest = Math.max(bcm, previousBcm);
  return (
    <section className={`panel ${styles.allocation}`}>
      <h2>Water allocation</h2>
      <p className={styles.note}>Annual water available to generate power in Zambia and Zimbabwe combined.</p>
      <dl className={styles.volumes}>
        {volumes.map(({ year, value }) => (
          <div key={year}>
            <dt>{year}</dt>
            <dd>
              <strong>{value} billion m³</strong>
              <div className={styles.bar} aria-hidden>
                <span style={{ width: (value * 100) / largest + "%" }} />
              </div>
            </dd>
          </div>
        ))}
      </dl>
      <p className={styles.note}>
        Less water is available in {year}. Daily output still depends on when operators release it.
      </p>
      <a className={styles.source} href={allocation.url}>
        ZRA communiqué · {day(allocation.meetingDate)} <GridIcon name="external" size={14} />
      </a>
    </section>
  );
}

async function Lake() {
  await io();
  const [history, rows] = await Promise.all([optional(lakeHistory()), optional(latest())]);
  const point = history?.at(-1);
  if (!point || !history)
    return (
      <p className={`panel ${styles.status}`} role="status">
        No lake observations available.{" "}
        <a href={zra}>
          Check ZRA <GridIcon name="external" size={14} />
        </a>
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
  const inflowM3s = typeof flow?.metrics.flowM3s === "number" ? flow.metrics.flowM3s : null;
  return (
    <>
      <p className={styles.asof}>
        <span>
          Latest observation · <time dateTime={point.date}>{day(point.date)}</time> · {age(point.date)}
        </span>
        <a href={zra}>
          ZRA <GridIcon name="external" size={14} />
        </a>
      </p>
      <dl className={styles.facts} aria-label="Latest Kariba observations">
        <div>
          <dt>Lake elevation</dt>
          <dd>
            {point.level.toFixed(2)} <span>m</span>
          </dd>
        </div>
        <div>
          <dt>Usable storage</dt>
          <dd>
            {point.storage === null ? (
              "—"
            ) : (
              <>
                {point.storage.toFixed(2)}
                <span>%</span>
              </>
            )}
          </dd>
        </div>
        <div>
          <dt>{distance >= 0 ? "Above" : "Below"} minimum</dt>
          <dd>
            {Math.abs(distance).toFixed(2)} <span>m</span>
          </dd>
        </div>
        <div>
          <dt>
            {flow ? (
              <a href={flow.url}>
                Victoria Falls flow <GridIcon name="external" size={13} />
              </a>
            ) : (
              "Victoria Falls flow"
            )}
          </dt>
          <dd>
            {inflowM3s === null ? (
              "—"
            ) : (
              <>
                {inflowM3s} <span>m³/s</span>
              </>
            )}
          </dd>
        </div>
      </dl>
      <KaribaExplorer history={history} />
      <div className={styles.pair}>
        <History series={history} />
        <Allocation />
      </div>
      {point.storage !== null && (
        <>
          <Scenarios date={point.date} level={point.level} storage={point.storage} inflowM3s={inflowM3s} />
          <p className={`sub ${styles.gauge}`}>
            {flow ? (
              <>
                Victoria Falls gauge · <a href={flow.url}>ZRA</a> · {freshness(flow)}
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
      <PageSchema path="/kariba" />
      <h1>Lake Kariba water levels</h1>
      <Suspense fallback={<p className="empty">Loading lake observations…</p>}>
        <Lake />
      </Suspense>
    </div>
  );
}
