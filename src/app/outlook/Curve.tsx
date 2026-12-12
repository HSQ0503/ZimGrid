"use client";

import { useId, useState } from "react";
import type { ForecastHour } from "@/model";
import { day, fmt, stamp } from "@/lib/time";
import styles from "./curve.module.css";

const hour = (n: number) => String(n).padStart(2, "0") + ":00";
const value = (mw: number | null) => (mw === null ? "—" : fmt(mw));

function Chart({
  hours,
  index,
  select,
}: {
  hours: ForecastHour[];
  index: number;
  select: (i: number) => void;
}) {
  const id = useId().replaceAll(":", "");
  const supply = hours[0].supplyMw;
  const series = hours.map((h) => h.demandMw);
  const highest = Math.max(...series, supply ?? 0);
  const lowest = Math.min(...series, supply ?? Infinity);
  const step = Math.max(100, Math.ceil((highest - lowest) / 400) * 100);
  const low = Math.max(0, Math.floor((lowest - 40) / step) * step);
  const high = Math.ceil((highest + 40 - low) / step) * step + low;
  const ticks = Array.from({ length: Math.round((high - low) / step) + 1 }, (_, i) => high - i * step);
  const x = (i: number) => (i * 100) / (hours.length - 1);
  const y = (v: number) => (100 * (high - v)) / (high - low);
  const path = series.map((v, i) => x(i) + "," + y(v)).join(" ");
  const area = "0,100 " + path + " 100,100";
  const picked = hours[index];
  return (
    <div className={styles.chart}>
      {ticks.map((n) => (
        <div key={n} className={styles.gridline} style={{ top: y(n) + "%" }}>
          {fmt(n)}
        </div>
      ))}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        <defs>
          <linearGradient id={id + "fill"} x2="0" y2="1">
            <stop stopColor="var(--blue)" stopOpacity=".16" />
            <stop offset="1" stopColor="var(--blue)" stopOpacity=".01" />
          </linearGradient>
          <pattern id={id + "pattern"} patternUnits="userSpaceOnUse" width="1.25" height="4">
            <path
              d="M0 4L1.25 0"
              stroke="var(--amber)"
              strokeOpacity=".55"
              vectorEffect="non-scaling-stroke"
              strokeWidth="1.5"
            />
          </pattern>
          {supply !== null && (
            <clipPath id={id + "above"}>
              <rect width="100" height={y(supply)} />
            </clipPath>
          )}
        </defs>
        <polygon points={area} fill={"url(#" + id + "fill)"} />
        {supply !== null && (
          <>
            <polygon points={area} clipPath={"url(#" + id + "above)"} fill={"url(#" + id + "pattern)"} />
            <line
              x1="0"
              x2="100"
              y1={y(supply)}
              y2={y(supply)}
              stroke="var(--mint)"
              vectorEffect="non-scaling-stroke"
              strokeWidth="1.8"
              strokeDasharray="7 4"
            />
          </>
        )}
        <polyline
          points={path}
          fill="none"
          stroke="var(--blue)"
          strokeLinejoin="round"
          strokeWidth="2"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className={styles.cursor} style={{ left: x(index) + "%" }} aria-hidden>
        <i style={{ top: y(picked.demandMw) + "%" }} />
        {supply !== null && <i className={styles.supplyPoint} style={{ top: y(supply) + "%" }} />}
      </div>
      {[0, 4, 8, 12, 16, 20, 23].map((i, n) => (
        <span
          aria-hidden
          className={styles.hour}
          key={i}
          style={{ left: x(i) + "%" }}
          data-extra={n % 2 === 1}
        >
          {hour(hours[i].hour)}
        </span>
      ))}
      <input
        type="range"
        aria-label="Select forecast hour"
        min="0"
        max={hours.length - 1}
        step={1}
        value={index}
        aria-valuetext={stamp(picked.targetAt)}
        onChange={(e) => select(e.currentTarget.valueAsNumber)}
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse" || event.buttons) return;
          const { left, width } = event.currentTarget.getBoundingClientRect();
          const position = (event.clientX - left - 8) / (width - 16);
          select(Math.round(Math.min(1, Math.max(0, position)) * (hours.length - 1)));
        }}
      />
    </div>
  );
}

export default function Curve({ hours, summary = false }: { hours: ForecastHour[]; summary?: boolean }) {
  const peak = hours.reduce((best, h, i) => (h.demandMw > hours[best].demandMw ? i : best), 0);
  const [index, select] = useState(peak);
  const picked = hours[index];
  return (
    <div className={styles.curve}>
      <dl className={styles.readout} aria-live="polite" aria-atomic="true">
        <div>
          <dt>
            <i className={styles.supply} />
            Est. supply
          </dt>
          <dd>
            {value(picked.supplyMw)} <small>MW</small>
          </dd>
        </div>
        <div>
          <dt>
            <i />
            {index === peak ? "Est. peak demand" : "Est. demand"}
          </dt>
          <dd>
            {value(picked.demandMw)} <small>MW</small>
          </dd>
        </div>
        <div>
          <dt>
            <i className={styles.gap} />
            {index === peak ? "Est. peak gap" : "Est. gap"}
          </dt>
          <dd>
            {value(picked.shortfallMw)} <small>MW</small>
          </dd>
        </div>
      </dl>
      <Chart hours={hours} index={index} select={select} />
      <div className={styles.when}>
        <time dateTime={picked.targetAt}>
          {day(picked.targetAt).slice(0, -5)} · {hour(picked.hour)} CAT
        </time>
        <button onClick={() => select(peak)} disabled={index === peak}>
          {index === peak ? "Peak demand" : "Show peak"}
        </button>
      </div>
      {!summary && (
        <details>
          <summary>All hourly estimates in MW</summary>
          <table>
            <thead>
              <tr>
                <th>CAT</th>
                <th>Demand</th>
                <th>Supply</th>
                <th>Gap</th>
              </tr>
            </thead>
            <tbody>
              {hours.map((h) => (
                <tr key={h.targetAt}>
                  <th>
                    {day(h.targetAt).slice(0, -5)} · {hour(h.hour)}
                  </th>
                  <td>{value(h.demandMw)}</td>
                  <td>{value(h.supplyMw)}</td>
                  <td>{value(h.shortfallMw)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
    </div>
  );
}
