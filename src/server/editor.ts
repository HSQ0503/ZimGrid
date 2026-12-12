import {
  briefingModel,
  discoverNotices,
  extractNotice,
  extractionModel,
  generateBriefing,
  noticeFeeds,
} from "@/ai";
import { articles, currentContext, noticeRow, storedBriefing } from "./news";
import { db } from "./store";

export async function collectNotices() {
  const due = await db<boolean>("rpc/claim_source", {
    source: "zra-notices",
    link: noticeFeeds.zra,
    minutes: 1435,
  });
  if (!due) return { skipped: true };
  const existing = await articles();
  const known = new Set(existing.map((r) => r.notice.listingUrl + "|" + r.notice.publishedAt));
  const notices = await discoverNotices(fetch, Date.now(), known, ["zra"]);
  const collectedAt = new Date().toISOString();
  const results = await Promise.allSettled(
    notices.map(async (input) => {
      const notice = await extractNotice(input);
      if (!notice) throw new Error("Invalid notice");
      await db("notices", noticeRow(input, notice, extractionModel, collectedAt));
    }),
  );
  const failed = results.filter((r) => r.status === "rejected").length;
  if (failed) console.warn("Notices rejected or unavailable", failed);
  return { saved: results.length - failed, failed };
}

export async function updateBriefing() {
  const { id, inputs } = await currentContext();
  if (await storedBriefing(id)) return "cached";
  if (!inputs.generation && !inputs.lake) return "no readings";
  const summary = await generateBriefing(inputs);
  if (!summary) {
    console.warn("Briefing missing or rejected");
    return "rejected";
  }
  await db("briefings", {
    id,
    summary,
    issued_at: new Date().toISOString(),
    inputs: { ...inputs, model: briefingModel },
  });
  return "stored";
}
