import { peakHoursUrl, profileUrl, sapp } from "./references";

const hourMs = 3600000;
// Percent of the monthly potential peak by CAT hour. These are assumptions.
const loadPercent = [
  58, 58, 59, 60, 62, 65, 70, 78, 83, 85, 83, 78, 73, 72, 72, 72, 74, 79, 92, 100, 91, 76, 66, 60,
] as const;

export type Generation = {
  source: string;
  mw: number;
  observedAt: string | null;
  publishedAt?: string | null;
  collectedAt: string;
};

export type ForecastHour = {
  targetAt: string;
  hour: number;
  demandMw: number;
  supplyMw: number | null;
  shortfallMw: number | null;
};

export type Forecast = {
  issuedAt: string;
  inputs: {
    generation: Generation | null;
    version: string;
    peakMw: number;
    period: string;
    profile: readonly number[];
    demandCases?: import("./resident").DemandCase[];
    sources: string[];
  };
  hours: ForecastHour[];
  warnings: string[];
};

function timestamp(value: string) {
  // A calendar day alone cannot be used as an hourly observation.
  return /T\d{2}:\d{2}.*(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? Date.parse(value) : NaN;
}

function validReading(input: Generation, asOf: number) {
  const collected = timestamp(input.collectedAt);
  if (!input.source || !Number.isFinite(input.mw) || input.mw < 0) return false;
  if (!Number.isFinite(collected) || collected > asOf || asOf - collected > 2 * hourMs) return false;
  return [input.observedAt, input.publishedAt].every((value) => {
    if (value == null) return true;
    const time = timestamp(value);
    return time <= collected && asOf - time <= 24 * hourMs;
  });
}

function supplyAt(input: Generation | null, issued: number, warnings: string[]) {
  if (!input || !validReading(input, issued)) {
    warnings.push("Generation is missing, stale or invalid. No supply estimate is available.");
    return null;
  }
  if (!input.observedAt) warnings.push("The source gives no observation time. The reading may be old.");
  return input.mw;
}

export function outlook(issuedAt: string, input: Generation | null): Forecast {
  const issued = timestamp(issuedAt);
  if (!Number.isFinite(issued)) throw new RangeError("Issue time needs a timestamp with a time zone");
  const warnings: string[] = [];
  const supplyMw = supplyAt(input, issued, warnings);
  const hours = loadPercent.map((_, index) => {
    const target = new Date((Math.floor(issued / hourMs) + 1 + index) * hourMs);
    const hour = (target.getUTCHours() + 2) % 24;
    const demandMw = Math.round((sapp.peakMw * loadPercent[hour]) / 100);
    const shortfallMw = supplyMw === null ? null : Math.max(0, demandMw - supplyMw);
    return { targetAt: target.toISOString(), hour, demandMw, supplyMw, shortfallMw };
  });
  return {
    issuedAt,
    inputs: {
      generation: input && { ...input },
      version: "domestic-persistence-v1",
      period: sapp.period,
      peakMw: sapp.peakMw,
      profile: [...loadPercent],
      sources: [sapp.url, peakHoursUrl, profileUrl],
    },
    hours,
    warnings,
  };
}

export type Score = {
  targetAt: string;
  actualMw: number;
  errorMw: number;
  absoluteErrorMw: number;
  basis: "observation" | "snapshot";
};

export function scoreSupply(forecast: Forecast, reading: Generation): Score | null {
  const issued = timestamp(forecast.issuedAt);
  const collected = timestamp(reading.collectedAt);
  if (reading.source !== forecast.inputs.generation?.source || !(collected > issued)) return null;
  if (!validReading(reading, collected)) return null;
  const time = timestamp(reading.observedAt ?? reading.publishedAt ?? reading.collectedAt);
  if (!(time > issued)) return null;
  const hour = forecast.hours.find(({ targetAt }) => {
    const target = timestamp(targetAt);
    return time >= target && time < target + hourMs;
  });
  if (!hour || hour.supplyMw === null) return null;
  const errorMw = hour.supplyMw - reading.mw;
  return {
    targetAt: hour.targetAt,
    actualMw: reading.mw,
    errorMw,
    absoluteErrorMw: Math.abs(errorMw),
    basis: reading.observedAt ? "observation" : "snapshot",
  };
}
