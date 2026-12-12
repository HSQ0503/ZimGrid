"use client";
import { useState, type ReactNode } from "react";
import Link from "next/link";
import { fmt, stamp, day } from "@/lib/time";
import type { ForecastHour } from "@/model";
import { Metric, WaterLine } from "./Readings";
import type { Sample } from "@/lib/lake";
import GridIcon, { type IconName } from "./GridIcon";
import styles from "./OverviewCharts.module.css";

type Generation = { mw: number; output: Record<string, number>; label: string; age: string; url: string };
type Props = {
  current: Generation | null;
  alternative: Generation | null;
  history: Sample[];
  lake: { level: number; storage: number | null; age: string } | null;
  hours: ForecastHour[];
  forecastAge: string;
};
const stations: Record<string, { name: string; icon: IconName }> = {
  Kariba: { name: "Kariba South", icon: "kariba" },
  Hwange: { name: "Hwange 1–6", icon: "thermal" },
  "Hwange 7&8": { name: "Hwange 7 & 8", icon: "thermal" },
  IPPs: { name: "IPPs", icon: "independent" },
};
type Point = { value: number; title: string; label: string };
type PlotProps = {
  points: Point[];
  kind: "water" | "demand" | "gap";
  baseline?: number | null;
  selected: number | null;
  onSelect: (i: number | null) => void;
};

function Plot({ points, kind, baseline, selected, onSelect }: PlotProps) {
  const values = points.map((p) => p.value);
  const peak = values.indexOf(Math.max(...values));
  if (typeof baseline === "number") values.push(baseline);
  const top = Math.max(...values),
    bottom = kind === "gap" ? 0 : Math.min(...values);
  const scale = kind === "water" ? 0.05 : 50;
  const step = Math.max(scale, Math.ceil((top - bottom) / 4 / scale) * scale);
  const low = kind === "gap" ? 0 : Math.max(0, Math.floor(bottom / step) * step);
  const high = low + Math.max(4, Math.ceil((top - low) / step)) * step;
  const y = (n: number) => (100 * (high - n)) / (high - low);
  const x = (i: number) =>
    kind === "gap" ? ((i + 0.5) * 100) / points.length : (i * 100) / (points.length - 1);
  const line = points.map((p, i) => x(i) + "," + y(p.value)).join(" ");
  const label = (n: number) => (kind === "water" ? n.toFixed(2) : fmt(Math.round(n)));
  const indices = [...new Set([0, 0.25, 0.5, 0.75, 1].map((p) => Math.round((points.length - 1) * p)))];
  const cursor = selected ?? peak;
  return (
    <div className={styles.plot}>
      {[0, 1, 2, 3, 4].map((i) => (
        <div className={styles.guide} key={i} style={{ top: i * 25 + "%" }}>
          <span>{label(high - ((high - low) * i) / 4)}</span>
        </div>
      ))}
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
        {kind === "gap" ? (
          points.map((p, i) => (
            <rect
              key={i}
              x={x(i) - 34 / points.length}
              width={68 / points.length}
              height={100 - y(p.value)}
              y={y(p.value)}
              fill={selected === i ? "var(--accent)" : "var(--series)"}
            />
          ))
        ) : (
          <>
            {baseline != null && (
              <line
                x1="0"
                x2="100"
                y1={y(baseline)}
                y2={y(baseline)}
                vectorEffect="non-scaling-stroke"
                stroke="var(--muted)"
                strokeWidth="1.3"
                strokeDasharray="5 4"
              />
            )}
            {kind === "water" ? (
              <WaterLine points={line} />
            ) : (
              <polyline
                points={line}
                fill="none"
                stroke="var(--series)"
                strokeWidth="2.2"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
              />
            )}
          </>
        )}
      </svg>
      {indices.map((n, i) => (
        <span aria-hidden className={styles.tick} key={i} style={{ left: x(n) + "%" }}>
          {points[n].label}
        </span>
      ))}
      {selected != null && (
        <div aria-hidden className={styles.cursor} style={{ left: x(selected) + "%" }}>
          <i style={{ top: y(points[selected].value) + "%" }} />
          <span style={{ transform: x(selected) > 55 ? "translateX(-100%)" : "none" }}>
            {points[selected].title}
          </span>
        </div>
      )}
      <input
        type="range"
        min="0"
        step="1"
        max={points.length - 1}
        value={cursor}
        aria-label={
          kind === "water"
            ? "Select lake observation"
            : kind === "demand"
              ? "Select forecast hour"
              : "Select shortfall hour"
        }
        aria-valuetext={
          points[cursor].title + ", " + label(points[cursor].value) + (kind === "water" ? " metres" : " MW")
        }
        onChange={(e) => onSelect(e.currentTarget.valueAsNumber)}
        onKeyDown={(e) => {
          if (e.key === "Escape") onSelect(null);
        }}
        onBlur={() => onSelect(null)}
        onPointerLeave={(e) => {
          if (e.pointerType === "mouse") onSelect(null);
        }}
        onPointerMove={(e) => {
          if (e.pointerType !== "mouse" || e.buttons) return;
          const box = e.currentTarget.getBoundingClientRect();
          onSelect(
            Math.round(
              Math.max(0, Math.min(1, (e.clientX - box.left - 8) / (box.width - 16))) * (points.length - 1),
            ),
          );
        }}
      />
    </div>
  );
}

