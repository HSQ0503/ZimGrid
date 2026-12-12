import { outlook, scoreSupply, type Forecast, type Score } from "@/model";
import { generation } from "./grid";
import { db, latest } from "./store";
import { cases } from "@/model/resident";

export type Comparison = {
  issued_at: string;
  target_at: string;
  snapshot_id: number;
  result: Score;
};
export async function recentForecasts(limit = 25) {
  const records = await db<{ forecast: Forecast }[]>(
    "forecasts?select=forecast&order=issued_at.desc&limit=" + limit,
  );
  return records.map((r) => r.forecast);
}

export async function issueForecast(snapshot: number | null) {
  const rows = await latest();
  const grid = generation(rows, "zpc");
  const issuedAt = new Date().toISOString();
  const input =
    grid && grid.row.snapshot_id === snapshot
      ? {
          source: grid.row.source_id,
          snapshotId: grid.row.snapshot_id,
          mw: grid.mw,
          observedAt: grid.row.observed_at,
          publishedAt: grid.row.published_at,
          collectedAt: grid.row.collected_at,
          stations: grid.output,
        }
      : null;
  const previous = await recentForecasts();
  const forecast = outlook(issuedAt, input);
  forecast.inputs.demandCases = cases;
  await db("forecasts", { issued_at: issuedAt, forecast });
  const comparisons: Comparison[] = [];
  if (input) {
    for (const prior of previous) {
      const result = scoreSupply(prior, input);
      if (result)
        comparisons.push({
          issued_at: prior.issuedAt,
          target_at: result.targetAt,
          snapshot_id: input.snapshotId,
          result,
        });
    }
  }
  if (comparisons.length) await db("comparisons", comparisons);
  return { issuedAt, comparisons: comparisons.length };
}
