import { z } from "zod/v4";
import { allocation } from "../model/references";
import { extractionModel, structured } from "./claude";
import { readPdf, type NoticeInput } from "./discovery";

const schema = z.strictObject({
  type: z.enum(["maintenance", "load_shedding", "water_allocation", "other"]),
  areas: z.array(z.string()),
  startsAt: z.string().nullable(),
  endsAt: z.string().nullable(),
  allocationBcm: z.number().nullable(),
  allocationYear: z.number().nullable(),
  needsReview: z.boolean(),
});

export type Notice = z.infer<typeof schema> & { documentExcerpt?: string };

const documentExtraction = z.strictObject({ notice: schema, documentExcerpt: z.string() });
const timestamp = z.iso.datetime({ offset: true });
const instruction = [
  "Extract only explicitly stated facts from this official Zimbabwe electricity notice.",
  "Use null for absent fields. Mark uncertain or conflicting information needsReview.",
  "For maintenance and load shedding use exact place names and ISO timestamps with +02:00 offset.",
  "If an outage is missing its time or place mark needsReview. A publication date is never an outage start.",
  "Do not infer outages from a project or policy announcement.",
  "For water allocation use the latest annual Kariba allocation in billion cubic metres, both countries combined.",
  "Annual allocations for different years are distinct. Water allocations have no outage details.",
  "When the year and amount are explicit and unambiguous use needsReview false, empty areas and null timestamps.",
  "Use type other for irrelevant material.",
].join(" ");

export function validateNotice(
  input: NoticeInput,
  value: unknown,
  excerpt: string | null = null,
): Notice | null {
  const result = schema.safeParse(value);
  if (!result.success) return null;
  const notice: Notice = result.data;
  if (input.pdfUrl) {
    if (!excerpt?.trim() || excerpt.length > 2500) return null;
    notice.documentExcerpt = excerpt;
    notice.needsReview = true;
  } else if (excerpt !== null) return null;
  const evidence = (input.text + "\n" + (excerpt ?? "")).toLowerCase();
  const { startsAt, endsAt, areas, allocationBcm, allocationYear } = notice;
  for (const time of [startsAt, endsAt]) {
    if (time !== null && (!timestamp.safeParse(time).success || !time.endsWith("+02:00"))) return null;
  }
  if (startsAt && endsAt && Date.parse(endsAt) <= Date.parse(startsAt)) return null;
  if (
    areas.length > 100 ||
    areas.some(
      (area) =>
        area.length > 100 || !area.trim() || !evidence.includes(area.toLowerCase()) || /[<>\n]/.test(area),
    )
  )
    return null;

  if (notice.type === "water_allocation") {
    if (
      input.source !== "zra" ||
      startsAt ||
      endsAt ||
      areas.length ||
      allocationBcm === null ||
      allocationBcm <= 0 ||
      allocationBcm > 100 ||
      allocationYear === null ||
      !Number.isInteger(allocationYear) ||
      allocationYear < 1950 ||
      allocationYear > 2100
    )
      return null;
    const quantities = Array.from(
      evidence.matchAll(/(\d+(?:\.\d+)?)\s*(?:bcm|billion cubic met(?:re|er)s)/gi),
    );
    if (
      !quantities.some((match) => Number(match[1]) === allocationBcm) ||
      !evidence.includes(String(allocationYear))
    )
      return null;
    if (
      input.url === allocation.url &&
      (allocationBcm !== allocation.bcm || allocationYear !== allocation.year)
    )
      return null;
  } else {
    if (allocationBcm !== null || allocationYear !== null) return null;
    if (notice.type === "other" || !areas.length || !startsAt || !endsAt) notice.needsReview = true;
    // Unconfirmed times or dates cannot become a public schedule.
    if (
      input.source !== "zetdc" ||
      !/load[\s-]*shedding|maintenance|interruption|outage|shutdown/.test(evidence)
    ) {
      notice.needsReview = true;
    }
    if (
      /\b(cancel\w*|defer\w*|postpon\w*|withdraw\w*|restored|reschedul\w*|suspend\w*|retract\w*)\b/.test(
        evidence,
      )
    ) {
      notice.needsReview = true;
    }
    for (const time of [startsAt, endsAt]) {
      if (time && (!evidence.includes(time.slice(11, 16)) || !evidence.includes(time.slice(0, 10)))) {
        notice.needsReview = true;
      }
    }
  }
  return notice;
}

export async function extractNotice(input: NoticeInput, request: typeof fetch = fetch) {
  if (!input.text.trim() || input.text.length > 16_000) return null;
  const { source, text, publishedAt } = input;
  const data = { source, text, publishedAt };
  if (input.pdfUrl) {
    const pdf = await readPdf(source, input.pdfUrl, request);
    const result = await structured(
      extractionModel,
      documentExtraction,
      instruction + " Copy the relevant lines of the PDF verbatim in documentExcerpt.",
      data,
      pdf,
    );
    return result && validateNotice(input, result.notice, result.documentExcerpt);
  }
  const result = await structured(extractionModel, schema, instruction, data);
  return result && validateNotice(input, result);
}
