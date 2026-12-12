import { ImageResponse } from "next/og";
import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const alt = "ZimGrid · Zimbabwe’s electricity outlook";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const art = await readFile(join(process.cwd(), "public", "transmission.svg"), "base64");
  return new ImageResponse(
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
        <span style={{ color: "#c6bcff", fontSize: 54, fontWeight: 700 }}>ZimGrid</span>
        <span style={{ fontSize: 84, width: 640, marginTop: 66, lineHeight: 1.12, letterSpacing: -4 }}>
          Zimbabwe’s electricity outlook
        </span>
        <span style={{ fontSize: 30, marginTop: 68 }}>Power generation · Lake Kariba</span>
      </div>
    ),
    size,
  );
}
