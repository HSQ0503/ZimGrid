import { createHash } from "node:crypto";
import { load } from "cheerio/slim";
import { check, localDay, monthNumber } from "../data/common";
import { allocation } from "../model/references";

export const noticeFeeds = {
  zra: "https://zambezira.org/media-centre/press-release",
  zetdc: "https://www.zetdc.co.zw/?page_id=4768",
} as const;

// Use the same operational vocabulary when screening titles and validating extracted text.
export const interruptionWords =
  /\b(?:load[\s-]*shedding|maintenance|interruptions?|outages?|shut[\s-]*downs?|black[\s-]*outs?|power[\s-]*(?:cuts?|disruptions?|failures?)|loss of (?:power|electricity)|electricity disruptions?)\b/i;

type Agency = keyof typeof noticeFeeds;
export type NoticeInput = {
  source: Agency;
  url: string;
  publishedAt: string | null;
  text: string;
  listingUrl?: string;
  pdfUrl?: string;
};

type Listing = { source: Agency; url: string; publishedAt: string; title: string };

function officialUrl(link: string, source: Agency, pdf = false) {
  const url = new URL(link, noticeFeeds[source]);
  const host = source === "zra" ? "zambezira.org" : "zetdc.co.zw";
  check(
    [host, "www." + host].includes(url.hostname) &&
      /^https?:$/.test(url.protocol) &&
      !url.port &&
      !url.username &&
      !url.password,
    "Untrusted notice URL",
  );
  url.protocol = "https:";
  url.hash = "";
  if (pdf) {
    const prefix = source === "zra" ? "/sites/default/files/" : "/wp-content/uploads/";
    check(
      url.pathname.startsWith(prefix) && /\.pdf$/i.test(url.pathname) && !url.search,
      "Unexpected notice document path",
    );
  } else if (source === "zra") {
    check(
      /^\/media-centre\/press-release\/[^/]+$/.test(url.pathname) && !url.search,
      "Unexpected press release link",
    );
  } else {
    check(url.pathname === "/" && /^\?notices=[a-z0-9-]+$/i.test(url.search), "Unexpected ZETDC notice link");
  }
  return url.href;
}

export async function readPublic(url: string, request: typeof fetch, limit = 1_000_000) {
  const response = await request(url, {
    signal: AbortSignal.timeout(15_000),
    cache: "no-store",
    redirect: "error",
    headers: { "User-Agent": "ZimGrid/1.0 (+https://github.com/HSQ0503/ZimGrid)" },
  });
  check(response.ok && response.body, "Notice source returned HTTP " + response.status);
  const chunks: Uint8Array[] = [];
  const reader = response.body.getReader();
  let length = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    length += value.length;
    if (length > limit) {
      await reader.cancel();
      throw new Error("Notice exceeds size limit");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks);
}

export async function readPdf(source: Agency, url: string, request: typeof fetch) {
  const data = await readPublic(officialUrl(url, source, true), request, 3_000_000);
  check(data.subarray(0, 5).toString() === "%PDF-", "Invalid PDF notice");
  return data;
}

function postDate(text: string) {
  const found = /^([A-Za-z]+) (\d{1,2}), (\d{4})$/.exec(text);
  check(found, "Unknown ZETDC date");
  return localDay(Number(found[3]), monthNumber(found[1]), Number(found[2])) + "T00:00:00+02:00";
}

