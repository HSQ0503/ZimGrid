import { timingSafeEqual } from "node:crypto";
import { collectGroup } from "@/server/collect";
import { issueForecast } from "@/server/forecast";
import { collectNotices, updateBriefing } from "@/server/editor";
import { collectLocalNotices } from "@/server/checks";

export const maxDuration = 120;

export async function GET(request: Request, { params }: { params: Promise<{ group: string }> }) {
  const secret = process.env.CRON_SECRET;
  const header = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (!secret || expected.length !== header.length || !timingSafeEqual(expected, header)) {
    return new Response(null, { status: 401 });
  }
  const { group } = await params;
  if (group === "local") {
    const checks = await collectLocalNotices();
    return Response.json(checks, { status: checks.some((result) => "failed" in result) ? 502 : 200 });
  }
  if (group === "notices") {
    const result = await collectNotices();
    const briefing = result.saved ? await updateBriefing() : null;
    return Response.json({ result, briefing }, { status: result.failed ? 502 : 200 });
  }
  if (group !== "water" && group !== "power") return new Response(null, { status: 404 });
  const results = await collectGroup(group);
  const zpc = results.find((r) => r.source === "zpc");
  const forecast =
    zpc && !("skipped" in zpc) ? await issueForecast("snapshot" in zpc ? zpc.snapshot : null) : null;
  const briefing =
    forecast || results.some((r) => "snapshot" in r && r.source === "zra-lake")
      ? await updateBriefing()
      : null;
  return Response.json(
    { results, forecast, briefing },
    { status: results.some((r) => "failed" in r) ? 502 : 200 },
  );
}
