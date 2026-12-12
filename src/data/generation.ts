import { load } from "cheerio/slim";
import { check, localDay, monthNumber, quantity, type Reading } from "./common";

function station(entity: string, mw: number, publishedAt: string | null): Reading {
  return { kind: "generation", entity, observedAt: null, publishedAt, values: { mw } };
}

function complete(rows: Reading[], expected: string[]) {
  const names = new Set(rows.map((row) => row.entity));
  check(rows.length === expected.length && expected.every((name) => names.has(name)),
    "Incomplete or ambiguous generation breakdown");
  return rows;
}

function megawatts(text: string) {
  const match = /^([\d,.]+)\s*MW$/i.exec(text.trim());
  check(match, "Missing or invalid generation in MW");
  return quantity(match[1]);
}

export function parseZpc(raw: string) {
  const $ = load(raw);
  const heading = $("h2").filter((_, el) => $(el).text().trim().toUpperCase() === "GENERATION STATISTICS");
  const labels = heading.closest(".e-parent").find(".elementor-icon-box-title");
  const rows = labels.toArray().map((label) => {
    const name = $(label).text().trim().replace(/\s+/g, " ");
    const entity = name === "Hwange Power Station" ? "Hwange" : name;
    const mw = megawatts($(label).closest(".e-con").find("h2").text());
    // The homepage has no generation timestamp. Page metadata dates unrelated edits.
    return station(entity, mw, null);
  });
  return complete(rows, ["Kariba", "Hwange", "Hwange 7&8", "IPPs"]);
}

export function parseZesa(raw: string) {
  const $ = load(raw);
  const panel = $(".power-stats");
  const update = panel.find(".stats-refresh").text().trim();
  const match = /^Last Updated:\s+(\d{1,2}) ([a-zA-Z]{3}) (\d{4}) ([01]\d|2[0-3]):([0-5]\d)$/.exec(update);
  check(match, "Missing ZESA publication timestamp");
  const date = localDay(Number(match[3]), monthNumber(match[2]), Number(match[1]));
  const publishedAt = date + "T" + match[4] + ":" + match[5] + ":00+02:00";
  const table = panel.find(".generation-panel table");
  check(table.find("th").last().text().trim() === "Generated (MW)", "Unexpected ZESA generation units");
  const rows = table.find("tbody tr").toArray().map((row) => {
    const cells = $(row).find("td");
    check(cells.length === 2, "Unexpected ZESA table layout");
    return station(cells.first().text().trim(), quantity(cells.last().text().trim()), publishedAt);
  });
  // ZESA combines Hwange in one row. Do not infer a split for units 7 and 8.
  complete(rows, ["Hwange", "IPPs", "Kariba"]);
  const total = megawatts(panel.find(".generation-panel .summary-card h3").text());
  check(rows.reduce((sum, row) => sum + Number(row.values.mw), 0) === total,
    "ZESA rows do not match the published total");
  return rows;
}
