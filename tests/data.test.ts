import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { sources } from "../src/data";

function fixture(id: string) {
  const source = sources.find((s) => s.id === id);
  assert.ok(source);
  const file = id + (id === "open-meteo" ? ".json" : ".html");
  const raw = readFileSync("tests/fixtures/" + file, "utf8");
  return { raw, parse: source.parse, rows: source.parse(raw) };
}

test("refuses outage pages instead of returning fallbacks", () => {
  for (const { parse } of sources) {
    assert.throws(() => parse("<html><h1>Offline</h1></html>"));
  }
});

test("ZRA lake table uses the published reporting period and both year columns", () => {
  const { rows, parse, raw } = fixture("zra-lake");
  assert.equal(rows.length, 28);
  const readings = (year: number) => rows.find((r) => r.observedAt === year + "-12-07T00:00:00+02:00");
  assert.deepEqual(readings(2026)?.values, { elevationM: 479.29, storagePct: 26.66 });
  assert.deepEqual(readings(2025)?.values, { elevationM: 476.34, storagePct: 5.83 });
  assert.throws(() => parse(raw.replace("26.66%", "")));
  assert.throws(() => parse(raw.replace("7-Dec", "9-Dec")));
  assert.throws(() => parse(raw.replace("479.29", "0")));
});

test("ZRA flow excludes conflicting duplicates and keeps Victoria Falls separate", () => {
  const { rows } = fixture("zra-river");
  assert.equal(rows.length, 80);
  assert.equal(rows.some((r) => r.entity === "Ngonye" && r.observedAt?.startsWith("2026-11-26")), false);
  const latest = rows.filter((r) => r.observedAt?.startsWith("2026-12-07"));
  assert.deepEqual(latest.map((r) => [r.entity, r.values.flowM3s]),
    [["Chavuma", 147], ["Ngonye", 335], ["Victoria Falls", 346]]);
});

test("ZRA discharge skips unreported days and preserves explicit zero spill", () => {
  const { rows, parse, raw } = fixture("zra-reservoir");
  assert.equal(rows.length, 6);
  assert.equal(rows.at(-1)?.observedAt, "2026-12-06T00:00:00+02:00");
  assert.deepEqual(rows.at(-1)?.values, {
    turbineM3s: 1382, spillageM3s: 0, outflowM3s: 1382, liveStorageBcm: 17.37, storagePct: 26.8,
  });
  assert.throws(() => parse(raw.replace("1,382", "1,383")));
  assert.throws(() => parse(raw.replace("<td>0</td>", "<td></td>")));
});

test("ZPC's undated figures include explicit zero, never a missing station", () => {
  const { rows, parse, raw } = fixture("zpc");
  assert.deepEqual(rows.map((r) => [r.entity, r.values.mw]),
    [["Kariba", 825], ["Hwange", 400], ["Hwange 7&8", 0], ["IPPs", 63]]);
  assert.ok(rows.every((r) => r.observedAt === null && r.publishedAt === null));
  assert.throws(() => parse(raw.replace(">0MW", ">MW")));
  assert.throws(() => parse(raw.replace("825MW", "825kW")));
});

test("ZESA last update is a publication time in CAT and the total must reconcile", () => {
  const { rows, parse, raw } = fixture("zesa");
  assert.deepEqual(rows.map((r) => [r.entity, r.values.mw]),
    [["Hwange", 826], ["IPPs", 61], ["Kariba", 415]]);
  assert.ok(rows.every((r) => r.observedAt === null && r.publishedAt === "2026-10-07T12:27:00+02:00"));
  assert.throws(() => parse(raw.replace("1,302", "1,303")));
  assert.throws(() => parse(raw.replace("07 Oct", "31 Feb")));
});

test("Open-Meteo reports Harare model validity in UTC with checked units", () => {
  const { rows, parse, raw } = fixture("open-meteo");
  assert.equal(rows[0].observedAt, "2026-12-12T17:30:00Z");
  assert.deepEqual(rows[0].values, {
    temperatureC: 24.5, rainMm: 0, cloudPct: 0, radiationWm2: 0, windKmh: 1.7, intervalSeconds: 900,
  });
  assert.throws(() => parse(raw.replace("km/h", "mph")));
  assert.throws(() => parse(raw.replace("24.5", "null")));
});
