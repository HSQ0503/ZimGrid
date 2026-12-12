import { timingSafeEqual } from "node:crypto";
import { collectGroup } from "@/server/collect";
import { issueForecast } from "@/server/forecast";

export const maxDuration = 120;

export async function GET(request: Request, { params }: { params: Promise<{group: string}> }) {
  const secret = process.env.CRON_SECRET;
  const header = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from("Bearer " + secret);
  if (!secret || expected.length !== header.length || !timingSafeEqual(expected, header)) {
    return new Response(null, { status: 401 });
  }
  const { group } = await params;
  if (group !== "water" && group !== "power") return new Response(null, { status: 404 });
  const results = await collectGroup(group);
  const zpc = results.find(r => r.source==="zpc");
  const forecast = zpc && !("skipped" in zpc)
    ? await issueForecast("snapshot" in zpc ? zpc.snapshot : null) : null;
  return Response.json({results,forecast}, { status: results.some(r => "failed" in r) ? 502 : 200 });
}
