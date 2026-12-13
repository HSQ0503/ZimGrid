import { load } from "cheerio/slim";
import { check } from "./common";

export { zesaBoard } from "@/lib/board-url";

// Only the explicit empty state has been observed. Changed pages require review.
export function zesaNeedsReview(raw: string): boolean {
  const $ = load(raw);
  const grid = $("section.notice-grid-section");
  check($(".notice-hero h1").text().trim() === "Notices" && grid.length === 1, "Missing ZESA notice grid");
  const empty = grid.find(".empty-notice-state");
  if (empty.length !== 1 || grid.find("article,a[href],time,.notice-card,img").length) return true;
  const title = empty.find("h3");
  if (title.length !== 1 || title.text().trim() !== "No notices match your search") return true;
  title.remove();
  const remaining = grid.text().replace(/\s+/g, " ").trim();
  return (
    remaining !== "" && remaining !== "Try adjusting your search or check back later for new announcements."
  );
}
