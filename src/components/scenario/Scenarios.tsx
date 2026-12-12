import GridIcon from "@/components/GridIcon";
import { day, fmt } from "@/lib/time";
import { allocation, hydrology, karibaScenarios, type Reservoir } from "@/model";
import styles from "./Scenarios.module.css";

const colors = ["var(--amber)", "var(--series)", "var(--blue)"];
const dashes = ["1 5", "8 4", "12 4 2 4"];
const label = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
type Series = ReturnType<typeof karibaScenarios>;

function LevelChart({ level, date, series }: { level: number; date: string; series: Series }) {
  const readings = series.map((s) => [level, ...s.months.map((m) => m.level)]);
  const dates = [date, ...series[0].months.map((month) => month.date)];
  const low = Math.floor(Math.min(...readings.flat()) * 2) / 2;
  const high = Math.max(low + 1, Math.ceil(Math.max(...readings.flat()) * 2) / 2);
  const y = (value: number) => ((high - value) * 100) / (high - low);
  const x = (index: number) => (index * 100) / (dates.length - 1);
  const path = (levels: number[]) => levels.map((v, i) => `${x(i)},${y(v)}`).join(" ");
  return (
    <div className={styles.chart} aria-hidden>
      {[high, (high + low) / 2, low].map((v) => (
        <div key={v} className={styles.guide} style={{ top: y(v) + "%" }}>
          <span>{v.toFixed(2)}</span>
        </div>
      ))}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none">
        <polygon
          points={path(readings[0]) + " " + path(readings[2]).split(" ").reverse().join(" ")}
          fill="var(--soft)"
          fillOpacity={0.68}
        />
        {readings.map((levels, n) => (
          <polyline
            key={n}
            points={path(levels)}
            fill="none"
            vectorEffect="non-scaling-stroke"
            stroke={colors[n]}
            strokeWidth={n === 1 ? 2.25 : 1.65}
            strokeLinecap="round"
            strokeDasharray={dashes[n]}
          />
        ))}
      </svg>
      {readings.flatMap((levels, n) =>
        levels.map(
          (v, i) =>
            (i !== 0 || n === 0) && (
              <span
                className={styles.point}
                key={n + "-" + i}
                style={{
                  left: x(i) + "%",
                  top: y(v) + "%",
                  borderColor: i === 0 ? "var(--text)" : colors[n],
                }}
              />
            ),
        ),
      )}
      {dates.map((d, i) => (
        <span key={d} className={styles.date} style={{ left: x(i) + "%" }}>
          {label.format(new Date(d))}
        </span>
      ))}
    </div>
  );
}

export default function Scenarios(input: Reservoir) {
  const series = input.level >= 475.5 && input.level <= 488.5 ? karibaScenarios(input) : [];
  const last = series[0]?.months.at(-1);
  if (!last) {
    return <p className={styles.panel}>No water scenario is available for this date and level.</p>;
  }
  const horizon = series[0].months.length * 30;
  return (
    <section className={styles.panel} aria-labelledby="water-scenarios">
      <h2 id="water-scenarios">Lake level scenarios</h2>
      <p className={styles.subhead}>
        Three estimates over {horizon} days, starting at {input.level.toFixed(2)} m on {day(input.date)}.
      </p>
      <div className={styles.compare}>
        <LevelChart level={input.level} date={input.date} series={series} />
        <table className={styles.table}>
          <caption>Estimates for {day(last.date)}</caption>
          <thead>
            <tr>
              <th scope="col">Inflow</th>
              <th scope="col">Level</th>
              <th scope="col">Usable</th>
              <th scope="col">Power</th>
            </tr>
          </thead>
          <tbody>
            {series.map(({ name, months }, i) => {
              const point = months[months.length - 1];
              return (
                <tr key={name}>
                  <th scope="row">
                    <svg width="24" height="6" viewBox="0 0 24 6" aria-hidden>
                      <path
                        d="M1 3H23"
                        stroke={colors[i]}
                        strokeWidth="2"
                        strokeLinecap="round"
                        strokeDasharray={dashes[i]}
                      />
                    </svg>
                    {name}
                  </th>
                  <td>{point.level.toFixed(2)} m</td>
                  <td>{point.storage.toFixed(1)}%</td>
                  <td>{fmt(Math.round(point.powerMw))} MW</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className={styles.note}>
        Power is the average over the final 30 days for Zambia and Zimbabwe combined.
      </p>
      <details>
        <summary>
          How the estimates work <GridIcon name="chevronDown" size={16} />
        </summary>
        <p>
          Dry repeats <a href={hydrology.dryUrl}>2024 inflows</a>. Wet repeats{" "}
          <a href={hydrology.wetUrl}>2023 inflows</a>. Central takes their midpoint.{" "}
          {input.inflowM3s == null
            ? "No recent river reading was used."
            : "For the first week we blend in Victoria Falls flow, assuming it represents 80% of inflow."}{" "}
          These comparisons show possible outcomes. They carry no probability.
        </p>
        <p>
          We spread the <a href={allocation.url}>annual water allocation</a> evenly across each year and
          assume 9 billion m³ evaporate annually. We interpolate between the observed level and both operating
          limits. The power calculation assumes 90% efficiency and a 90 m effective drop at a lake level of
          480 m. Actual dispatch, rainfall and evaporation vary.
        </p>
        <table className={styles.table}>
          <caption>Estimated elevation in metres</caption>
          <thead>
            <tr>
              <th scope="col">Inflow</th>
              {series[0].months.map((m) => (
                <th scope="col" key={m.date}>
                  {day(m.date)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {series.map(({ name, months }) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {months.map((m) => (
                  <td key={m.date}>{m.level.toFixed(2)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
