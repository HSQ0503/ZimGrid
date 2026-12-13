import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  assessLocation,
  assessPressure,
  cases,
  national,
  scenarioReport,
  type AreaNotice,
  type Feed,
  type SelectedArea,
} from "../src/model/resident";
import { outlook } from "../src/model/outlook";
import { zesaNeedsReview } from "../src/data/boards";
import { validateNotice } from "../src/ai/extraction";
import { listings, noticeFeeds } from "../src/ai/discovery";
import { preparePlaces, findPlaces } from "../src/places";
import { serviceAreaForPlace } from "../src/service-areas";

const now = Date.parse("2026-12-12T21:00:00Z");
const after = (h: number) => new Date(now + h * 3600000).toISOString();
const area: SelectedArea = {
  name: "Mount Pleasant",
  kind: "suburb",
  city: "Harare",
  region: "Harare Province",
  lat: -17.773,
  lon: 31.053,
};
const notice: AreaNotice = {
  id: "test",
  type: "maintenance",
  url: noticeFeeds.zetdc,
  startsAt: after(2),
  endsAt: after(5),
  areas: ["Mt. Pleasant, Harare"],
};
const current: Feed = {
  boards: ["zetdc-notices", "zesa-notices"].map((id) => ({
    id,
    checkedAt: after(-0.5),
    unresolved: 0,
    failed: false,
  })),
  notices: [notice],
};
const decision = (feed: Feed | null, place = area) => assessLocation(place, feed, now, 6).status;

test("verified area names match across CAT midnight and include ongoing cuts", () => {
  assert.equal(decision(current), "listed");
  assert.equal(decision({ ...current, notices: [{ ...notice, startsAt: after(-3) }] }), "listed");
  assert.equal(
    decision({ ...current, notices: [{ ...notice, startsAt: after(-3), endsAt: after(0) }] }),
    "clear-list",
  );
  assert.equal(
    decision({ ...current, notices: [{ ...notice, startsAt: after(6), endsAt: after(9) }] }),
    "clear-list",
  );
  assert.equal(
    assessLocation(
      area,
      { ...current, notices: [{ ...notice, startsAt: after(6), endsAt: after(9) }] },
      now,
      12,
    ).status,
    "listed",
  );
});

test("similar place names, nearby towns and duplicates do not establish a cut", () => {
  const named = (text: string) => ({ ...current, notices: [{ ...notice, areas: [text] }] });
  assert.equal(decision(named("Harare")), "possible");
  assert.equal(decision(named("Mount Pleasant Heights")), "possible");
  assert.equal(decision(named("Mount Pleasant"), { ...area, ambiguous: true }), "possible");
  assert.equal(decision(named("Main Street"), { ...area, kind: "street", name: "Main Street" }), "possible");
  assert.equal(
    decision(named("Main Street, Bulawayo"), { ...area, kind: "street", name: "Main Street" }),
    "possible",
  );
  assert.equal(decision(named("Kariba")), "clear-list");
});

test("only fresh, complete successful notice checks can return a negative match", () => {
  assert.equal(decision(null), "unknown");
  const feed = { ...current, notices: [] };
  assert.equal(decision(feed), "clear-list");
  for (const change of [
    { checkedAt: null },
    { checkedAt: after(-3) },
    { checkedAt: after(0.5) },
    { failed: true },
    { unresolved: 1 },
  ]) {
    assert.equal(
      decision({ ...feed, boards: [{ ...feed.boards[0], ...change }, feed.boards[1]] }),
      "unknown",
    );
  }
  assert.equal(decision({ ...feed, boards: feed.boards.slice(0, 1) }), "unknown");
  assert.equal(
    decision({ ...current, boards: current.boards.map((b) => ({ ...b, failed: true })) }),
    "unknown",
  );
});

test("a suburb-only alert is relevant to a search for its city, without extending the outage to that city", () => {
  const index = preparePlaces(JSON.parse(readFileSync("public/places/zw.json", "utf8")));
  const [bulawayo] = findPlaces(index, "Bulawayo");
  const [hwange] = findPlaces(index, "Hwange");
  const [cowdray] = findPlaces(index, "Cowdray Park, Bulawayo");
  const feed = { ...current, notices: [{ ...notice, areas: ["Cowdray Park"] }] };
  assert.equal(decision(feed, bulawayo), "possible");
  assert.equal(decision(feed, cowdray), "listed");
  assert.equal(decision(feed, hwange), "clear-list");
  assert.equal(
    decision({ ...current, notices: [{ ...notice, areas: ["Bulawayo suburbs"] }] }, cowdray),
    "possible",
  );
  assert.equal(
    decision({ ...current, notices: [{ ...notice, areas: ["Hillside, Harare"] }] }, bulawayo),
    "clear-list",
  );
});

test("differentiate no cuts on either board from no local match in the chosen interval", () => {
  const later = { ...notice, startsAt: after(10), endsAt: after(11), areas: ["Hwange"] };
  const feed = { ...current, notices: [later] };
  assert.equal(assessLocation(area, feed, now, 6).noticesInWindow, 0);
  assert.equal(assessLocation(area, feed, now, 24).noticesInWindow, 1);
  assert.equal(assessLocation(area, feed, now, 24).status, "clear-list");
});

