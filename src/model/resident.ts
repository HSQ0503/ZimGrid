import type { Place } from "@/places";
import { serviceArea } from "@/service-areas";
import type { Forecast } from "./outlook";
import { sapp } from "./references";

const hour = 3_600_000;
export const periods = [6, 12, 24] as const;
export type Period = (typeof periods)[number];

// Table 1, Zimbabwe/ZESA row. Each peak stays paired with its own firm import estimate.
function report(month: string, number: string, page: number, peakMw: number, importsMw: number) {
  return {
    period: month + " 2026",
    peakMw,
    importsMw,
    url:
      "https://www.sapp.co.zw/sites/default/files/R" +
      number +
      "-SAPP%20MONTHLY%20REPORT%20" +
      month.toUpperCase() +
      "%202026.pdf#page=" +
      page,
  };
}
export const cases = [
  report("January", "01", 8, 2067, 50),
  report("February", "02", 7, 1767, 200),
  report("April", "04", 7, 1667, 150),
  report("May", "05", 6, 1667, 150),
  { period: sapp.period, peakMw: sapp.peakMw, importsMw: sapp.importsMw, url: sapp.url },
];
export type DemandCase = (typeof cases)[number];
export type AreaNotice = {
  id: string;
  areas: string[];
  startsAt: string;
  endsAt: string;
  url: string;
  type: "maintenance" | "load_shedding";
};
export type Check = { id: string; checkedAt: string | null; unresolved: number; failed: boolean };
export type Feed = { boards: Check[]; notices: AreaNotice[] };
export type Stress = "yes" | "mixed" | "no" | "unknown";
export type Pressure = { start: string; end: string; stress: Stress };
export type Report = { issuedAt: string; collectedAt: string | null; hours: Pressure[] };

export function assessPressure(output: number | null, weight: number, inputs: DemandCase[]): Stress {
  if (
    output === null ||
    !Number.isFinite(output) ||
    output < 0 ||
    !(weight > 0 && weight <= 100) ||
    inputs.length === 0
  )
    return "unknown";
  if (
    inputs.some(
      (c) => !Number.isFinite(c.importsMw) || c.importsMw < 0 || !Number.isFinite(c.peakMw) || c.peakMw <= 0,
    )
  )
    return "unknown";
  const gaps = inputs.filter((c) => Math.round((c.peakMw * weight) / 100) > output + c.importsMw).length;
  return gaps === inputs.length ? "yes" : gaps === 0 ? "no" : "mixed";
}

export function scenarioReport(forecast: Forecast): Report {
  return {
    issuedAt: forecast.issuedAt,
    collectedAt: forecast.inputs.generation?.collectedAt ?? null,
    hours: forecast.hours.map((h) => ({
      start: h.targetAt,
      end: new Date(Date.parse(h.targetAt) + hour).toISOString(),
      stress: assessPressure(
        h.supplyMw,
        forecast.inputs.profile[h.hour],
        forecast.inputs.demandCases ?? cases,
      ),
    })),
  };
}

export function fresh(iso: string | null, now: number) {
  if (!iso) return false;
  const elapsed = now - Date.parse(iso);
  return elapsed >= 0 && elapsed <= 2 * hour;
}

export function national(report: Report | null, now: number, period: Period) {
  const missing = { status: "unknown" as Stress, windows: [] as Pressure[] };
  if (!report || !fresh(report.issuedAt, now) || !fresh(report.collectedAt, now)) return missing;
  // Show only full forecast hours still ahead, never stretch an old forecast.
  const next = (Math.floor(now / hour) + 1) * hour;
  const hours = report.hours.filter(
    (h) => Date.parse(h.start) >= next && Date.parse(h.start) < next + period * hour,
  );
  if (
    !hours.length ||
    hours.some((h, i) => h.stress === "unknown" || Date.parse(h.start) !== next + i * hour)
  )
    return missing;
  const status: Stress = hours.some((h) => h.stress === "yes")
    ? "yes"
    : hours.length !== period
      ? "unknown"
      : hours.some((h) => h.stress === "mixed")
        ? "mixed"
        : "no";
  const windows: Pressure[] = [];
  for (const h of hours) {
    if (h.stress !== status || status === "no" || status === "unknown") continue;
    const last = windows.at(-1);
    if (last && last.end === h.start) last.end = h.end;
    else windows.push({ ...h });
  }
  return { status, windows };
}

function normalize(area: string) {
  return area
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}|['’]/gu, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim()
    .replace(/\bmt\b/g, "mount")
    .replace(/\brd\b/g, "road")
    .replace(/\bave\b/g, "avenue")
    .replace(/\bst\b/g, "street");
}

export type SelectedArea = Place & { ambiguous?: boolean };

function match(place: SelectedArea, areas: string[]) {
  const name = normalize(place.name);
  const contexts = [place.city, place.region?.replace(/ province$/i, "")].flatMap((t) =>
    t ? [normalize(t)] : [],
  );
  let related = false;
  for (const area of areas) {
    const text = normalize(area);
    if (!text || !name) continue;
    if (contexts.some((t) => text === name + " " + t || text === t + " " + name)) return "named";
    if (text === name) {
      if (place.ambiguous || place.kind === "street" || place.kind === "village" || place.kind === "hamlet")
        related = true;
      else return "named";
    }
    // A locality in the utility's directory is a lead for a city search, never citywide evidence.
    const citySearch = place.kind === "city" || place.kind === "town";
    const widerArea = contexts.some(
      (t) =>
        text === t ||
        text === t + " suburbs" ||
        text === t + " district" ||
        text === "parts of " + t ||
        text === "city of " + t ||
        text === t + " province",
    );
    if (
      widerArea ||
      (" " + text + " ").includes(" " + name + " ") ||
      (citySearch && serviceArea(place.name, area)?.locality)
    )
      related = true;
  }
  return related ? "possible" : "none";
}

export function assessLocation(place: SelectedArea, feed: Feed | null, now: number, period: Period) {
  const through = now + period * hour;
  const checks = feed?.boards ?? [];
  const current = (id: string) => checks.find((c) => c.id === id && !c.failed && fresh(c.checkedAt, now));
  const official = current("zetdc-notices"),
    secondary = current("zesa-notices");
  const notices = (feed?.notices ?? [])
    .filter(
      (n) =>
        Date.parse(n.startsAt) < through &&
        Date.parse(n.endsAt) > now &&
        Date.parse(n.endsAt) > Date.parse(n.startsAt),
    )
    .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt));
  const named = notices.filter((n) => match(place, n.areas) === "named");
  const possible = notices.filter((n) => match(place, n.areas) === "possible");
  const incomplete = !official || !secondary || checks.some((c) => c.unresolved > 0);
  const status: "listed" | "unknown" | "possible" | "clear-list" =
    official && !official.unresolved && named.length
      ? "listed"
      : incomplete
        ? "unknown"
        : possible.length
          ? "possible"
          : "clear-list";
  return { status, named, possible, incomplete, noticesInWindow: notices.length };
}
