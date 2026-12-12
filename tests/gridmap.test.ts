import assert from "node:assert/strict";
import test from "node:test";
import data from "../public/gridmap/zimbabwe.json";
import { matchesFor, regions, townContacts } from "../src/components/gridmap/regions";
import { serviceArea } from "../src/service-areas";
import {
  bandFor,
  bounded,
  coarse,
  frameFor,
  groups,
  maxZoom,
  national,
  project,
} from "../src/components/gridmap/geometry";

test("only numeric transmission voltage tags enter a displayed range", () => {
  for (const tag of [undefined, "", "medium", "330 kV", "33000", "132000;330000", "500000"]) {
    assert.equal(bandFor(tag), undefined);
  }
  for (const tag of ["66000", "88000", "110000"]) assert.equal(bandFor(tag), "lower");
  for (const tag of ["132000", "220000"]) assert.equal(bandFor(tag), "middle");
  for (const tag of ["330000", "400000"]) assert.equal(bandFor(tag), "high");
});

test("ZETDC region highlights only use direct directory matches", () => {
  assert.deepEqual(regions, ["Eastern", "Harare", "Northern", "Southern", "Western"]);
  assert.deepEqual(
    matchesFor("Harare")
      .map((t) => t.name)
      .sort(),
    ["Chitungwiza", "Harare"],
  );
  assert.equal(matchesFor("Unknown").length, 0);
  assert.equal(new Set(townContacts.map((t) => t.name)).size, townContacts.length);
  for (const town of data.towns) {
    const contact = serviceArea(town.name);
    const match = townContacts.find((candidate) => candidate.name === town.name);
    assert.equal(match?.region, contact?.basis === "town" ? contact.region : undefined);
  }
});

test("towns and the selected marker use the same national coordinate system", () => {
  assert.deepEqual(coarse(project(31.05, -17.83)), data.towns.find((t) => t.name === "Harare")?.point);
  const harare = project(31.05, -17.83);
  const bulawayo = project(28.58, -20.15);
  assert.ok(harare[0] > bulawayo[0] && harare[1] < bulawayo[1]);
  assert.equal(new Set(data.towns.map((t) => t.name)).size, data.towns.length);
});

test("map data is dated, attributed and has generalized paths in every band", () => {
  assert.ok(Number.isFinite(Date.parse(data.asOf)));
  assert.match(data.credit, /OpenStreetMap contributors/);
  assert.match(data.credit, /Natural Earth/);
  assert.match(data.license, /odbl/);
  for (const { id } of groups) {
    const path = data.lines[id];
    assert.match(path, /^(M\d+,\d+(L\d+,\d+)+)+$/);
    const values = path.match(/\d+/g)!.map(Number);
    assert.ok(values.every((v) => v % 2 === 0));
  }
});

test("the full outline fits a phone and desktop, and zooming out returns home", () => {
  const outline = data.country
    .slice(1, -1)
    .split("L")
    .map((p) => p.split(",").map(Number));
  for (const size of [
    { width: 282, height: 300 },
    { width: 850, height: 530 },
  ]) {
    const frame = frameFor(national, size);
    for (const point of outline) {
      const [x, y] = frame.screen(point);
      assert.ok(x > 0 && x < size.width && y > 0 && y < size.height);
    }
    const focused = frameFor(bounded(620, 320, 2), size);
    assert.deepEqual(focused.screen([620, 320]), [size.width / 2, size.height / 2]);
  }
  assert.deepEqual(bounded(620, 320, Math.SQRT2 * Math.SQRT1_2), national);
  assert.equal(bounded(620, 320, 50).zoom, maxZoom);
});
