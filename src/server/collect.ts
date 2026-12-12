import { sources, type Source } from "@/data";
import { db } from "./store";

export async function save(source: Source, raw: string, collected: string) {
  const records = source.parse(raw);
  if (!records.length) throw new Error("No valid readings");
  const snapshot = await db<number | null>("rpc/save_snapshot", {
    source: source.id,
    link: source.url,
    collected,
    raw_body: raw,
    records,
  });
  return { source: source.id, rows: snapshot ? records.length : 0, snapshot };
}

async function collect(source: Source) {
  try {
    // Hourly schedules may drift. Enforce a hard half-hour minimum even on retries.
    const due = await db<boolean>("rpc/claim_source", {
      source: source.id,
      link: source.url,
      minutes: source.intervalMinutes === 60 ? 30 : source.intervalMinutes - 5,
    });
    if (!due) return { source: source.id, skipped: true };
    const response = await fetch(source.url, {
      headers: { "User-Agent": "ZimGrid/1.0 (+https://github.com/HSQ0503/ZimGrid)" },
      cache: "no-store",
      signal: AbortSignal.timeout(22000),
    });
    if (!response.ok) throw new Error("HTTP " + response.status);
    const raw = await response.text();
    return await save(source, raw, new Date().toISOString());
  } catch (error) {
    console.error("Collection failed", source.id, error instanceof Error ? error.message : "unknown error");
    return { source: source.id, failed: true };
  }
}

export async function collectGroup(group: "water" | "power") {
  const batch = sources.filter((s) => (s.intervalMinutes === 1440) === (group === "water"));
  return Promise.all(batch.map(collect));
}
