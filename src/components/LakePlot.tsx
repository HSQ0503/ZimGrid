import { day } from "@/lib/time";
import { WaterLine } from "./Readings";

export type Sample = { date: string; level: number };
export function recentSeries(series: Sample[]) {
  const last = series.at(-1);
  if (!last) return [];
  let first = series.length - 1;
  while (
    first > 0 &&
    Date.parse(series[first].date) - Date.parse(series[first - 1].date) === 86400000 &&
    first > series.length - 14
  )
    first--;
  return series.slice(first);
}

export default function LakePlot({ series }: { series: Sample[] }) {
  const first = series[0],
    last = series.at(-1);
  if (!first || !last || series.length < 2) return <p className="sub">Awaiting more daily readings.</p>;
  const values = series.map((s) => s.level);
  const min = Math.min(...values),
    max = Math.max(...values);
  const y = (value: number) => (max === min ? 46 : 76 - (62 * (value - min)) / (max - min));
  const points = series.map((d, i) => [6 + (i * 388) / (series.length - 1), y(d.level)].join(",")).join(" ");
  return (
    <div className="spark">
      <svg
        role="img"
        aria-label={`Lake level, ${first.level} m on ${day(first.date)} to ${last.level} m on ${day(last.date)}`}
        viewBox="0 0 400 95"
      >
        <defs>
          <linearGradient id="water" x2="0" y2="1">
            <stop stopColor="var(--blue)" stopOpacity=".18" />
            <stop offset="1" stopColor="var(--blue)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d="M6 15H394M6 46H394M6 77H394" stroke="#ffffff25" strokeDasharray="3 5" />
        <polygon points={`6,94 ${points} 394,94`} fill="url(#water)" />
        <WaterLine points={points} />
        <circle cx="394" cy={y(last.level)} r="6" fill="var(--blue)" stroke="var(--panel)" strokeWidth="2" />
      </svg>
      <div className="between sub">
        <span>
          {day(first.date).slice(0, -5)} · {first.level.toFixed(2)} m
        </span>
        <span>{day(last.date).slice(0, -5)}</span>
      </div>
    </div>
  );
}
