import { z } from "zod/v4";
import { day, fmt, stamp } from "../lib/time";
import { briefingModel, structured } from "./claude";

const input = z.object({
  asOf: z.string(),
  generation: z.object({
    source: z.literal("ZPC"), domesticMw: z.number().nonnegative(),
    observationTime: z.literal("unknown"), collectedAt: z.iso.datetime({ offset: true }),
  }).nullable(),
  lake: z.object({
    levelM: z.number(), storagePct: z.number().min(0).max(100),
    observedOn: z.string().refine((value) => Number.isFinite(Date.parse(value))),
    change7DaysM: z.number().nullable(),
  }).nullable(),
  demand: z.object({
    estimatedPeakMw: z.number().positive(), referenceMonth: z.string().max(40),
    estimatedGapAtPeakBeforeImportsMw: z.number().nullable(),
  }).nullable(),
  activeNotices: z.array(z.object({
    type: z.string(), areas: z.array(z.string()), needsReview: z.boolean(),
    startsAt: z.string().nullable(), endsAt: z.string().nullable(),
  })),
});

const instruction = [
  "Write a short, neutral, natural English briefing for residents in Zimbabwe, using only the provided stored facts.",
  "Start immediately with Lake Kariba or ZPC. No introduction, conclusion or comments on data storage.",
  "Use at most 25 words of connective prose outside the tokens. Use three sentences, plus one for notices if needed.",
  "Example style: Lake Kariba stood at {{lake}}, {{trend}}. ZPC reports {{generation}}. Against {{demand}}, this would leave {{gap}}.",
  "Use only the specific tokens actually supplied. Each token already includes its full qualifications.",
  "Each fact is an immutable phrase. Put every supplied token such as {{lake}} in your text exactly once, verbatim.",
  "The service substitutes these phrases after you respond. No digits, units or dates outside the tokens.",
  "Use complete short sentences. Name ZPC where available and Lake Kariba where available.",
  "Distinguish estimated peak demand from undated domestic generation. A modelled gap before imports is conditional.",
  "Do not infer present conditions, a cause, a prediction, a local outage or the absence of outages.",
  "No title, links, markup or speculation. Only include notices if supplied as an explicit fact.",
].join(" ");

export function briefingFacts(value: unknown) {
  const parsed = input.safeParse(value);
  if (!parsed.success) return null;
  const { generation, lake, demand, activeNotices, asOf } = parsed.data;
  const facts: Record<string, string> = {};
  if (generation) {
    facts.generation = fmt(generation.domesticMw) + " MW of domestic generation (undated, fetched " +
      stamp(generation.collectedAt) + ")";
  }
  if (lake) {
    facts.lake = lake.levelM.toFixed(2) + " m on " + day(lake.observedOn);
    const change = lake.change7DaysM;
    if (change !== null) {
      facts.trend = change === 0 ? "unchanged over seven days" :
        (change > 0 ? "up " : "down ") + Math.abs(change).toFixed(2) + " m over seven days";
    }
  }
  if (demand) {
    facts.demand = "an estimated peak demand of " + fmt(demand.estimatedPeakMw) +
      " MW (" + demand.referenceMonth + " baseline)";
    const gap = demand.estimatedGapAtPeakBeforeImportsMw;
    if (generation && gap !== null && gap >= 0) {
      facts.gap = gap ? "an estimated gap of " + fmt(gap) + " MW before imports" :
        "no estimated gap before imports";
    }
  }
  const current = activeNotices.filter((notice) =>
    !notice.needsReview && notice.startsAt && notice.endsAt && notice.areas.length &&
    Date.parse(notice.startsAt) <= Date.parse(asOf) && Date.parse(asOf) < Date.parse(notice.endsAt) &&
    ["maintenance", "load_shedding"].includes(notice.type));
  if (current.length) {
    facts.notices = current.slice(0, 2).map((notice) =>
      (notice.type === "maintenance" ? "a maintenance" : "a load-shedding") +
      " notice for " + notice.areas.slice(0, 3).join(", ") + " until " + stamp(notice.endsAt!)
    ).join(" and ");
  }
  return Object.keys(facts).length ? facts : null;
}

// Keep quantities, uncertainty labels and freshness together, so even a
// well-formed model response cannot invent a number or omit its provenance.
export function renderBriefing(text: string, facts: Record<string, string>) {
  if (text.length > 480 || /[\p{N}<>#*]|https?:|\b(live|currently|now|will|predict\w*|guarantee\w*)\b/iu.test(text)) {
    return null;
  }
  const remaining = new Set(Object.keys(facts));
  const result = text.trim().replace(/\{\{([a-z]+)\}\}/g, (_, name: string) =>
    remaining.delete(name) ? facts[name] : "{{invalid}}");
  if (remaining.size || !result || /[{}<>]/.test(result)) return null;
  return result;
}

export async function generateBriefing(data: Record<string, unknown>) {
  const facts = briefingFacts(data);
  if (!facts) return null;
  const phrases = Object.entries(facts).map(([key, phrase]) => ({ token: "{{" + key + "}}", phrase }));
  const result = await structured(briefingModel, z.strictObject({ text: z.string() }),
    instruction, { asOf: data.asOf, phrases });
  return result && renderBriefing(result.text, facts);
}
