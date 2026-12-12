import assert from "node:assert/strict";
import test from "node:test";
import { contactCentre, serviceArea, serviceAreaForPlace, utilityLinks } from "../src/service-areas";
import { localities, towns } from "../src/service-areas/directory";
import contacts from "./fixtures/areas/contacts.json";
import directory from "./fixtures/areas/directory.json";

test("ZETDC service listings resolve to the cited PDF page and region", () => {
  for (const sample of directory.rows) {
    const [town, suburb, ...expected] = sample;
    const entry = serviceArea(String(town), suburb === null ? null : String(suburb));
    assert.ok(entry, JSON.stringify(sample));
    const { region, district, centre, sourceUrl, regionUrl } = entry;
    assert.deepEqual([region, district, centre, Number(sourceUrl.split("#page=")[1])], expected);
    assert.equal(sourceUrl.split("#")[0], directory.source);
    assert.equal(regionUrl, contacts.offices[region].url);
  }
});

test("every scope is unambiguous and only uses the utility's own service districts", () => {
  for (const [city, rows] of Object.entries({ nationwide: towns, ...localities })) {
    const names = new Set<string>();
    for (const [page, region, district, centre, entries] of rows) {
      if (district) assert.ok(contacts.directory.districts[region].includes(district), district);
      for (const place of entries) {
        const key = place.toLowerCase().replace(/[\s.'’-]+/g, "");
        assert.ok(!names.has(key), city + "/" + place);
        names.add(key);
        const entry = city === "nationwide" ? serviceArea(place) : serviceArea(city, place);
        assert.ok(entry);
        assert.equal(entry.sourceUrl, directory.source + "#page=" + page);
        assert.deepEqual([entry.region, entry.district, entry.centre], [region, district, centre]);
      }
    }
  }
});

test("contact details agree with the ZETDC contact page and ZESA bulletin", () => {
  assert.equal(utilityLinks.contacts, contacts.national.url);
  assert.equal(utilityLinks.regions, contacts.directory.url);
  assert.equal(contactCentre.phone, contacts.national.phones[0]);
  assert.ok(contacts.national.phones.includes(contactCentre.alternate));
  assert.equal(contactCentre.email, contacts.national.email);
  assert.equal(contactCentre.whatsapp, contacts.national.whatsapp);
  assert.equal(new URL(utilityLinks.app).searchParams.get("id"), "com.zetdc.outages");
});

test("exact names tolerate punctuation, spacing and Mt abbreviation without fuzzy matches", () => {
  assert.equal(serviceArea(" Harare ", "mt.  pleasant")?.centre, "Borrowdale");
  assert.equal(serviceArea("Mt Darwin")?.district, "Bindura");
  assert.equal(serviceArea("BEIT-BRIDGE")?.region, "Western");
  assert.equal(serviceArea("Harare", "Borrowdale Brooke Drive")?.district, null);
  assert.equal(serviceArea("Harare", "Highlands")?.centre, null);
  assert.equal(serviceArea(null), null);
  assert.equal(serviceArea("Hillside"), null);
  assert.equal(serviceArea("Harare Road"), null);
  assert.equal(serviceArea("Chivhu"), null);
});

test("a locality named in a metropolitan province can differ from the nearest OSM town", () => {
  const place = { name: "Greendale", kind: "suburb", city: "Epworth", region: "Harare Province" };
  for (const region of ["Harare Province", "Harare"]) {
    const listed = serviceAreaForPlace({ ...place, region });
    assert.equal(listed?.basis, "locality");
    assert.equal(listed?.locality, "Greendale");
    assert.equal(listed?.town, "Harare");
    assert.equal(listed?.centre, "Mabvuku");
  }
  const otherCity = { ...place, region: "Bulawayo Province", name: "Hillside", city: "Bulawayo" };
  assert.equal(serviceAreaForPlace(otherCity)?.district, "Bulawayo East");
  assert.equal(serviceAreaForPlace({ ...otherCity, region: "Harare" })?.district, "Harare East");
});

test("a street name is never treated as a suburb and a nearby town cannot select an office", () => {
  const place = { name: "Borrowdale", kind: "street", city: "Chitungwiza", region: "Harare Province" };
  const listing = serviceAreaForPlace(place);
  assert.equal(listing?.basis, "nearby");
  assert.equal(listing?.centre, null);
  assert.equal(listing?.locality, null);
  assert.equal(listing?.district, null);
  assert.equal(serviceAreaForPlace({ ...place, city: null }), null);
  assert.equal(serviceAreaForPlace({ ...place, kind: "hamlet" }), null);
  assert.equal(serviceAreaForPlace({ ...place, kind: "town", name: "Unknown" }), null);
  const ruwa = serviceAreaForPlace({ name: "Ruwa", kind: "town", city: null, region: "Mashonaland East" });
  assert.equal(ruwa?.region, "Harare");
  assert.equal(ruwa?.basis, "town");
});