function Panel({ title, href, children }: { title: string; href: string; children: ReactNode }) {
  return (
    <section className={"panel " + styles.card}>
      <div className="between">
        <h2>{title}</h2>
        <Link prefetch={false} className={styles.jump} href={href} aria-label={"View " + title.toLowerCase()}>
          <GridIcon name="upRight" size={16} />
        </Link>
      </div>
      {children}
    </section>
  );
}
function Value({ amount, unit = "MW", children }: { amount: string; unit?: string; children?: ReactNode }) {
  return (
    <div className={styles.value}>
      <Metric value={amount} /> <span>{unit}</span>
      {children}
    </div>
  );
}

function GenerationBars({ generation }: { generation: Generation }) {
  const thermal = "Hwange 7&8" in generation.output;
  return (
    <>
      <Value amount={fmt(generation.mw)} />
      <ul className={styles.bars}>
        {Object.entries(stations).map(([key, item]) => {
          const value = generation.output[key];
          if (typeof value !== "number") return null;
          const fraction = generation.mw > 0 ? value / generation.mw : 0;
          return (
            <li key={key}>
              <GridIcon name={item.icon} size={17} />
              <span>{key === "Hwange" && !thermal ? "Hwange" : item.name}</span>
              <span className={styles.track}>
                <span style={{ width: fraction * 100 + "%" }} />
              </span>
              <b>
                {fmt(value)} <small>MW</small>
              </b>
              <span>{generation.mw ? Math.round(fraction * 100) + "%" : "—"}</span>
            </li>
          );
        })}
      </ul>
      <div className={styles.note}>
        <a href={generation.url}>
          {generation.label} <GridIcon name="external" size={12} />
        </a>
        <span>{generation.age}</span>
      </div>
    </>
  );
}

