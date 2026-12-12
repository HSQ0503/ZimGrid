import assert from "node:assert/strict";
import test from "node:test";
import {
  allocation, hydrology, hydroPowerMw, karibaScenarios, outlook, peakHoursUrl,
  profileUrl, sapp, scoreSupply, simulate, waterBalance, type Generation,
} from "../src/model";
import evidence from "./fixtures/model/documents.json";

test("pinned source values match the transcribed report tables", () => {
  assert.equal(sapp.peakMw, evidence.sapp.potentialPeakWithoutSheddingMw);
  assert.equal(sapp.importsMw, evidence.sapp.firmImportsEstimateMw);
  assert.equal(sapp.url, evidence.sapp.url);
  assert.equal(allocation.bcm, evidence.zraMeeting.allocationsBcm[2027]);
  assert.equal(allocation.previousBcm, evidence.zraMeeting.allocationsBcm[2026]);
  assert.equal(allocation.url, evidence.zraMeeting.url);
  assert.equal(peakHoursUrl, evidence.zetdc.url);
  assert.equal(profileUrl, evidence.idbz.url);
  assert.deepEqual(hydrology.dryBcm, evidence.zra2024.grossMonthlyInflowsBcm);
  assert.deepEqual(hydrology.wetBcm, evidence.zra2023.grossMonthlyInflowsBcm);
});

test("the observed 2024 water balance reconciles to ZRA's closing storage", () => {
  const zra = evidence.zra2024;
  const result = waterBalance({
    openingM3: zra.openingBcm * 1e9,
    capacityM3: hydrology.capacityBcm * 1e9,
    inflowM3: (zra.upperCatchmentBcm + zra.lowerCatchmentBcm) * 1e9,
    evaporationM3: zra.evaporationBcm * 1e9,
    turbineRequestM3: zra.turbineBcm * 1e9,
    spillRequestM3: zra.spillBcm * 1e9,
  });
  assert.ok(Math.abs(result.closingM3 / 1e9 - zra.closingBcm) < 1e-9);
});

test("no water is created at empty storage or lost at full capacity", () => {
  const budget = { openingM3: 12, capacityM3: 15, inflowM3: 11, evaporationM3: 2, turbineRequestM3: 4 };
  assert.deepEqual(waterBalance(budget), { closingM3: 15, evaporatedM3: 2, turbineM3: 4, spillageM3: 2 });
  assert.deepEqual(waterBalance({ ...budget, turbineRequestM3: 60, spillRequestM3: 3 }),
    { closingM3: 0, evaporatedM3: 2, turbineM3: 18, spillageM3: 3 });
  assert.throws(() => waterBalance({ ...budget, inflowM3: NaN }), RangeError);
});

test("hydropower is in MW and uses efficiency as a fraction", () => {
  // 0.9 × 1,000 × 9.81 × 100 × 80 = 70,632,000 watts.
  assert.equal(hydroPowerMw(100, 80, 0.9), 70.632);
  assert.equal(hydroPowerMw(0, 100, 1), 0);
  assert.throws(() => hydroPowerMw(40, -90), RangeError);
  assert.throws(() => hydroPowerMw(40, 90, 90), RangeError);
});

test("the first projection crosses the change in water allocation on 1 January", () => {
  const start = { date: "2026-12-07", level: 479.29, storage: 26.66, inflowM3s: null };
  const [dry, central, wet] = karibaScenarios(start);
  assert.deepEqual(central.months.map((p) => p.date), ["2027-01-06", "2027-02-05", "2027-03-07"]);
  const gross = 64.8 * 0.2666 + 24 * 1.08 / 31 + 6 * 4.7 / 31;
  const releases = (24 * 36 + 6 * 23 + 30 * 9) / 365;
  assert.ok(Math.abs(dry.months[0].storage - 100 * (gross - releases) / 64.8) < 1e-8);
  assert.ok(dry.months[2].level < central.months[2].level && central.months[2].level < wet.months[2].level);
  assert.ok(central.months[0].powerMw > central.months[1].powerMw);
  const withGauge = karibaScenarios({ ...start, inflowM3s: 500 });
  assert.notEqual(withGauge[0].months[0].level, dry.months[0].level);
  assert.deepEqual(karibaScenarios({ ...start, date: "2027-12-31" })[0].months, []);
  assert.throws(() => karibaScenarios({ ...start, level: 475 }), RangeError);
});

test("simulator counts each source once and distinguishes deficit and surplus", () => {
  const mix = { karibaMw: 400, thermalMw: 850, importsMw: 130, ippMw: 20, demandMw: 1600 };
  assert.deepEqual(simulate(mix), { supplyMw: 1400, shortfallMw: 200, surplusMw: 0 });
  assert.deepEqual(simulate({ ...mix, importsMw: 360 }), { supplyMw: 1630, shortfallMw: 0, surplusMw: 30 });
  assert.throws(() => simulate({ ...mix, importsMw: NaN }), RangeError);
});

const issue = "2026-12-12T18:05:00Z";
const generation: Generation = { source: "zpc", observedAt: null, collectedAt: "2026-12-12T18:00:00Z", mw: 1500 };

test("next 24 full hours in CAT include both peaks and no assumed imports", () => {
  const forecast = outlook(issue, generation);
  assert.equal(forecast.hours.length, 24);
  assert.equal(forecast.hours[0].hour, 21);
  assert.equal(forecast.hours[3].hour, 0);
  assert.equal(forecast.hours[12].demandMw, Math.round(1693 * 0.85));
  assert.deepEqual(forecast.hours[22], {
    targetAt: "2026-12-13T17:00:00.000Z", hour: 19, demandMw: 1693, supplyMw: 1500, shortfallMw: 193,
  });
  assert.match(forecast.warnings.join(" "), /no observation time/);
});

test("missing, stale and future readings are never used as supply", () => {
  for (const input of [
    null,
    { ...generation, collectedAt: "2026-12-12T14:00:00Z" },
    { ...generation, publishedAt: "2026-10-01T07:00:00+02:00" },
    { ...generation, observedAt: "2026-12-12" },
    { ...generation, collectedAt: "2026-12-12T19:00:00Z" },
    { ...generation, mw: NaN },
  ]) {
    const forecast = outlook(issue, input);
    assert.ok(forecast.hours.every((h) => h.supplyMw === null && h.shortfallMw === null));
    assert.ok(forecast.warnings.length > 0);
  }
  assert.equal(outlook(issue, { ...generation, mw: 0 }).hours[0].supplyMw, 0);
});

test("only later readings from the same source and target window are scored", () => {
  const forecast = outlook(issue, generation);
  const later = { ...generation, mw: 1540, collectedAt: "2026-12-12T20:05:00Z" };
  assert.equal(scoreSupply(forecast, generation), null);
  assert.equal(scoreSupply(forecast, { ...later, source: "zesa" }), null);
  assert.equal(scoreSupply(forecast, { ...later, observedAt: issue }), null);
  assert.equal(scoreSupply(forecast, { ...later, collectedAt: "2026-12-13T19:00:00Z" }), null);
  assert.equal(scoreSupply(outlook(issue, null), later), null);
  assert.deepEqual(scoreSupply(forecast, later), {
    targetAt: "2026-12-12T20:00:00.000Z", actualMw: 1540, errorMw: -40, absoluteErrorMw: 40, basis: "snapshot",
  });
  const observed = scoreSupply(forecast, { ...later, observedAt: "2026-12-12T19:45:00Z" });
  assert.equal(observed?.basis, "observation");
  assert.equal(observed?.targetAt, "2026-12-12T19:00:00.000Z");
});
