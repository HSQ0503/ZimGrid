"use client";

import { useState } from "react";
import { fmt } from "@/lib/time";
import { Metric } from "./Readings";
import styles from "./GenerationMix.module.css";

const segments = [
  { key: "Kariba", label: "Kariba South", color: "var(--mint)" },
  { key: "Hwange", label: "Hwange 1–6", color: "var(--blue)" },
  { key: "Hwange 7&8", label: "Hwange 7 & 8", color: "var(--amber)" },
  { key: "IPPs", label: "IPPs", color: "var(--purple)" },
];

export default function GenerationMix({
  outputs,
  total,
}: {
  outputs: Record<string, number>;
  total: number;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const slices = segments.map((s) => ({
    ...s,
    mw: outputs[s.key],
    pct: total > 0 ? (outputs[s.key] / total) * 100 : 0,
  }));
  const active = selected === null ? null : slices[selected];
  const visible = slices.filter((s) => s.mw > 0).length;
  return (
    <div className={styles.mix} onMouseLeave={() => setSelected(null)}>
      <div className={styles.ring}>
        <svg viewBox="0 0 160 160" fill="none" aria-hidden>
          {total === 0 && <circle cx="80" cy="80" r="69" stroke="var(--line)" strokeWidth="14" />}
          {slices.map((s, i) => {
            if (s.mw === 0) return null;
            const offset = slices.slice(0, i).reduce((n, v) => n + v.pct, 0);
            const pad = visible > 1 ? Math.min(0.55, s.pct * 0.25) : 0;
            return (
              <circle
                key={s.key}
                cx="80"
                cy="80"
                r="69"
                stroke={s.color}
                strokeWidth={selected === i ? 17 : 14}
                opacity={selected === null || selected === i ? 1 : 0.45}
                pathLength="100"
                strokeDashoffset={-offset - pad / 2}
                strokeDasharray={s.pct - pad + " 100"}
                transform="rotate(-90 80 80)"
                onMouseEnter={() => setSelected(i)}
                onMouseLeave={() => setSelected(null)}
              />
            );
          })}
        </svg>
        <div className={styles.total}>
          <span>{active?.label ?? "Total"}</span>
          <Metric value={fmt(active?.mw ?? total)} />
          <small>MW</small>
        </div>
      </div>
      <ul className={styles.legend}>
        {slices.map((s, i) => (
          <li key={s.key} onMouseEnter={() => setSelected(i)} onMouseLeave={() => setSelected(null)}>
            <span>
              <i style={{ background: s.color }} />
              {s.label}
            </span>
            <b>
              {fmt(s.mw)} <small>MW</small>
            </b>
            <span>{total ? Math.round(s.pct) + "%" : "—"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