function ForecastPanel({
  period,
  kind,
  age,
}: {
  period: ForecastHour[];
  kind: "gap" | "demand";
  age: string;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const isGap = kind === "gap";
  const peak = period.reduce((max, h, i) => (h.demandMw > period[max].demandMw ? i : max), 0);
  const points = period.flatMap((h) => {
    const value = isGap ? h.shortfallMw : h.demandMw;
    return value === null
      ? []
      : [{ value, title: stamp(h.targetAt), label: String(h.hour).padStart(2, "0") + ":00" }];
  });
  const index = selected ?? peak;
  return (
    <Panel
      title={isGap ? "Estimated shortfall before imports" : "Estimated electricity demand"}
      href="/outlook"
    >
      {points.length === period.length && period.length > 1 ? (
        <>
          <Value amount={fmt(points[index].value)}>
            <small>
              {selected === null
                ? isGap && points[index].value === 0
                  ? "No estimated gap"
                  : "Peak · " +
                    day(period[index].targetAt).slice(0, -5) +
                    " · " +
                    points[index].label +
                    " CAT"
                : points[index].label + " CAT"}
            </small>
          </Value>
          <Plot
            points={points}
            kind={kind}
            baseline={isGap ? null : period[0].supplyMw}
            selected={selected}
            onSelect={setSelected}
          />
          <div className={styles.note}>
            {isGap ? (
              <span>Undated ZPC supply held constant</span>
            ) : period[0].supplyMw !== null ? (
              <span className={styles.baseline}>Est. supply {fmt(period[0].supplyMw)} MW</span>
            ) : (
              <span>Supply unavailable</span>
            )}
            <span>{age}</span>
          </div>
        </>
      ) : (
        <p className="empty">{isGap ? "No supply estimate available." : "No hourly estimates available."}</p>
      )}
    </Panel>
  );
}

function LakePanel({ history, lake }: { history: Sample[]; lake: Props["lake"] }) {
  const [selected, setSelected] = useState<number | null>(null);
  const change = history.length > 1 ? history.at(-1)!.level - history[0].level : null;
  const points = history.map((d) => ({
    value: d.level,
    title: day(d.date),
    label: day(d.date).slice(0, -5),
  }));
  return (
    <Panel title="Lake Kariba elevation" href="/kariba">
      {lake ? (
        <>
          <Value amount={(selected === null ? lake.level : points[selected].value).toFixed(2)} unit="m">
            {selected !== null ? (
              <small>{points[selected].label}</small>
            ) : (
              change !== null && (
                <small>
                  {change > 0 ? "+" : ""}
                  {change.toFixed(2)} m
                </small>
              )
            )}
          </Value>
          {points.length > 1 ? (
            <Plot points={points} kind="water" selected={selected} onSelect={setSelected} />
          ) : (
            <p className="empty">Awaiting more daily readings.</p>
          )}
          <div className={styles.note}>
            <span>{lake.storage === null ? "Storage unavailable" : lake.storage + "% usable storage"}</span>
            <span>ZRA · {lake.age}</span>
          </div>
        </>
      ) : (
        <p className="empty">No lake reading available.</p>
      )}
    </Panel>
  );
}

function Select({
  label,
  value,
  set,
  options,
}: {
  label: string;
  value: string;
  set: (v: string) => void;
  options: string[];
}) {
  return (
    <label className={styles.picker}>
      {label} <b>{value}</b> <GridIcon name="chevronDown" size={13} />
      <select aria-label={label} value={value} onChange={(e) => set(e.target.value)}>
        {options.map((v) => (
          <option key={v}>{v}</option>
        ))}
      </select>
    </label>
  );
}

export default function OverviewCharts({ current, alternative, history, lake, hours, forecastAge }: Props) {
  const [source, setSource] = useState(current ? "ZPC" : "ZESA");
  const [range, setRange] = useState("24 hours");
  const [days, setDays] = useState("14 days");
  const period = hours.slice(0, parseInt(range));
  const readings = history.slice(-parseInt(days));
  const generation = source === "ZPC" ? current : alternative;
  return (
    <>
      <div className={styles.filters}>
        {hours.length > 0 && (
          <Select
            label="Outlook"
            options={["24 hours", "12 hours", "6 hours"]}
            value={range}
            set={setRange}
          />
        )}
        {current && alternative && (
          <Select label="Generation" options={["ZPC", "ZESA"]} value={source} set={setSource} />
        )}
        {history.length > 7 && (
          <Select label="Lake trend" options={["14 days", "7 days"]} value={days} set={setDays} />
        )}
      </div>
      <div className={styles.grid}>
        <Panel title="Domestic generation" href="/#generation">
          {generation ? (
            <GenerationBars generation={generation} />
          ) : (
            <p className="empty">No reported generation available.</p>
          )}
        </Panel>
        <ForecastPanel key={"demand" + range} kind="demand" period={period} age={forecastAge} />
        <ForecastPanel key={"gap" + range} kind="gap" period={period} age={forecastAge} />
        <LakePanel key={days} history={readings} lake={lake} />
      </div>
    </>
  );
}
