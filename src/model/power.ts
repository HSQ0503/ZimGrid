export function positiveOrZero(value: number) {
  if (!Number.isFinite(value) || value < 0) throw new RangeError("Expected a nonnegative number");
  return value;
}

export type Simulation = {
  karibaMw: number;
  thermalMw: number;
  importsMw: number;
  ippMw: number;
  demandMw: number;
};

export function simulate({ karibaMw, thermalMw, importsMw, ippMw, demandMw }: Simulation) {
  const supplyMw = [karibaMw, thermalMw, importsMw, ippMw]
    .reduce((total, mw) => total + positiveOrZero(mw), 0);
  const gapMw = positiveOrZero(demandMw) - supplyMw;
  return { supplyMw, shortfallMw: Math.max(0, gapMw), surplusMw: Math.max(0, -gapMw) };
}

export function hydroPowerMw(flowM3s: number, headM: number, efficiency = 0.9) {
  if (efficiency > 1) throw new RangeError("Efficiency cannot exceed 1");
  return positiveOrZero(efficiency) * 1000 * 9.81 * positiveOrZero(flowM3s) * positiveOrZero(headM) / 1e6;
}
