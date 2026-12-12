import { load } from "cheerio/slim";
import { check } from "./common";

export { zesaBoard } from "@/lib/board-url";

// Only the explicit empty state has been observed. Changed pages require review.
export function zesaNeedsReview(raw: string): boolean {
  const $ = load(raw);
  const grid = $("section.notice-grid-section");
  check($(".notice-hero h1").text().trim() === "Notices" && grid.length === 1, "Missing ZESA notice grid");
  return (
    grid.find(".empty-notice-state h3").text().trim() !== "No notices match your search" ||
    grid.find("article,a[href],time,.notice-card").length > 0
  );
}
