import { createHash } from "node:crypto";
import type { Notice, NoticeInput } from "@/ai";
import { age, catDate, olderThan } from "@/lib/time";
import { generation, lakeHistory } from "./grid";
import { latest, db, type Row } from "./store";
import { recentForecasts } from "./forecast";

export type Article = {
  id: string;
  source_url: string;
  collected_at: string;
  notice: Notice & { source: string; listingUrl: string; publishedAt: string | null; model: string };
};
export type Briefing = { id: string; issued_at: string; summary: string };
export const digest = (input: unknown) => createHash("sha256").update(JSON.stringify(input)).digest("hex");

export function noticeKey(input: NoticeInput) {
  return digest([input.url, input.publishedAt, input.text, ...(input.pdfUrl ? [input.pdfUrl] : [])]);
}

export function noticeRow(input: NoticeInput, notice: Notice, model: string, collectedAt: string) {
  return {
    id: noticeKey(input),
    source_url: input.url,
    raw_text: input.text,
    collected_at: collectedAt,
    notice: {
      ...notice,
      source: input.source,
      publishedAt: input.publishedAt,
      listingUrl: input.listingUrl ?? input.url,
      document: input.pdfUrl ?? null,
      model,
    },
  };
}

export async function archivedArticles() {
  return db<Article[]>("notices?select=id,source_url,collected_at,notice&order=collected_at.desc&limit=300");
}

export type BoardCheck = {
  source_id: string;
  checked_at: string;
  url: string;
  notice_ids: string[];
  unresolved: number;
};

export async function localBoards() {
  const [history, checks, attempts] = await Promise.all([
    archivedArticles(),
    db<BoardCheck[]>(
      "notice_checks?select=source_id,checked_at,url,notice_ids,unresolved&order=checked_at.desc&limit=8",
    ),
    db<{ id: string; attempted_at: string }[]>(
      "sources?select=id,attempted_at&id=in.(zetdc-notices,zesa-notices)",
    ),
  ]);
  const boards = ["zetdc-notices", "zesa-notices"].map((id) => {
    const check = checks.find((c) => c.source_id === id);
    const attempted = attempts.find((a) => a.id === id)?.attempted_at;
    return {
      id,
      checkedAt: check?.checked_at ?? null,
      unresolved:
        (check?.unresolved ?? 0) +
        (check?.notice_ids.filter((k) => !history.some((n) => n.id === k)).length ?? 0),
      failed: !check || !attempted || Date.parse(attempted) - Date.parse(check.checked_at) > 60_000,
    };
  });
  const active = checks.find((c) => c.source_id === "zetdc-notices")?.notice_ids ?? [];
  return { boards, entries: history.filter((n) => n.notice.source !== "zetdc" || active.includes(n.id)) };
}

export async function articles() {
  const { boards, entries } = await localBoards();
  const check = boards[0];
  const valid = check.checkedAt && !check.failed && !olderThan(check.checkedAt, 2);
  return entries.filter((r) => r.notice.source !== "zetdc" || valid);
}

export function publishable(records: Article[], at: string) {
  return records.filter(
    ({ notice: n }) =>
      !n.needsReview && n.type !== "other" && (!n.endsAt || Date.parse(n.endsAt) > Date.parse(at)),
  );
}

export function briefingContext(
  rows: Row[],
  history: Awaited<ReturnType<typeof lakeHistory>>,
  notices: Article[],
  forecast: Awaited<ReturnType<typeof recentForecasts>>[number] | undefined,
  asOf: string,
) {
  const zpc = generation(rows, "zpc");
  const current = history.at(-1);
  const weekAgo =
    current && history.find((r) => Date.parse(current.date) - Date.parse(r.date) === 7 * 86400000);
  const active = publishable(notices, asOf).filter(
    ({ notice: n }) => n.startsAt && n.endsAt && Date.parse(n.startsAt) <= Date.parse(asOf),
  );
  const peak = forecast?.hours.reduce((a, b) => (a.demandMw > b.demandMw ? a : b));
  const generationInput =
    zpc && !olderThan(zpc.row.collected_at, 2)
      ? {
          source: "ZPC",
          domesticMw: zpc.mw,
          observationTime: "unknown",
          collectedAt: zpc.row.collected_at,
        }
      : null;
  const lake =
    current && current.storage !== null
      ? {
          levelM: current.level,
          storagePct: current.storage,
          observedOn: current.date,
          change7DaysM: weekAgo ? Number((current.level - weekAgo.level).toFixed(2)) : null,
        }
      : null;
  const demand =
    forecast && peak && !olderThan(forecast.issuedAt, 2)
      ? {
          estimatedPeakMw: peak.demandMw,
          referenceMonth: forecast.inputs.period,
          estimatedGapAtPeakBeforeImportsMw:
            peak.supplyMw === generationInput?.domesticMw ? peak.shortfallMw : null,
        }
      : null;
  // Page fetches alone should never incur model charges. Reuse a daily briefing
  // until a material input changes, keeping its original fetch time visible.
  const id = digest([
    "brief-v2",
    catDate(asOf),
    generationInput?.domesticMw,
    lake,
    demand,
    active.map((n) => n.id).sort(),
  ]);
  return {
    id,
    inputs: { asOf, generation: generationInput, lake, demand, activeNotices: active.map((n) => n.notice) },
  };
}

export async function storedBriefing(id: string) {
  const saved = await db<Briefing[]>("briefings?select=id,issued_at,summary&id=eq." + id);
  return saved[0];
}

export async function currentContext() {
  const [rows, history, notices, forecasts] = await Promise.all([
    latest(),
    lakeHistory(),
    articles(),
    recentForecasts(1),
  ]);
  return briefingContext(rows, history, notices, forecasts[0], new Date().toISOString());
}

export const articleAge = (item: Article) =>
  item.notice.publishedAt ? "Published " + age(item.notice.publishedAt) : "Fetched " + age(item.collected_at);
