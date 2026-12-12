"use client";

import { useState } from "react";
import { ArrowRightLeft, Factory, Gauge, RotateCcw, Sun, Waves } from "lucide-react";
import { fmt } from "@/lib/time";
import { simulate, type Simulation } from "@/model/power";
import styles from "./Simulator.module.css";

const inputs = [
  { key: "karibaMw", label: "Kariba hydro", icon: Waves, limit: 1050 },
  { key: "thermalMw", label: "Hwange thermal", icon: Factory, limit: 1600 },
  { key: "importsMw", label: "Imports", icon: ArrowRightLeft, limit: 1000 },
  { key: "ippMw", label: "Independent producers", icon: Sun, limit: 500 },
  { key: "demandMw", label: "Estimated demand", icon: Gauge, limit: 3000 },
] as const;

function Coverage({ fraction }: { fraction: number }) {
  const ticks = 72;
  const filled = Math.round(fraction * ticks);
  return (
    <svg className={styles.arc} viewBox="0 0 320 230" aria-hidden>
      {Array.from({ length: ticks + 1 }, (_, i) => (
        <line key={i} x1="160" x2="160" y1="14" y2={i % 6 === 0 ? 41 : 34}
          strokeWidth="3.7" strokeLinecap="round"
          stroke={i <= filled && fraction > 0 ? "#65f0bc" : "#ffbf6b"}
          transform={`rotate(${-116 + 232 * i / ticks} 160 160)`} />
      ))}
      <path d="M 60 209 A 111.25 111.25 0 1 1 260 209" stroke="#344c5c" fill="none" />
      <g transform={`rotate(${-116 + 232 * fraction} 160 160)`}>
        <circle cx="160" cy="49" r="6" fill="#f3f7fa" stroke="#101924" strokeWidth="2" />
      </g>
    </svg>
  );
}

function Balance({ mix }: { mix: Simulation }) {
  const { supplyMw, shortfallMw, surplusMw } = simulate(mix);
  const coverage = mix.demandMw ? Math.min(supplyMw / mix.demandMw, 1) : 1;
  const result = shortfallMw ? "Shortfall" : surplusMw ? "Surplus" : "Balanced";
  return (
    <div className={styles.balance}>
      <div className={styles.gauge}>
        <Coverage fraction={coverage} />
        <div className={styles.outcome} role="status" aria-atomic="true">
          <span className={styles.micro}>Estimated balance</span>
          <strong>{fmt(shortfallMw || surplusMw)} <small>MW</small></strong>
          <span className={shortfallMw ? styles.gap : styles.met}>{result}</span>
        </div>
      </div>
      <p className={styles.coverage}>
        {mix.demandMw === 0 ? "No demand set" : `${Math.floor(coverage * 100)}% of demand covered`}
      </p>
      <dl className={styles.totals}>
        <div><dt>Supply</dt><dd>{fmt(supplyMw)} <small>MW</small></dd></div>
        <div><dt>Est. demand</dt><dd>{fmt(mix.demandMw)} <small>MW</small></dd></div>
      </dl>
    </div>
  );
}

export default function Simulator({ initial }: { initial: Simulation }) {
  const [mix, setMix] = useState(initial);
  return (
    <div className={styles.calculator}>
      <Balance mix={mix} />
      <div className={styles.controls}>
        <div className={styles.heading}>
          <h2>Scenario inputs</h2>
          <button type="button" onClick={() => setMix(initial)}><RotateCcw aria-hidden size={15}/>Reset</button>
        </div>
        {inputs.map(({ key, label, icon: Icon, limit }) => {
          const max = Math.max(limit, Math.ceil(initial[key]));
          const value = mix[key];
          const percent = value / max * 100;
          return (
            <div key={key} className={styles.control}>
              <div>
                <label htmlFor={key}><Icon size={17} aria-hidden />{label}</label>
                <span>{fmt(value)} <small>MW</small></span>
              </div>
              <input id={key} type="range" min="0" max={max} value={value}
                aria-valuetext={`${fmt(value)} megawatts`}
                style={{ backgroundImage: `linear-gradient(to right, var(--active) ${percent}%, #324759 ${percent}%)` }}
                onChange={(event) => setMix({ ...mix, [key]: event.currentTarget.valueAsNumber })} />
            </div>
          );
        })}
      </div>
    </div>
  );
}