export function listings(source: Agency, html: string, now: number): Listing[] {
  const $ = load(html);
  const zra = source === "zra";
  const rows = $(zra ? ".views-row:has(.views-field-field-news-date)" : "article.type-notices");
  check(rows.length, "Notice feed structure changed");
  const items: Listing[] = [];
  for (const row of rows.toArray()) {
    const link = $(row).find(zra ? ".views-field-title a" : ".elementor-post__title a");
    const title = link.text().trim().replace(/\s+/g, " ");
    const publishedAt = zra
      ? $(row).find(".date-display-single").attr("content")
      : postDate($(row).find(".elementor-post-date").text().trim());
    check(publishedAt && Number.isFinite(Date.parse(publishedAt)) && title, "Incomplete notice listing");
    const ageDays = (now - Date.parse(publishedAt)) / 86_400_000;
    const text = title + " " + $(row).find(".elementor-post__excerpt").text();
    const relevant = zra
      ? /communiqu|allocation|hydrolog|kariba|spillway/i.test(title)
      : interruptionWords.test(text) || /supply|planned|fault|public notice/i.test(text);
    if (!relevant || ageDays < 0 || ageDays > 90) continue;
    const url = officialUrl(link.attr("href") ?? "", source);
    if (!items.some((item) => item.url === url)) items.push({ source, title, url, publishedAt });
  }
  return items;
}

export async function readNotice(listing: Listing, request: typeof fetch): Promise<NoticeInput> {
  const { source, url, title, publishedAt } = listing;
  const $ = load((await readPublic(url, request)).toString("utf8"));
  const body = $(source === "zra" ? "article .field-name-body" : ".entry-content");
  body.find("script,style,iframe,noscript").remove();
  const text = title + "\n" + body.text().trim().replace(/\s+/g, " ");
  check(body.length && text.length <= 16_000 && body.text().trim(), "Empty or oversized notice");
  const input: NoticeInput = { source, url, publishedAt, text };
  const link = body
    .find("a[href]")
    .toArray()
    .map((element) => $(element).attr("href"))
    .find((href) => href && /\.pdf$/i.test(href));
  if (!link) return input;
  const pdfUrl = officialUrl(link, source, true);

  // This scanned communiqué has no text layer. Use the checked page 2 extracts
  // only for the exact file verified against the scan, even if the URL is reused.
  if (pdfUrl === allocation.url.split("#")[0]) {
    const pdf = await readPdf(source, pdfUrl, request);
    const hash = createHash("sha256").update(pdf).digest("hex");
    if (hash === "2dbef44a3f228d1ba32f2b63acf8b3a4fd20ee7fc43804da78b79dd761558a38") {
      const excerpt =
        "5. Kariba Dam Water Allocation\n" +
        "2026 water allocation from 30 to 36 billion cubic metres (BCM)\n" +
        "COM NOTED the reduced 2027 allocation of 23 BCM";
      return { ...input, listingUrl: url, url: allocation.url, text: text + "\n" + excerpt };
    }
    throw new Error("Known ZRA allocation document changed. Review the new scan.");
  }
  return { ...input, pdfUrl };
}

export async function discoverNotices(
  request: typeof fetch = fetch,
  now = Date.now(),
  known = new Set<string>(),
  agencies: Agency[] = ["zra", "zetdc"],
) {
  const inputs: NoticeInput[] = [];
  const feeds = await Promise.allSettled(
    agencies.map(async (source) => {
      const html = (await readPublic(noticeFeeds[source], request)).toString("utf8");
      return listings(source, html, now)
        .filter((item) => !known.has(item.url + "|" + item.publishedAt))
        .slice(0, 3);
    }),
  );
  const items = feeds.flatMap((feed) => {
    if (feed.status === "fulfilled") return feed.value;
    console.warn("Notice index unavailable", feed.reason instanceof Error ? feed.reason.message : "");
    return [];
  });
  check(
    feeds.some((feed) => feed.status === "fulfilled"),
    "No notice feeds available",
  );
  const results = await Promise.allSettled(items.map((item) => readNotice(item, request)));
  for (const [i, result] of results.entries()) {
    if (result.status === "fulfilled") inputs.push(result.value);
    else
      console.warn(
        "Notice unavailable",
        items[i].source,
        result.reason instanceof Error ? result.reason.message : "",
      );
  }
  check(!items.length || inputs.length, "No notice details available");
  return inputs;
}
