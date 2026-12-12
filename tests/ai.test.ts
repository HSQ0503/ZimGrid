import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { briefingFacts, renderBriefing } from "../src/ai/briefing";
import { discoverNotices, listings, noticeFeeds, readPdf, type NoticeInput } from "../src/ai/discovery";
import { validateNotice, type Notice } from "../src/ai/extraction";
import { allocation } from "../src/model/references";

const zra = readFileSync("tests/fixtures/ai-zra.html", "utf8");
const zetdc = readFileSync("tests/fixtures/ai-zetdc.html", "utf8");
const now = Date.parse("2026-12-12T17:30:00Z");
const source: NoticeInput = {
  source: "zra",
  url: allocation.url,
  publishedAt: "2026-12-07T00:00:00+02:00",
  text: "2026 water allocation from 30 to 36 billion cubic metres (BCM)\n" +
    "COM NOTED the reduced 2027 allocation of 23 BCM",
};
const expected: Notice = {
  type: "water_allocation", allocationYear: 2027, allocationBcm: 23,
  areas: [], startsAt: null, endsAt: null, needsReview: false,
};

test("official notice indexes separate the December communiqué from unrelated projects", () => {
  const press = listings("zra", zra, now);
  assert.equal(press.length, 1);
  assert.match(press[0].title, /44th Zambezi River Authority/);
  assert.equal(press[0].publishedAt, source.publishedAt);
  assert.equal(listings("zetdc", zetdc, now).length, 0);
  assert.throws(() => listings("zra", "<p>No connection</p>", now));
});

test("discovery reads the notice body from the official host, upgraded to HTTPS", async () => {
  const feed = zetdc.replace("North East Network Rehabilitation Project ESIA", "Planned maintenance");
  const notice = listings("zetdc", feed, now)[0];
  assert.ok(notice.url.startsWith("https://www.zetdc.co.zw/?notices="));
  const results = await discoverNotices(async (url, init) => {
    assert.equal(init?.redirect, "error");
    if (url === noticeFeeds.zetdc) return new Response(feed);
    if (url === noticeFeeds.zra) return new Response(zra.replace("2026-12-07", "2025-12-07"));
    assert.equal(url, notice.url);
    return new Response('<div class="entry-content">Test area <script>bad()</script></div>');
  }, now);
  assert.equal(results[0].text, "Planned maintenance\nTest area");
  assert.equal(results[0].publishedAt, "2026-11-19T00:00:00+02:00");
});

test("untrusted article and attachment hosts cannot trigger a network request", async () => {
  const link = zra.replace('href="/media-centre', 'href="https://example.com/media-centre');
  assert.throws(() => listings("zra", link, now), /Untrusted/);
  await assert.rejects(readPdf("zetdc", "https://www.zetdc.co.zw.example.org/wp-content/uploads/a.pdf",
    async () => { throw new Error("Network request attempted"); }), /Untrusted/);
});

test("validation rejects malformed outputs, spurious evidence and the wrong annual allocation", () => {
  assert.deepEqual(validateNotice(source, expected), expected);
  for (const value of [null, "string", {}, { ...expected, allocationYear: "2027" },
    { ...expected, allocationBcm: 36 }, { ...expected, allocationBcm: -1 },
    { ...expected, allocationBcm: 99 }, { ...expected, anything: 1 },
    { ...expected, areas: ["Unsupported"] }, { ...expected, type: "other" }]) {
    assert.equal(validateNotice(source, value), null);
  }
  assert.equal(validateNotice(source, expected, "invented excerpt"), null);
  assert.equal(validateNotice({ ...source, source: "zetdc" }, expected), null);
});

test("an ambiguous notice is quarantined while an impossible interval is dropped", () => {
  const post: NoticeInput = {
    source: "zetdc", url: noticeFeeds.zetdc, publishedAt: null,
    text: "Maintenance in District A, 2026-12-13 from 10:00 to 14:00",
  };
  const notice = { type: "maintenance", areas: ["District A"], startsAt: "2026-12-13T10:00:00+02:00",
    endsAt: "2026-12-13T14:00:00+02:00", allocationBcm: null, allocationYear: null, needsReview: false };
  assert.deepEqual(validateNotice(post, notice), notice);
  assert.equal(validateNotice(post, { ...notice, needsReview: true })?.needsReview, true);
  assert.equal(validateNotice(post, { ...notice, endsAt: null })?.needsReview, true);
  assert.equal(validateNotice(post, { ...notice, endsAt: notice.startsAt }), null);
  assert.equal(validateNotice(post, { ...notice, startsAt: "tomorrow" }), null);
  assert.equal(validateNotice(post, { ...notice, areas: ["District B"] }), null);
});

test("briefing inserts only stored figures and keeps their dates and confidence labels", () => {
  const facts = briefingFacts({
    asOf: "2026-12-12T17:30:00Z",
    generation: { source: "ZPC", domesticMw: 1288, observationTime: "unknown",
      collectedAt: "2026-12-12T17:30:00Z" },
    lake: { levelM: 479.29, storagePct: 26.66, observedOn: "2026-12-07", change7DaysM: -0.15 },
    demand: { estimatedPeakMw: 1693, referenceMonth: "August 2026", estimatedGapAtPeakBeforeImportsMw: 405 },
    activeNotices: [],
  });
  assert.ok(facts);
  const text = "ZPC lists {{generation}}. Compared with {{demand}}, that would leave {{gap}}. " +
    "Lake Kariba stood at {{lake}}, {{trend}}.";
  const result = renderBriefing(text, facts);
  assert.ok(result);
  assert.match(result, /1,288 MW.*undated.*12 Dec 2026.*19:30 CAT/);
  assert.match(result, /estimated peak demand of 1,693 MW.*August 2026/);
  assert.match(result, /estimated gap of 405 MW before imports/);
  assert.match(result, /479.29 m on 7 Dec 2026, down 0.15 m over seven days/);
  assert.equal(renderBriefing(text + " 20 MW.", facts), null);
  assert.equal(renderBriefing(text.replace("{{demand}}", "demand"), facts), null);
  assert.equal(renderBriefing(text + " {{unknown}}", facts), null);
  assert.equal(renderBriefing(text + " This is live.", facts), null);
  assert.equal(briefingFacts({}), null);
});
