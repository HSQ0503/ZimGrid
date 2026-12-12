import test from "node:test";
import assert from "node:assert/strict";
import { GET } from "../src/app/api/collect/[group]/route";
import { catDate, day } from "../src/lib/time";
import { operatingFraction } from "../src/components/kariba/levels";
import { heightOf } from "../src/components/kariba/landscape";
import { save } from "../src/server/collect";
import { sources } from "../src/data";
import { briefingContext } from "../src/server/news";
import type { Row } from "../src/server/store";

test("the hourly endpoint refuses requests without a valid cron secret before any I/O", async () => {
  const params = Promise.resolve({ group: "power" });
  const url = "https://example.org/api/collect/power";
  const response = await GET(new Request(url), { params });
  assert.equal(response.status, 401);
  assert.equal(
    (await GET(new Request(url, { headers: { authorization: "Bearer invalid" } }), { params })).status,
    401,
  );
});

test("invalid upstream HTML cannot reach the write step", async () => {
  await assert.rejects(
    save(sources[0], "<title>Offline</title>", new Date().toISOString()),
    /ZRA reporting period/,
  );
});

test("a midnight ZRA date remains on the correct reporting day after Postgres UTC conversion", () => {
  assert.equal(catDate("2026-12-06T22:00:00Z"), "2026-12-07");
  assert.equal(day("2026-12-06T22:00:00Z"), "7 Dec 2026");
});

test("the dam uses the same linear operating range as the diagram", () => {
  assert.equal(operatingFraction(475.5), 0);
  assert.equal(operatingFraction(488.5), 1);
  assert.equal(operatingFraction(482), 0.5);
  const height = heightOf(479.29);
  assert.ok(Math.abs((height - heightOf(475.5)) / (heightOf(488.5) - heightOf(475.5)) - 3.79 / 13) < 1e-8);
});

test("briefings expire on changed readings, while unchanged values keep the original daily text", () => {
  const timestamp = new Date().toISOString();
  const levels = [{ date: "2026-12-07", level: 479.29, storage: 26.66 }];
  const rows: Row[] = ["Kariba", "Hwange", "Hwange 7&8", "IPPs"].map((entity, i) => ({
    source_id: "zpc",
    snapshot_id: 1,
    url: "https://zpc.co.zw/",
    kind: "generation",
    entity,
    observed_at: null,
    published_at: null,
    collected_at: timestamp,
    metrics: { mw: [825, 400, 0, 63][i] },
  }));
  const context = (data: Row[]) => briefingContext(data, levels, [], undefined, timestamp);
  const first = context(rows);
  assert.equal(first.inputs.generation?.domesticMw, 1288);
  assert.equal(context(rows.map((r) => ({ ...r, snapshot_id: 2 }))).id, first.id);
  assert.notEqual(context(rows.map((r) => ({ ...r, metrics: { mw: 420 } }))).id, first.id);
  assert.notEqual(context(rows.slice(1)).id, first.id);
  assert.notEqual(briefingContext(rows, [], [], undefined, timestamp).id, first.id);
  assert.equal(
    context(rows.map((r) => ({ ...r, collected_at: "2020-01-01T00:00:00Z" }))).inputs.generation,
    null,
  );
});
