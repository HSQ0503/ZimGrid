import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { gzipSync } from "node:zlib";
import { findPlaces, loadPlaces, preparePlaces } from "../src/places";

const file = readFileSync("public/places/zw.json", "utf8");
const index = preparePlaces(JSON.parse(file));
const first = (query: string) => findPlaces(index, query)[0];

test("Zimbabwe index covers ten provinces and broad settlements without neighbouring towns", () => {
  assert.equal(new Set(index.records.map((r) => r.place.region)).size, 10);
  assert.ok(index.records.length > 7000);
  assert.ok(gzipSync(file).length < 120_000);
  for (const { place: p } of index.records) {
    assert.ok(p.name && p.region && p.kind);
    assert.ok(p.lat >= -22.5 && p.lat <= -15.5 && p.lon >= 25.2 && p.lon <= 33.1);
  }
  for (const town of [
    "Harare",
    "Bulawayo",
    "Mutare",
    "Gweru",
    "Masvingo",
    "Hwange",
    "Kadoma",
    "Victoria Falls",
    "Chinhoyi",
    "Chitungwiza",
    "Beitbridge",
    "Kariba",
  ]) {
    assert.equal(first(town)?.name, town);
  }
  for (const excluded of ["Espungabera", "Chicualacuala", "Aldeia Chuchamano"]) {
    assert.ok(!index.records.some(({ place }) => place.name === excluded));
  }
});

test("street names resolve to representative areas, independently of a house number", () => {
  const street = first("Borrowdale Road, Harare");
  assert.equal(street.kind, "street");
  assert.equal(street.city, "Harare");
  assert.deepEqual(first("12B Borrowdale Rd., Harare, Zimbabwe"), street);
  assert.deepEqual(first("Stand 999, Borrowdale Road, HRE"), street);
  const other = first("Borrowdale Rd, Bulawayo");
  assert.equal(other.city, "Bulawayo");
  assert.notEqual(street.lat, other.lat);
  assert.ok(findPlaces(index, "Borrowdale road").filter((p) => p.name === "Borrowdale Road").length >= 2);
  assert.equal(first("1st Street, Harare").name, "1st St");
  assert.equal(first("Townsend Rd, BYO").name, "Townsend Road");
});

test("explicit suburbs outrank a road, including spelling and punctuation variants", () => {
  assert.equal(first("Churchill Avenue, Mt. Pleasant, Harare").name, "Mount Pleasant");
  assert.equal(first("Bluffhill Harare").name, "Bluff Hill");
  assert.equal(first("COWDRAY  PARK,  Bulawayo").name, "Cowdray Park");
  assert.equal(first("Bulawayo, Nketa 7").name, "Nketa 7");
  assert.equal(first("St Mary’s, Chitungwiza").name, "St. Mary's");
  assert.equal(first("Glen Lorne").name, "Glen Lorne");
  assert.equal(first("unknown street, Avondale, Harare").name, "Avondale");
  assert.equal(first("Victoria Fa").name, "Victoria Falls");
});

test("unmatched input never invents a street or a settlement", () => {
  for (const query of ["", "    ", "???", "1234", "Zimbabwe", "zzzxxyy", "994 Imaginary Street"]) {
    assert.deepEqual(findPlaces(index, query), []);
  }
  assert.deepEqual(
    findPlaces(index, "Imaginary Street, Harare").map((p) => p.name),
    ["Harare"],
  );
  assert.deepEqual(
    findPlaces(index, "Borrowdale, Bulawayo").map((p) => p.name),
    ["Bulawayo"],
  );
  assert.equal(first("Bulawayo CBD").name, "Bulawayo");
});

test("loading uses one fixed asset request with no query, cookies or referrer", async (t) => {
  const fetch = t.mock.method(globalThis, "fetch", async (path: string, options: RequestInit) => {
    assert.equal(path, "/places/zw.json");
    assert.deepEqual(options, { referrerPolicy: "no-referrer", credentials: "omit" });
    return new Response(file);
  });
  const [a, b] = await Promise.all([loadPlaces(), loadPlaces()]);
  assert.equal(a, b);
  findPlaces(a, "Avondale");
  findPlaces(b, "Khumalo");
  assert.equal(fetch.mock.callCount(), 1);
});
