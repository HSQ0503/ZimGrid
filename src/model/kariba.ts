import { hydroPowerMw, positiveOrZero } from "./power";
import { allocation, hydrology } from "./references";

const billion = 1e9;
const secondsPerDay = 86400;
const minimumLevel = 475.5;
const maximumLevel = 488.5;

type WaterBudget = {
  openingM3: number;
  capacityM3: number;
  inflowM3: number;
  evaporationM3: number;
  turbineRequestM3: number;
  spillRequestM3?: number;
};

export function waterBalance(budget: WaterBudget) {
  const { openingM3, capacityM3, inflowM3, evaporationM3, turbineRequestM3, spillRequestM3 = 0 } = budget;
  [openingM3, capacityM3, inflowM3, evaporationM3, turbineRequestM3, spillRequestM3].forEach(positiveOrZero);
  if (openingM3 > capacityM3) throw new RangeError("Opening volume exceeds capacity");
  const gross = openingM3 + inflowM3;
  const evaporatedM3 = Math.min(gross, evaporationM3);
  const available = gross - evaporatedM3;
  const spillM3 = Math.min(available, spillRequestM3);
  const turbineM3 = Math.min(available - spillM3, turbineRequestM3);
  const remaining = available - spillM3 - turbineM3;
  return {
    closingM3: Math.min(remaining, capacityM3),
    evaporatedM3,
    turbineM3,
    spillageM3: spillM3 + Math.max(0, remaining - capacityM3),
  };
}

export type Reservoir = {
  date: string;
  level: number;
  storage: number;
  inflowM3s: number | null;
};

type Projection = { date: string; level: number; storage: number; powerMw: number };
type Scenario = { name: "Dry" | "Central" | "Wet"; months: Projection[] };

// Interpolate either side of the actual reading. A single straight line between
// operating limits would move the lake even when the water balance is zero.
function elevation(storage: number, start: Reservoir) {
  if (storage === start.storage) return start.level;
  if (storage < start.storage) {
    return minimumLevel + (start.level - minimumLevel) * storage / start.storage;
  }
  return start.level + (maximumLevel - start.level) * (storage - start.storage) / (100 - start.storage);
}

function inflowVolume(month: number, year: number, weight: number, gauge: number | null, day: number) {
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const seasonal = (hydrology.dryBcm[month] * (1 - weight) + hydrology.wetBcm[month] * weight) * billion / days;
  if (gauge === null || day > 7) return seasonal;
  // Victoria Falls measures the upper catchment. Historically it contributed
  // about four fifths of annual inflow. Taper this proxy over the first week.
  const gaugeWeight = (8 - day) / 7;
  return gauge * secondsPerDay / 0.8 * gaugeWeight + seasonal * (1 - gaugeWeight);
}

function project(start: Reservoir, date: Date, weight: number) {
  const capacityM3 = hydrology.capacityBcm * billion;
  const months: Projection[] = [];
  let volume = capacityM3 * start.storage / 100;
  let level = start.level;
  let accumulatedMw = 0;
  for (let day = 1; day <= 90; day++) {
    date.setUTCDate(date.getUTCDate() + 1);
    const year = date.getUTCFullYear();
    // Do not extrapolate a ministerial allocation beyond its applicable year.
    if (year < allocation.year - 1 || year > allocation.year) break;
    const annualBcm = year === allocation.year ? allocation.bcm : allocation.previousBcm;
    const { closingM3, turbineM3 } = waterBalance({
      openingM3: volume,
      capacityM3,
      inflowM3: inflowVolume(date.getUTCMonth(), year, weight, start.inflowM3s, day),
      evaporationM3: hydrology.annualEvaporationBcm * billion / 365,
      turbineRequestM3: annualBcm * billion / 365,
    });
    volume = closingM3;
    const storage = 100 * volume / capacityM3;
    level = elevation(storage, start);
    // Assume 90 m effective head at elevation 480 m and a fixed tailwater.
    accumulatedMw += hydroPowerMw(turbineM3 / secondsPerDay, level - 390);
    if (day % 30 === 0) {
      months.push({ date: date.toISOString().slice(0, 10), level, storage, powerMw: accumulatedMw / 30 });
      accumulatedMw = 0;
    }
  }
  return months;
}

export function karibaScenarios(input: Reservoir): Scenario[] {
  const date = input.date.slice(0, 10);
  const initial = new Date(date);
  if (!Number.isFinite(initial.getTime()) || initial.toISOString().slice(0, 10) !== date) {
    throw new RangeError("Expected a valid reservoir date");
  }
  if (positiveOrZero(input.level) < minimumLevel || input.level > maximumLevel || positiveOrZero(input.storage) > 100) {
    throw new RangeError("Reservoir reading outside operating range");
  }
  if (input.inflowM3s !== null) positiveOrZero(input.inflowM3s);
  return (["Dry", "Central", "Wet"] as const).map((name, index) => ({
    name,
    months: project(input, new Date(initial), index / 2),
  }));
}
