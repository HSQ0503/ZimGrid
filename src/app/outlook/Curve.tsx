"use client";

import { useState } from "react";
import type { ForecastHour } from "@/model";
import { fmt, stamp } from "@/lib/time";
import styles from "./outlook.module.css";

const value = (mw: number | null) => (mw === null ? "—" : fmt(mw));
const hour = (n: number) => n.toString().padStart(2, "0") + ":00";

export default function Curve({ hours }: { hours: ForecastHour[] }) {
  const [index, select] = useState(0);
  const picked = hours[index];
  const supply = hours[0].supplyMw;
  const top = Math.ceil(Math.max(...hours.map((h) => h.demandMw), supply ?? 0) / 400) * 400;
  const x = (i: number) => (100 * i) / (hours.length - 1);
  const y = (v: number) => 100 - (v / top) * 100;
  const path = hours.map((h, i) => x(i) + "," + y(h.demandMw)).join(" ");
  return (
    <>
      <p className={styles.time}>{stamp(picked.targetAt)}</p>
      <div className={styles.readout} role="status">
        <div>
          <span>Est. demand</span>
          <b className="blue">{value(picked.demandMw)}</b>
        </div>
        <div>
          <span>Est. supply</span>
          <b className="mint">{value(picked.supplyMw)}</b>
        </div>
        <div>
          <span>Est. gap</span>
          <b className="amber">{value(picked.shortfallMw)}</b>
        </div>
      </div>
      <div className={styles.chart}>
        {[0, 1, 2, 3, 4].map((n) => (
          <div key={n} className={styles.gridline} style={{ top: n * 25 + "%" }}>
            {fmt((top * (4 - n)) / 4)}
          </div>
        ))}
        <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
          <defs>
            <linearGradient id="fill" x2="0" y2="1">
              <stop stopColor="#52cfff" stopOpacity=".22" />
              <stop offset="1" stopColor="#52cfff" stopOpacity="0" />
            </linearGradient>
            {supply !== null && (
              <clipPath id="above">
                <rect width="100" height={y(supply)} />
              </clipPath>
            )}
          </defs>
          <polygon points={"0,100 " + path + " 100,100"} fill="url(#fill)" />
          {supply !== null && (
            <>
              <polygon points={"0,100 " + path + " 100,100"} clipPath="url(#above)" fill="#ffbf6b50" />
              <line
                x1="0"
                x2="100"
                y1={y(supply)}
                y2={y(supply)}
                stroke="var(--mint)"
                vectorEffect="non-scaling-stroke"
                strokeWidth="2"
                strokeDasharray="12 5"
              />
            </>
          )}
          <polyline
            points={path}
            fill="none"
            stroke="var(--blue)"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
            strokeWidth="2.5"
            strokeDasharray="6 3"
          />
        </svg>
        <div className={styles.cursor} style={{ left: x(index) + "%" }}>
          <i style={{ top: y(picked.demandMw) + "%" }} />
        </div>
        {[0, 6, 12, 18, 23].map((i) => (
          <label aria-hidden key={i} style={{ left: x(i) + "%" }}>
            {hour(hours[i].hour)}
          </label>
        ))}
        <input
          type="range"
          aria-label="Select forecast hour"
          aria-valuetext={stamp(picked.targetAt)}
          min="0"
          max={hours.length - 1}
          value={index}
          onChange={(e) => select(e.target.valueAsNumber)}
        />
      </div>
      <p className="sub">
        Drag across the chart or use the arrow keys. Amber shows the estimated gap before imports.
      </p>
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
                <th>{hour(h.hour)}</th>
                <td>{value(h.demandMw)}</td>
                <td>{value(h.supplyMw)}</td>
                <td>{value(h.shortfallMw)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </>
  );
}
