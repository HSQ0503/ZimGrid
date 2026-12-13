import assert from "node:assert/strict";
import { readdirSync } from "node:fs";
import test from "node:test";
import config from "../next.config";
import robots from "../src/app/robots";
import sitemap from "../src/app/sitemap";
import { pageMetadata, pages, type PagePath } from "../src/lib/site";

const domain = "https://www.zimgrid.app";
const paths = Object.keys(pages) as PagePath[];

test("public pages, canonical links, sitemap and crawler instructions agree", () => {
  const files = readdirSync("src/app", { recursive: true, encoding: "utf8" })
    .map((file) => file.replaceAll("\\", "/"));
  const routes = files
    .filter((file) => /(^|\/)page\.tsx$/.test(file))
    .map((file) => "/" + file.replace(/\/?page\.tsx$/, ""));
  assert.deepEqual(paths.slice().sort(), routes.sort());
  assert.deepEqual(sitemap().map(({ url }) => url), paths.map((path) => domain + path));
  assert.equal(robots().sitemap, domain + "/sitemap.xml");
  const titles = new Set();
  const descriptions = new Set();
  for (const path of paths) {
    const meta = pageMetadata(path);
    assert.equal(meta.alternates?.canonical, domain + path);
    assert.equal(meta.openGraph?.url, domain + path);
    assert.equal(meta.openGraph?.title, meta.title);
    assert.equal(meta.twitter?.description, meta.description);
    assert.ok(meta.title && meta.description);
    titles.add(meta.title);
    descriptions.add(meta.description);
    assert.ok(files.includes((path === "/" ? "" : path.slice(1) + "/") + "opengraph-image.tsx"));
  }
  assert.equal(titles.size, paths.length);
  assert.equal(descriptions.size, paths.length);
});

test("legacy host redirects are restricted to public pages and preserve the path", async () => {
  const redirects = await config.redirects!();
  assert.deepEqual(redirects.map((rule) => rule.source), paths);
  for (const rule of redirects) {
    assert.deepEqual(rule.has, [{ type: "host", value: "zimgrid\\.vercel\\.app" }]);
    assert.equal(rule.destination, domain + rule.source);
    assert.equal(rule.permanent, true);
  }
});
