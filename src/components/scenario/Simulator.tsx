"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { fmt } from "@/lib/time";
import { simulate, type Simulation } from "@/model/power";
import styles from "./Simulator.module.css";

const inputs = [
  { key: "karibaMw", label: "Kariba hydro", limit: 1050 },
  { key: "thermalMw", label: "Hwange thermal", limit: 1600 },
  { key: "importsMw", label: "Imports", limit: 1000 },
  { key: "ippMw", label: "Independent producers", limit: 500 },
  { key: "demandMw", label: "Estimated demand", limit: 3000 },
] as const;

function Coverage({ fraction }: { fraction: number | null }) {
  const degrees = (fraction ?? 0) * 208 - 104;
  return (
    <svg className={styles.arc} viewBox="0 0 340 220" aria-hidden>
      <path d="M49.7 190 A124 124 0 1 1 290.3 190" fill="none" stroke="var(--line)" />
      {Array.from({ length: 101 }, (_, percent) => {
        const major = percent % 5 === 0;
        const filled = fraction && percent <= fraction * 100;
        return (
          <line
            key={percent}
            x1="170"
            x2="170"
            y1="43"
            y2={major ? 26 : 33}
            stroke={fraction === null ? "var(--line)" : filled ? "var(--mint)" : "var(--amber)"}
            strokeWidth={major ? 2.4 : 1.6}
            transform={`rotate(${percent * 2.08 - 104} 170 160)`}
          />
        );
      })}
      {fraction !== null && (
        <path d="M166 50 H174 L170 39 Z" fill="var(--text)" transform={`rotate(${degrees} 170 160)`} />
      )}
      <g textAnchor="middle">
        <text x="30" y="214">
          0%
        </text>
        <text x="51" y="72">
          25
        </text>
        <text x="170" y="15">
          50
        </text>
        <text x="289" y="72">
          75
        </text>
        <text x="310" y="214">
          100%
        </text>
      </g>
    </svg>
  );
}

function Balance({ mix }: { mix: Simulation }) {
  const { supplyMw, shortfallMw, surplusMw } = simulate(mix);
  const coverage = mix.demandMw ? Math.min(supplyMw / mix.demandMw, 1) : null;
  const result = shortfallMw ? "Shortfall" : surplusMw ? "Surplus" : "Balanced";
  return (
    <section className={styles.balance} aria-labelledby="balance">
      <h2 id="balance">Estimated balance</h2>
      <div className={styles.meter}>
        <div className={styles.gauge}>
          <Coverage fraction={coverage} />
          <div className={styles.outcome} role="status" aria-atomic="true">
            <strong>
              {fmt(shortfallMw || surplusMw)} <small>MW</small>
            </strong>
            <span className={shortfallMw ? styles.gap : styles.met}>{result}</span>
          </div>
        </div>
        <p className={styles.coverage}>
          {coverage === null ? "No demand set" : `${Math.floor(coverage * 100)}% of demand covered`}
        </p>
      </div>
      <dl className={styles.totals}>
        <div>
          <dt>Total supply</dt>
          <dd>
            {fmt(supplyMw)} <small>MW</small>
          </dd>
        </div>
        <div>
          <dt>Est. demand</dt>
          <dd>
            {fmt(mix.demandMw)} <small>MW</small>
          </dd>
        </div>
      </dl>
    </section>
  );
}

type ControlProps = {
  input: (typeof inputs)[number];
  initial: number;
  value: number;
  onChange: (value: number) => void;
};

function Control({ input, initial, value, onChange }: ControlProps) {
  const { key, label, limit } = input;
  const max = Math.max(limit, Math.ceil(initial));
  return (
    <div className={styles.control}>
      <div className={styles.reading}>
        <label htmlFor={key}>{label}</label>
        <span>
          {fmt(value)} <small>MW</small>
        </span>
      </div>
      <div className={styles.slider}>
        <div className={styles.track} aria-hidden>
          <div className={styles.fill} style={{ width: (value / max) * 100 + "%" }} />
          <div className={styles.scale}>
            {Array.from({ length: 11 }, (_, i) => (
              <span key={i}>{i % 5 === 0 && <b>{fmt(Math.round((max * i) / 10))}</b>}</span>
            ))}
          </div>
        </div>
        <input
          id={key}
          type="range"
          min="0"
          max={max}
          value={value}
          aria-valuetext={`${fmt(value)} megawatts`}
          onChange={(event) => onChange(event.currentTarget.valueAsNumber)}
        />
      </div>
    </div>
  );
}

export default function Simulator({ initial }: { initial: Simulation }) {
  const [mix, setMix] = useState(initial);
  const changed = inputs.some(({ key }) => mix[key] !== initial[key]);
  return (
    <div className={styles.calculator}>
      <Balance mix={mix} />
      <section className={styles.controls} aria-labelledby="inputs">
        <div className={styles.heading}>
          <h2 id="inputs">Scenario inputs</h2>
          <button type="button" disabled={!changed} onClick={() => setMix(initial)}>
            <RotateCcw aria-hidden size={14} />
            Reset
          </button>
        </div>
        {inputs.map((input) => (
          <Control
            key={input.key}
            input={input}
            initial={initial[input.key]}
            value={mix[input.key]}
            onChange={(value) => setMix({ ...mix, [input.key]: value })}
          />
        ))}
      </section>
    </div>
  );
}