test("a stale ZESA empty-state marker cannot hide other text or an image", () => {
  const html = readFileSync("tests/fixtures/zesa-notices.html", "utf8");
  for (const extra of ["Supply interruption in Hwange", '<img src="notice.png">']) {
    const changed = html.replace(/<\/section>\s*$/, extra + "</section>");
    assert.notEqual(changed, html);
    assert.equal(zesaNeedsReview(changed), true);
  }
});

test("operational wording is consistently picked up by discovery and validation", () => {
  const html = readFileSync("tests/fixtures/ai-zetdc.html", "utf8");
  for (const wording of ["Power cuts", "Power disruption", "Loss of power", "Blackout", "Outages"]) {
    const title = wording + " in Hwange";
    const [listing] = listings(
      "zetdc",
      html.replace("North East Network Rehabilitation Project ESIA", title),
      now,
    );
    assert.equal(listing?.title, title);
    const input = {
      source: "zetdc" as const,
      url: listing.url,
      publishedAt: listing.publishedAt,
      text: title + " 2026-12-13 from 07:00 to 12:00",
    };
    const result = validateNotice(input, {
      type: "maintenance",
      areas: ["Hwange"],
      startsAt: "2026-12-13T07:00:00+02:00",
      endsAt: "2026-12-13T12:00:00+02:00",
      allocationBcm: null,
      allocationYear: null,
      needsReview: false,
    });
    assert.equal(result?.needsReview, false);
  }
});

test("a changed ZESA notice grid is distinct from the explicit empty state", () => {
  const html = readFileSync("tests/fixtures/zesa-notices.html", "utf8");
  assert.equal(zesaNeedsReview(html), false);
  assert.equal(
    zesaNeedsReview(html.replace("No notices match your search", "New interruption notice")),
    true,
  );
  assert.throws(() => zesaNeedsReview("<html>maintenance</html>"));
  assert.throws(() => listings("zetdc", "<html>offline</html>", now));
});

test("cancelled and postponed maintenance never reaches the automatic public feed", () => {
  const input = {
    source: "zetdc" as const,
    url: noticeFeeds.zetdc,
    publishedAt: null,
    text: "Maintenance in Avondale 2026-12-13 from 07:00 to 12:00",
  };
  const proposed = {
    type: "maintenance",
    areas: ["Avondale"],
    startsAt: "2026-12-13T07:00:00+02:00",
    endsAt: "2026-12-13T12:00:00+02:00",
    allocationBcm: null,
    allocationYear: null,
    needsReview: false,
  };
  assert.equal(validateNotice(input, proposed)?.needsReview, false);
  for (const word of ["cancelled", "postponed", "withdrawn", "rescheduled", "suspended"]) {
    assert.equal(validateNotice({ ...input, text: input.text + " " + word }, proposed)?.needsReview, true);
  }
});

test("historical peak/import pairs yield a range without assuming real-time trade", () => {
  assert.deepEqual(
    cases.map((c) => c.peakMw - c.importsMw),
    [2017, 1567, 1517, 1517, 1543],
  );
  assert.equal(assessPressure(1516, 100, cases), "yes");
  assert.equal(assessPressure(1517, 100, cases), "mixed");
  assert.equal(assessPressure(2017, 100, cases), "no");
  assert.equal(assessPressure(null, 100, cases), "unknown");
  assert.equal(assessPressure(1288, 85, cases), "mixed");
  assert.equal(assessPressure(1288, 100, cases), "yes");
  assert.equal(assessPressure(1288, 58, cases), "no");
});

test("national stress windows never become local outage notices", () => {
  const report = scenarioReport(
    outlook(after(0), { source: "zpc", mw: 1288, observedAt: null, collectedAt: after(0) }),
  );
  assert.deepEqual(national(report, now, 24).windows, [
    { start: "2026-12-13T16:00:00.000Z", end: "2026-12-13T19:00:00.000Z", stress: "yes" },
  ]);
  assert.equal(decision({ ...current, notices: [] }), "clear-list");
  assert.equal(national(report, now + 3 * 3600000, 24).status, "unknown");
  assert.equal(national({ ...report, hours: report.hours.slice(1) }, now, 6).status, "unknown");
  assert.equal(national(scenarioReport(outlook(after(0), null)), now, 6).status, "unknown");
});

test("an address, nearby service office and local notice have separate matching scopes", () => {
  const index = preparePlaces(JSON.parse(readFileSync("public/places/zw.json", "utf8")));
  const [place] = findPlaces(index, "122 Borrowdale Road, Harare");
  const office = serviceAreaForPlace(place);
  assert.equal(office?.basis, "nearby");
  assert.equal(office?.centre, null);
  assert.equal(
    decision({ ...current, notices: [{ ...notice, areas: ["Borrowdale"] }] }, place),
    "clear-list",
  );
});
