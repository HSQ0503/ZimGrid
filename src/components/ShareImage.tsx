import { ImageResponse } from "next/og";
import { cacheLife } from "next/cache";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { pages, siteName, type PagePath } from "@/lib/site";

export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export function imageAlt(path: PagePath) {
  return [siteName, pages[path].headline, pages[path].caption].join(" · ");
}

export async function shareImage(path: PagePath) {
  return new Response(await renderCard(path), { headers: { "Content-Type": contentType } });
}

async function renderCard(path: PagePath) {
  "use cache";
  cacheLife("max");
  const { headline, caption } = pages[path];
  const art = await readFile(join(process.cwd(), "public", "transmission.svg"), "base64");
  const image = new ImageResponse(
    (
      <div
        style={{
          display: "flex",
          width: "100%",
          height: "100%",
          flexDirection: "column",
          backgroundColor: "#15182c",
          backgroundImage: "url(data:image/svg+xml;base64," + art + ")",
          backgroundSize: "cover",
          padding: 70,
          color: "white",
        }}
      >
        <div
          style={{
            display: "flex",
            position: "absolute",
            left: 0,
            top: 0,
            width: "100%",
            height: "100%",
            backgroundImage: "linear-gradient(90deg, #10142aee 0%, #10142a90 50%, #10142a00 80%)",
          }}
        />
        <span style={{ color: "#c6bcff", fontSize: 54, fontWeight: 700 }}>{siteName}</span>
        <span style={{ fontSize: 84, width: 620, marginTop: 66, lineHeight: 1.12, letterSpacing: -4 }}>
          {headline}
        </span>
        <span style={{ position: "absolute", bottom: 72, left: 70, fontSize: 30 }}>{caption}</span>
      </div>
    ),
    size,
  );
  return image.arrayBuffer();
}
