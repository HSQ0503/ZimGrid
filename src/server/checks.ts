import { listings, noticeFeeds, readNotice, readPublic } from "@/ai/discovery";
import { extractionModel, extractNotice } from "@/ai";
import { zesaBoard, zesaNeedsReview } from "@/data/boards";
import { db } from "./store";
import { archivedArticles, noticeRow, noticeKey, type Article } from "./news";

type Source = "zetdc-notices" | "zesa-notices";
const links: Record<Source, string> = { "zetdc-notices": noticeFeeds.zetdc, "zesa-notices": zesaBoard };

async function inspectZetdc(raw: string, checked: string, existing: Article[]) {
  const items = listings("zetdc", raw, Date.parse(checked));
  const entries = await Promise.allSettled(
    items.slice(0, 6).map(async (item) => {
      const input = await readNotice(item, fetch);
      const prior = existing.find((r) => r.id === noticeKey(input));
      if (prior) return prior;
      const notice = await extractNotice(input);
      if (!notice) throw new Error("Unverified notice");
      const row = noticeRow(input, notice, extractionModel, checked);
      await db("notices", row);
      return row;
    }),
  );
  const records = entries.flatMap((entry) => (entry.status === "fulfilled" ? [entry.value] : []));
  const ids = records.map((r) => r.id);
  const unresolved =
    items.length -
    records.length +
    records.filter(
      (r) => r.notice.needsReview && (!r.notice.endsAt || Date.parse(r.notice.endsAt) > Date.parse(checked)),
    ).length;
  return { ids, unresolved };
}

async function checkSource(source: Source, existing: Article[], capture?: { raw: string; at: string }) {
  const url = links[source];
  if (capture) {
    await db("sources", { id: source, url, attempted_at: capture.at });
  } else {
    const due = await db<boolean>("rpc/claim_source", { source, link: url, minutes: 45 });
    if (!due) return { source, skipped: true };
  }
  const raw = capture?.raw ?? (await readPublic(url, fetch, 2_000_000)).toString("utf8");
  const checked = capture?.at ?? new Date().toISOString();
  const result =
    source === "zetdc-notices"
      ? await inspectZetdc(raw, checked, existing)
      : { ids: [], unresolved: zesaNeedsReview(raw) ? 1 : 0 };
  await db("notice_checks", {
    source_id: source,
    url,
    checked_at: checked,
    raw_html: raw,
    notice_ids: result.ids,
    unresolved: result.unresolved,
  });
  if (result.unresolved) console.warn("Unreviewed public notice content", source, result.unresolved);
  return { source, matched: result.ids.length, unresolved: result.unresolved };
}

export async function collectLocalNotices(
  captures: Partial<Record<Source, { raw: string; at: string }>> = {},
) {
  const existing = await archivedArticles();
  return Promise.all(
    (Object.keys(links) as Source[]).map(async (source) => {
      try {
        return await checkSource(source, existing, captures[source]);
      } catch (error) {
        console.error(
          "Notice source unavailable",
          source,
          error instanceof Error ? error.message : "Unknown error",
        );
        return { source, failed: true };
      }
    }),
  );
}
