import { age, day, stamp, catDate, olderThan } from "@/lib/time";
import { db, type Row } from "./store";

export function generation(rows: Row[], id: "zpc" | "zesa") {
  const plants = rows.filter((r) => r.source_id === id && r.kind === "generation");
  if (plants.length !== (id === "zpc" ? 4 : 3) || plants.some((r) => typeof r.metrics.mw !== "number"))
    return null;
  const output = Object.fromEntries(plants.map((r) => [r.entity, Number(r.metrics.mw)]));
  return {
    row: plants[0],
    output,
    mw: plants.reduce((total, r) => total + Number(r.metrics.mw), 0),
  };
}

export function freshness(row: Row) {
  const delay = olderThan(row.collected_at, row.source_id.startsWith("zra-") ? 26 : 2)
    ? " · Check overdue" : "";
  if (row.observed_at) return day(row.observed_at) + " · " + age(row.observed_at) + delay;
  if (row.published_at) return "Published " + stamp(row.published_at) + " · " + age(row.published_at) + delay;
  return "Undated · fetched " + age(row.collected_at) + delay;
}

export async function lakeHistory() {
  type Lake = Pick<Row, "metrics" | "observed_at">;
  const rows = await db<Lake[]>("lake_history?select=observed_at,metrics&order=observed_at.desc&limit=900");
  return rows.reverse().flatMap(({ observed_at, metrics }) =>
    observed_at && typeof metrics.elevationM === "number"
      ? [
          {
            date: catDate(observed_at),
            level: metrics.elevationM,
            storage: typeof metrics.storagePct === "number" ? metrics.storagePct : null,
          },
        ]
      : [],
  );
}

export async function optional<T>(work: Promise<T>) {
  return work.catch((error: unknown) => {
    console.error("Data unavailable", error instanceof Error ? error.message : "unknown error");
    return null;
  });
}
