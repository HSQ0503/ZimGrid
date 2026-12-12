import { load, type CheerioAPI } from "cheerio/slim";
import { check, localDay, monthNumber, quantity, type Reading } from "./common";

function tableRows($: CheerioAPI, selector: string) {
  return $(selector).toArray().map((row) =>
    $(row).children("td,th").toArray().map((cell) => $(cell).text().trim().replace(/\s+/g, " "))
  );
}

function period($: CheerioAPI) {
  const bound = (side: string) =>
    $(".views-field-field-" + side + " .date-display-single").attr("content")?.slice(0, 10);
  const from = bound("from");
  const to = bound("to");
  check(from && to && from <= to && Date.parse(to) - Date.parse(from) < 366 * 86400000,
    "Missing or invalid ZRA reporting period");

  // The weekly tables omit the year and can straddle 31 December.
  return (label: string, previous: boolean) => {
    const match = /^(\d{1,2})\s*-\s*([A-Za-z]{3})$/.exec(label);
    check(match, "Invalid ZRA day label");
    const month = monthNumber(match[2]);
    const day = Number(match[1]);
    const year = Number((month < Number(from.slice(5, 7)) ? to : from).slice(0, 4));
    const date = localDay(year, month, day);
    check(date >= from && date <= to, "Day outside ZRA reporting period");
    return (previous ? localDay(year - 1, month, day) : date) + "T00:00:00+02:00";
  };
}

function storage(text: string) {
  check(text.endsWith("%"), "Missing usable storage unit");
  return quantity(text.slice(0, -1).trim(), 0, 100);
}

export function parseLake(raw: string): Reading[] {
  const $ = load(raw);
  const date = period($);
  const [years, fields, ...data] = tableRows($, ".views-field-field-lake-levels table tr");
  check(years?.join("|") === "Day|This Year|%Full|Last Year|%Full" &&
    fields?.[1].includes("LEVEL (m") && fields[2].includes("Usable Storage"),
    "Unknown ZRA lake table");
  const readings: Reading[] = [];
  for (const row of data) {
    check(row.length === 5, "Incomplete ZRA lake row");
    for (const column of [1, 3]) {
      if (column === 3 && !row[column] && !row[column + 1]) continue;
      readings.push({
        kind: "lake", entity: "Kariba", observedAt: date(row[0], column === 3), publishedAt: null,
        values: { elevationM: quantity(row[column], 400, 550), storagePct: storage(row[column + 1]) },
      });
    }
  }
  check(readings.length && new Set(readings.map((r) => r.observedAt)).size === readings.length,
    "No unique ZRA lake series");
  return readings;
}

export function parseRiver(raw: string): Reading[] {
  const page = load(raw);
  const readings: Reading[] = [];
  for (const table of page(".view-river-flows").toArray()) {
    const name = page(table).parent().prev("h2").text().trim();
    const entity = name.startsWith("Victoria Falls") ? "Victoria Falls" : name;
    check(["Chavuma", "Ngonye", "Victoria Falls"].includes(entity), "Unknown river gauge");
    const $ = load(page.html(table));
    const date = period($);
    const [headers, ...rows] = tableRows($, ".views-field-field-riverflow-data table tr");
    check(headers?.length === 3 && headers[0] === "Date" &&
      headers.slice(1).every((title) => title.startsWith("Flow (m3/s)")), "Unknown flow units");

    // ZRA sometimes repeats a day with conflicting readings. Exclude both,
    // preserving the unambiguous dates without guessing a replacement day.
    const byDate = new Map<string, number | null>();
    for (const row of rows) {
      check(row.length === 3, "Incomplete ZRA river row");
      for (const column of [1, 2]) {
        if (column === 2 && !row[column]) continue;
        const key = date(row[0], column === 2);
        const value = quantity(row[column]);
        const conflict = byDate.has(key) && byDate.get(key) !== value;
        byDate.set(key, conflict ? null : value);
      }
    }
    for (const [observedAt, flowM3s] of byDate) {
      if (flowM3s !== null) {
        readings.push({ kind: "flow", entity, observedAt, publishedAt: null, values: { flowM3s } });
      }
    }
  }
  check(readings.some((row) => row.entity === "Victoria Falls"), "Missing Victoria Falls flow series");
  return readings;
}

export function parseReservoir(raw: string): Reading[] {
  const $ = load(raw);
  const [years, labels, units, ...rows] = tableRows($, ".view-kariba-reservoir-data table tr");
  const target = years?.[3]?.match(/^([A-Za-z]+) (\d{4})$/);
  check(target && labels?.[7] === "Turbine" && labels[5] === "Live Storage" &&
    units?.slice(7).join("|") === "Discharge (m3/s)|Spillage (m3/s)|Outflow (m3/s)",
    "Unknown ZRA discharge table");
  const month = monthNumber(target[1]);
  const readings: Reading[] = [];
  for (const row of rows) {
    check(row.length === 11, "Incomplete discharge row");
    // The current month includes future days and may lack today's outflow.
    if (row.slice(8).every((cell) => !cell)) continue;
    const date = localDay(Number(target[2]), month, quantity(row[0], 1, 31));
    const [turbineM3s, spillageM3s, outflowM3s] = row.slice(8).map((v) => quantity(v));
    check(turbineM3s + spillageM3s === outflowM3s, "Outflow disagrees with ZRA discharge and spillage");
    readings.push({
      kind: "discharge", entity: "Kariba", observedAt: date + "T00:00:00+02:00", publishedAt: null,
      values: {
        turbineM3s, spillageM3s, outflowM3s, liveStorageBcm: quantity(row[6]), storagePct: storage(row[7]),
      },
    });
  }
  check(readings.length, "No ZRA discharge figures");
  return readings;
}
